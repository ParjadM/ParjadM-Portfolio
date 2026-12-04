import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import adminRouter from './routes/admin.js'
import authRouter, { requireAuth } from './auth.js'
import blogRouter from './routes/blog.js'
import blogPages from './routes/blogPages.js'
import { databaseRetryAfter, getDatabaseStatus, initDatabase } from './db/index.js'
import projectsRouter from './routes/projects.js'
import contactRouter from './routes/contact.js'
import metricsRouter, { validateMetricsWrite } from './routes/metrics.js'
import clickupRouter from './routes/clickup.js'
import githubRouter from './routes/github.js'
import leetcodeRouter from './routes/leetcode.js'
import aiRouter from './routes/ai.js'
import appsRouter from './routes/apps.js'
import clientErrorsRouter from './routes/clientErrors.js'
import ogRouter from './routes/og.js'
import algorithmMemorizerRouter from './routes/algorithmMemorizer.js'
import { buildRssFeed } from './routes/blog.js'
import { buildSitemap } from './utils/sitemap.js'
import { isAllowedApiOrigin } from './utils/requestOrigin.js'

const privateApi = /^\/api\/(?:auth|admin)(?:\/|$)|^\/api\/algorithms\/(?:progress|attempts|session)(?:\/|$)/i
const publicCors = cors({ methods: ['GET', 'HEAD'] })
const firstPartyCors = cors({ origin: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] })
const apiGroups = new Set(['auth', 'admin', 'blog', 'projects', 'contact', 'metrics', 'clickup', 'ai', 'apps', 'client-errors', 'og', 'algorithms', 'github-stats', 'leetcode-stats', 'health'])

export async function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.set('query parser', 'simple')
  app.use((req, res, next) => {
    const isPrivate = privateApi.test(req.path)
    if (isPrivate) res.set('Cache-Control', 'private, no-store')
    const [, prefix, group] = req.path.toLowerCase().split('/')
    if (prefix === 'api' && apiGroups.has(group)) {
      req.logGroup = group
      res.once('finish', () => {
        if (res.statusCode >= 500 || res.statusCode === 429) {
          console.warn('API availability event', { group, status: res.statusCode })
        }
      })
    }
    if (prefix !== 'api' || !req.get('origin')) return next()
    const method = req.method === 'OPTIONS' ? req.get('access-control-request-method') : req.method
    if (!isPrivate && ['GET', 'HEAD'].includes(method)) return publicCors(req, res, next)
    if (!isAllowedApiOrigin(req)) return res.status(403).json({ error: 'Origin not allowed' })
    return firstPartyCors(req, res, next)
  })
  app.use(morgan((tokens, req, res) => `${tokens.method(req, res)} ${req.logGroup ? `/api/${req.logGroup}` : 'public'} ${tokens.status(req, res)} ${tokens['response-time'](req, res)} ms`))
  app.use(express.json({ limit: '100kb' }))

  // Public health check and external stat proxies do not require MongoDB availability.
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'parjad-portfolio-server',
      ...getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    })
  })
  app.use('/api/github-stats', githubRouter)
  app.use('/api/leetcode-stats', leetcodeRouter)
  app.use('/api/metrics', validateMetricsWrite)

  // Wait for the shared database client before any database-backed handler runs.
  app.use(async (req, res, next) => {
    try {
      await initDatabase()
      next()
    } catch {
      if (req.logGroup === 'ai') return next()
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Retry-After', String(databaseRetryAfter()))
      res.status(503).json({ code: 'DATABASE_UNAVAILABLE', error: 'Data temporarily unavailable. Please retry.' })
    }
  })

  // RSS feed (also at /api/blog/rss)
  app.get('/feed.xml', async (_req, res) => {
    try {
      const feed = await buildRssFeed()
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600')
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=600, stale-if-error=60')
      res.send(feed)
    } catch (err) {
      res.set({ 'Cache-Control': 'no-store', 'Retry-After': '10' }).status(503).type('text').send('Content temporarily unavailable.')
    }
  })

  // Dynamic sitemap (static routes + published blog posts)
  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const sitemap = await buildSitemap()
      res.setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600')
      res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=600, stale-if-error=60')
      res.send(sitemap)
    } catch (err) {
      res.set({ 'Cache-Control': 'no-store', 'Retry-After': '10' }).status(503).type('text').send('Content temporarily unavailable.')
    }
  })

  app.use(blogPages)

  // API routes
  app.use('/api/auth', authRouter)
  app.use('/api/blog', blogRouter)
  app.use('/api/projects', projectsRouter)
  app.use('/api/admin', requireAuth, adminRouter)
  app.use('/api/contact', contactRouter)
  app.use('/api/metrics', metricsRouter)
  app.use('/api/clickup', clickupRouter)
  app.use('/api/ai', aiRouter)
  app.use('/api/apps', appsRouter)
  app.use('/api/client-errors', clientErrorsRouter)
  app.use('/api/og', ogRouter)
  app.use('/api/algorithms', algorithmMemorizerRouter)

  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const status = [400, 413, 415].includes(err.status) ? err.status : 500
    res.set('Cache-Control', 'no-store')
    return res.status(status).json({ error: status === 413 ? 'Request body too large' : status === 500 ? 'Request failed' : 'Invalid request body' })
  })

  return app
}


