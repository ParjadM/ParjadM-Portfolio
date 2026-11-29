import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import adminRouter from './routes/admin.js'
import authRouter, { requireAuth } from './auth.js'
import blogRouter from './routes/blog.js'
import blogPages from './routes/blogPages.js'
import { currentEngine, initDatabase } from './db/index.js'
import projectsRouter from './routes/projects.js'
import contactRouter from './routes/contact.js'
import metricsRouter from './routes/metrics.js'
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

export async function createApp() {
  const app = express()

  app.use(cors())
  app.use(express.json())
  app.use(morgan('dev'))

  // Public health check and external stat proxies do not require MongoDB availability.
  app.get('/api/health', async (_req, res) => {
    await initDatabase().catch(() => {})
    res.json({
      status: 'ok',
      service: 'parjad-portfolio-server',
      dbEngine: currentEngine,
      dbConfigured: Boolean(process.env.MONGODB_URI),
      timestamp: new Date().toISOString(),
    })
  })
  app.use('/api/github-stats', githubRouter)
  app.use('/api/leetcode-stats', leetcodeRouter)

  // Check connectivity on each request, including warm serverless instances.
  // connectMongo is a no-op while connected; failures must never activate empty storage.
  app.use(async (_req, res, next) => {
    try {
      await initDatabase()
      next()
    } catch (err) {
      console.error('Database unavailable:', err.message)
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Retry-After', '10')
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

  return app
}


