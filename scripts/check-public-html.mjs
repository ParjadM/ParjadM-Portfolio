import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import { PUBLIC_STATIC_ROUTES } from '../src/config/publicRoutes.js'
import { SITE_URL } from '../src/config/site.js'
import { localizePath } from '../src/utils/i18nRouting.js'

// Run after the build, using its actual HTML and the same article renderer
// packaged with the Vercel function. No network or CMS credentials are needed.
process.env.NODE_ENV = 'production'
// A local node_modules tree can mask a missing dependency in the deployed function.
async function loadIsolatedRenderer() {
  const directory = mkdtempSync(join(tmpdir(), 'portfolio-blog-'))
  try {
    const entry = join(directory, 'render-blog.mjs')
    copyFileSync(new URL('../server/dist/render-blog.mjs', import.meta.url), entry)
    return await import(pathToFileURL(entry).href)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
const { renderBlog } = await loadIsolatedRenderer()
const dist = new URL('../dist/', import.meta.url)
const robots = readFileSync(new URL('robots.txt', dist), 'utf8')
assert.deepEqual(robots.match(/^Sitemap: .+$/gim), [`Sitemap: ${SITE_URL}/sitemap.xml`])
const template = readFileSync(new URL('../server/dist/page-template.html', import.meta.url), 'utf8')
const id = '0123456789abcdef01234567'
const post = { id, title: 'Rendering fixture', excerpt: 'Article excerpt', content: '## Example\n\nText from Markdown.', tags: [] }
let count = 0

function checkPage(html, { pathname, canonical = pathname, indexable = true, lang, article = false }) {
  const dom = new JSDOM(html)
  const doc = dom.window.document
  assert.equal(doc.documentElement.lang, lang, pathname)
  assert.ok(doc.title && doc.querySelector('meta[name="description"]')?.content, pathname)
  const expectedCanonical = canonical === null ? undefined : SITE_URL + canonical
  assert.equal(doc.querySelectorAll('link[rel="canonical"]').length, canonical === null ? 0 : 1, pathname)
  assert.equal(doc.querySelector('link[rel="canonical"]')?.href, expectedCanonical, pathname)
  assert.equal(doc.querySelector('meta[property="og:url"]')?.content, expectedCanonical, pathname)
  assert.equal(Boolean(doc.querySelector('meta[name="robots"]')?.content.includes('noindex')), !indexable, pathname)
  const enUrl = SITE_URL + localizePath(pathname, 'en')
  const expectedAlternates = indexable && !article ? {
    en: enUrl,
    'fr-CA': SITE_URL + localizePath(pathname, 'fr'),
    'x-default': enUrl,
  } : {}
  const alternates = [...doc.querySelectorAll('link[rel="alternate"][hreflang]')]
  assert.equal(alternates.length, Object.keys(expectedAlternates).length, pathname)
  assert.deepEqual(Object.fromEntries(alternates.map(link => [link.hreflang, link.href])), expectedAlternates, pathname)
  assert.equal(doc.querySelector('link[rel="alternate"][type="application/rss+xml"]')?.href, SITE_URL + '/feed.xml', pathname)
  assert.equal(Boolean(doc.querySelector('link[rel="preload"][as="image"]')), ['/', '/fr'].includes(pathname), pathname)
  assert.ok(doc.querySelector('main h1')?.textContent.trim(), pathname)
  const adsenseSrc = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5089808267007371'
  const headAdScripts = doc.head.querySelectorAll(`script[src="${adsenseSrc}"]`)
  assert.equal(headAdScripts.length, 1, `${pathname} must include the global AdSense verification script once in <head>`)
  assert.equal(doc.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]').length, 1, `${pathname} must not load adsbygoogle.js more than once`)
  assert.equal(headAdScripts[0].hasAttribute('async'), true, `${pathname} AdSense script must be async`)
  assert.equal(headAdScripts[0].getAttribute('crossorigin'), 'anonymous', `${pathname} AdSense script must have crossorigin="anonymous"`)
  assert.equal(doc.querySelectorAll('ins.adsbygoogle').length, 0, `${pathname} must not activate manual ad placements`)
  assert.ok(!html.includes('enable_page_level_ads'), `${pathname} must keep Auto ads disabled`)
  const consentScript = [...doc.head.querySelectorAll('script:not([src])')].find((el) => el.textContent.includes("consent','default'"))
  assert.ok(consentScript, `${pathname} must initialize default advertising consent in <head>`)
  assert.ok(Boolean(consentScript.compareDocumentPosition(headAdScripts[0]) & 4), `${pathname} must set consent defaults before loading adsbygoogle.js`)
  for (const el of doc.querySelectorAll('[src^="/assets/"],[href^="/assets/"]')) {
    const asset = el.getAttribute('src') || el.getAttribute('href')
    assert.ok(existsSync(new URL(asset.slice(1), dist)), `${pathname} refers to missing ${asset}`)
  }
  if (article) {
    assert.ok(doc.querySelector('main article')?.textContent.includes('Text from Markdown.'), pathname)
    assert.equal(JSON.parse(doc.querySelector('#public-page-data').textContent).payload.post.id, id)
  }
  if (canonical !== null && pathname.split('?')[0].endsWith('/blog')) {
    assert.ok([...doc.querySelectorAll('main a')].some(el => el.getAttribute('href')?.endsWith('/blog/' + id)), pathname)
  }
  dom.window.close()
  count++
}

for (const route of PUBLIC_STATIC_ROUTES) {
  for (const locale of ['en', 'fr']) {
    const pathname = localizePath(route.path, locale)
    const lang = locale === 'fr' ? 'fr-CA' : 'en'
    const html = route.id === 'blog'
      ? renderBlog(template, pathname, { url: '/api/blog?page=1&limit=12', payload: { posts: [post] } }, false, false)
      : readFileSync(new URL(pathname === '/' ? 'index.html' : pathname.slice(1) + '.html', dist), 'utf8')
    checkPage(html, { pathname, lang, indexable: route.indexable })
  }
}

for (const locale of ['en', 'fr']) {
  const canonical = '/blog/' + id
  const pathname = localizePath(canonical, locale)
  const lang = locale === 'fr' ? 'fr-CA' : 'en'
  const data = { url: '/api/blog/' + id, payload: { post } }
  checkPage(renderBlog(template, pathname, data, true, false), { pathname, canonical, lang, article: true })
  checkPage(renderBlog(template, pathname, null, true, true), { pathname, canonical: null, lang, indexable: false })
  const paged = localizePath('/blog', locale) + '?page=2'
  const secondPage = { url: '/api/blog?page=2&limit=12', payload: { posts: [post], pagination: { totalItems: 13, totalPages: 2 } } }
  const html = renderBlog(template, paged, secondPage, false, false)
  checkPage(html, { pathname: paged, lang })
  assert.ok(html.includes('href="' + localizePath('/blog', locale) + '"'), 'Page two must link back to page one')

  const filtered = localizePath('/blog', locale) + '?category=technology'
  const categoryData = { url: '/api/blog?page=1&limit=12&category=technology', payload: { posts: [post] } }
  checkPage(renderBlog(template, filtered, categoryData, false, false), { pathname: filtered, lang, indexable: false })

  const missingPage = localizePath('/blog', locale) + '?page=99'
  checkPage(renderBlog(template, missingPage, null, false, true), { pathname: missingPage, canonical: null, lang, indexable: false })

  const missingPath = localizePath('/404', locale)
  checkPage(readFileSync(new URL(missingPath.slice(1) + '.html', dist), 'utf8'), {
    pathname: missingPath, canonical: null, lang, indexable: false,
  })
}

console.log(`Public HTML check passed for ${count} localized pages and article states.`)
