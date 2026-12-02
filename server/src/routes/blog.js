import { Router } from 'express'
import mongoose from 'mongoose'
import { BLOG_RELATED_LIMIT } from '../../../shared/blogPaging.js'
import { currentEngine, databaseErrorCategory } from '../db/index.js'
import { BlogPost } from '../db/mongo.js'
import { SITE_NAME } from '../config/site.js'
import { SITE_URL } from '../../../src/config/site.js'
import { cacheGet, cacheSet } from '../utils/microCache.js'
import {
  parsePaginationQuery,
  buildPaginationMeta,
  cacheKeyFromQuery,
  MAX_LIMIT,
} from '../utils/pagination.js'

const router = Router()

// Admin mutations call cacheInvalidate('blog'), so edits show up immediately.
const LIST_TTL_MS = Number(process.env.BLOG_CACHE_TTL_MS || 60 * 1000)
const POST_TTL_MS = LIST_TTL_MS
const RSS_TTL_MS = 5 * 60 * 1000

const LIST_PROJECTION = {
  title: 1,
  excerpt: 1,
  date: 1,
  readTime: 1,
  tags: 1,
  category: 1,
  image: 1,
  featured: 1,
  updatedAt: 1,
  publishAt: 1,
}

const POST_PROJECTION = { ...LIST_PROJECTION, content: 1, status: 1, createdAt: 1 }

const BLOG_CATEGORIES = new Set(['technology', 'tutorial', 'personal'])

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function mapPost(d) {
  return {
    id: d._id.toString(),
    title: d.title,
    excerpt: d.excerpt,
    date: d.date,
    readTime: d.readTime,
    tags: d.tags || [],
    category: d.category,
    image: d.image || '',
    featured: !!d.featured,
    updatedAt: d.updatedAt,
    publishAt: d.publishAt?.toISOString?.() ?? d.publishAt,
  }
}

export function publishedFilter(now = new Date()) {
  return { status: 'published', publishAt: { $lte: now } }
}

