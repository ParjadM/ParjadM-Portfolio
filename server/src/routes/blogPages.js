import { readFile } from 'node:fs/promises'
import { Router } from 'express'
import { getPublicPost, getPublicPosts, getPublicRelatedPosts } from './blog.js'
import { databaseErrorCategory } from '../db/index.js'
import { BLOG_RELATED_LIMIT, readBlogPage } from '../../../shared/blogPaging.js'
import { DEFAULT_LIMIT } from '../utils/pagination.js'

const router = Router()
let builtPage

async function loadRenderer() {
  if (!builtPage) {
    builtPage = Promise.all([
      readFile(new URL('../../dist/page-template.html', import.meta.url), 'utf8'),
      import('../../dist/render-blog.mjs'),
    ]).catch(error => { builtPage = undefined; throw error })
  }
  return builtPage
}

router.get(['/blog', '/fr/blog', '/blog/:id', '/fr/blog/:id'], async (req, res) => {
  try {
    const { id } = req.params
    const { search } = new URL(req.originalUrl, 'http://localhost')
    const { page, category } = readBlogPage(search)
    const query = { page, limit: DEFAULT_LIMIT }
    if (category !== 'all') query.category = category
    const payload = id ? await getPublicPost(id) : await getPublicPosts(query)
    const url = id ? `/api/blog/${id}` : `/api/blog?${new URLSearchParams(query)}`
    const [template, { renderBlog }] = await loadRenderer()
    const missing = id ? !payload : page > payload.pagination.totalPages
    // A failed suggestions query must not hide an otherwise available article.
    const related = payload?.post
      ? await getPublicRelatedPosts(id, BLOG_RELATED_LIMIT, payload.post).catch(error => {
        console.warn('Related posts unavailable:', databaseErrorCategory(error))
        return null
      })
      : null
    const pageData = !missing ? { url, payload: related ? { ...payload, related } : payload } : null
    const html = renderBlog(template, req.path + search, pageData, Boolean(id), missing)
    res.set('Cache-Control', missing ? 'no-store' : 'public, max-age=0, must-revalidate')
    if (!missing) {
      // Reuse a recent public response during a brief origin outage.
      res.set('Vercel-CDN-Cache-Control', 'public, s-maxage=30, stale-if-error=60')
    }
    res.status(missing ? 404 : 200).type('html').send(html)
  } catch (error) {
    console.warn('Blog page unavailable:', databaseErrorCategory(error))
    res.set({ 'Cache-Control': 'no-store', 'Retry-After': '10' }).status(503)
      .type('text').send('Blog temporarily unavailable. Please retry.')
  }
})

export default router
