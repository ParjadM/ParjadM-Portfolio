import { currentEngine } from '../db/index.js'
import { BlogPost } from '../db/mongo.js'
import { SITE_URL } from '../config/site.js'
import { sitemapPaths } from '../../../src/config/publicRoutes.js'
import { localizePath } from '../../../src/utils/i18nRouting.js'
import { publishedFilter } from '../routes/blog.js'
import { cacheGet, cacheSet } from './microCache.js'

function urlEntry(path, lastmod) {
  // Paths come from the route registry or Mongo ObjectIds, never request input.
  return `  <url><loc>${SITE_URL}${path}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ''}</url>`
}

export async function buildSitemap() {
  // Blog mutations already invalidate all blog:* cache keys.
  const key = 'blog:sitemap'
  const cached = cacheGet(key)
  if (cached) return cached

  const urls = sitemapPaths().flatMap(path => [
    urlEntry(localizePath(path, 'en')),
    urlEntry(localizePath(path, 'fr')),
  ])
  if (currentEngine === 'mongo') {
    const docs = await BlogPost.find(publishedFilter(), { _id: 1, updatedAt: 1, publishAt: 1 })
      .sort({ publishAt: -1 }).lean()
    for (const post of docs) {
      // The French reader uses the same English article and canonical.
      urls.push(urlEntry(`/blog/${post._id}`, post.updatedAt || post.publishAt))
    }
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`
  cacheSet(key, xml, 5 * 60 * 1000)
  return xml
}