async function buildRssFeed() {
  const cached = cacheGet('blog:rss')
  if (cached) return cached

  const now = new Date()
  const docs = currentEngine === 'mongo'
    ? await BlogPost.find(
      publishedFilter(now),
      { title: 1, excerpt: 1, date: 1, publishAt: 1, updatedAt: 1 },
    ).sort({ publishAt: -1 }).limit(50).lean()
    : []

  const items = docs.map((d) => {
    const id = d._id.toString()
    const pubDate = new Date(d.publishAt || d.updatedAt || Date.now()).toUTCString()
    return `
    <item>
      <title>${escapeXml(d.title)}</title>
      <link>${SITE_URL}/blog/${id}</link>
      <guid isPermaLink="true">${SITE_URL}/blog/${id}</guid>
      <description>${escapeXml(d.excerpt || '')}</description>
      <pubDate>${pubDate}</pubDate>
    </item>`
  }).join('')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Blog</title>
    <link>${SITE_URL}/blog</link>
    <description>Articles on web development, projects, and learning.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${items}
  </channel>
</rss>`
  cacheSet('blog:rss', xml, RSS_TTL_MS)
  return xml
}

// GET /api/blog/rss
router.get('/rss', async (_req, res) => {
  try {
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600')
    res.send(await buildRssFeed())
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: 'Content temporarily unavailable. Please retry.' })
  }
})

// GET /api/blog - list posts (supports optional pagination)
export async function getPublicPosts(query = {}) {
  const paging = parsePaginationQuery(query)

  if (currentEngine !== 'mongo') {
    const empty = { posts: [] }
    if (paging.paginate) {
      empty.pagination = buildPaginationMeta({
        page: paging.page,
        limit: paging.limit,
        totalItems: 0,
      })
    }
    if (String(query.includeFeatured || '') === 'true') empty.featuredPost = null
    return empty
  }

  const categoryRaw = typeof query.category === 'string' ? query.category.trim().toLowerCase() : ''
  const category = BLOG_CATEGORIES.has(categoryRaw) ? categoryRaw : ''
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 80) : ''
  const includeFeatured = query.includeFeatured === 'true'
  const featuredOnly = ['true', 'false'].includes(query.featured) ? query.featured : undefined

  const now = new Date()
  const filter = publishedFilter(now)
  if (category) filter.category = category
  if (featuredOnly === 'true') filter.featured = true
  if (featuredOnly === 'false') filter.featured = false
  if (search) {
    filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  }

  const cacheParams = {
    page: paging.paginate ? paging.page : 'all',
    limit: paging.paginate ? paging.limit : 'all',
    category: category || 'all',
    search: search || '',
    featured: featuredOnly || 'any',
    includeFeatured: includeFeatured ? '1' : '0',
  }
  const cacheKey = cacheKeyFromQuery('blog:list', cacheParams)
  const cached = cacheGet(cacheKey)
  if (cached) {
    return cached
  }

  let featuredPost = null
  if (includeFeatured && !category) {
    const featuredDoc = await BlogPost.findOne(
      { ...publishedFilter(now), featured: true },
      LIST_PROJECTION,
    )
      .sort({ publishAt: -1, _id: -1 })
      .lean()
    if (featuredDoc) featuredPost = mapPost(featuredDoc)
  }

  let docs
  let totalItems
  if (!paging.paginate) {
    docs = await BlogPost.find(filter, LIST_PROJECTION)
      .sort({ featured: -1, publishAt: -1, _id: -1 })
      .lean()
    totalItems = docs.length
  } else {
    totalItems = await BlogPost.countDocuments(filter)
    docs = paging.skip >= totalItems ? [] : await BlogPost.find(filter, LIST_PROJECTION)
      .sort({ featured: -1, publishAt: -1, _id: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .lean()
  }

  const posts = docs.map(mapPost)
  const payload = { posts }
  if (paging.paginate) {
    payload.pagination = buildPaginationMeta({
      page: paging.page,
      limit: paging.limit,
      totalItems,
    })
  }
  if (includeFeatured) payload.featuredPost = featuredPost

  cacheSet(cacheKey, payload, LIST_TTL_MS)
  return payload
}

router.get('/', async (req, res) => {
  try {
    const result = await getPublicPosts(req.query)
    res.setHeader('Cache-Control', currentEngine === 'mongo' ? 'public, max-age=30, stale-while-revalidate=300' : 'no-store')
    res.json(result)
  } catch (err) {
    console.warn('Blog list unavailable:', databaseErrorCategory(err))
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: 'Content temporarily unavailable. Please retry.' })
  }
})

export async function getPublicRelatedPosts(id, limit = BLOG_RELATED_LIMIT, article) {
  if (currentEngine !== 'mongo') return { posts: [] }
  const cacheKey = cacheKeyFromQuery('blog:related', { id, limit })
  const cached = cacheGet(cacheKey)
  if (cached) return cached

  const now = new Date()
  const current = article ?? await BlogPost.findOne(
    { _id: id, ...publishedFilter(now) },
    { tags: 1, category: 1 },
  ).lean()
  if (!current) return null

  const candidates = await BlogPost.find(
    { ...publishedFilter(now), _id: { $ne: id } },
    LIST_PROJECTION,
  )
    .sort({ featured: -1, publishAt: -1, _id: -1 })
    .limit(40)
    .lean()

  const myTags = new Set(current.tags || [])
  const scored = candidates
    .map((p) => {
      const sharedTags = (p.tags || []).filter((tag) => myTags.has(tag)).length
      const sameCategory = p.category && p.category === current.category ? 1 : 0
      return { post: p, score: sharedTags * 2 + sameCategory }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => mapPost(entry.post))

  const payload = { posts: scored }
  cacheSet(cacheKey, payload, LIST_TTL_MS)
  return payload
}

// GET /api/blog/:id/related — related posts without downloading the full corpus
router.get('/:id/related', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') return res.json({ posts: [] })
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Invalid id' })
    const requested = Number.parseInt(String(req.query.limit), 10)
    const limit = requested > 0 ? Math.min(requested, MAX_LIMIT) : BLOG_RELATED_LIMIT
    const payload = await getPublicRelatedPosts(id, limit)
    if (!payload) return res.status(404).json({ error: 'Not found' })
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300')
    res.json(payload)
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: 'Content temporarily unavailable. Please retry.' })
  }
})

export async function getPublicPost(id) {
  if (currentEngine !== 'mongo' || !mongoose.isValidObjectId(id)) return null
  const key = `blog:post:${id}`
  const cached = cacheGet(key)
  if (cached) return cached
  const doc = await BlogPost.findOne({ _id: id, ...publishedFilter() }, POST_PROJECTION).lean()
  if (!doc) return null
  const payload = { post: { ...mapPost(doc), content: doc.content, status: doc.status, createdAt: doc.createdAt } }
  cacheSet(key, payload, POST_TTL_MS)
  return payload
}

// GET /api/blog/:id - post detail
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    if (currentEngine === 'mongo' && !mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Invalid id' })
    const result = await getPublicPost(id)
    if (!result) return res.status(404).json({ error: 'Not found' })
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300')
    res.json(result)
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: 'Content temporarily unavailable. Please retry.' })
  }
})

export default router
export { buildRssFeed }
