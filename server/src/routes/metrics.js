import { Router } from 'express'
import { currentEngine } from '../db/index.js'
import { Analytics, Visitor, AnalyticsDaily, VisitorDay, VisitorDayPath, DeviceStats, HourlyStats, AccessLog, WebVital } from '../db/mongo.js'
import { parseUserAgent } from '../utils/userAgent.js'
import { redisClient } from '../db/redis.js'
import { admitTelemetry, telemetryBucket, telemetryPath, telemetryVisitor } from '../utils/telemetry.js'
const router = Router()
const vitalNames = ['CLS', 'INP', 'LCP', 'FCP', 'TTFB']

export async function admitMetricsWrite(req, res, next) {
  const type = req.path.toLowerCase().replace(/\/$/, '')
  if (req.method !== 'POST' || !['/visit', '/vitals'].includes(type)) return next()
  const { name, value, path, visitorId } = req.body || {}
  const safePath = telemetryPath(path)
  const safeVisitor = telemetryVisitor(visitorId)
  const validVital = vitalNames.includes(name) && typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 300_000
  if (!safePath || safeVisitor === null || (type === '/vitals' && !validVital)) {
    return res.status(400).json({ error: 'Invalid metrics submission' })
  }
  req.metricsWrite = { visitorId: safeVisitor, path: safePath }
  if (!redisClient) return next()
  try {
    const admission = await admitTelemetry(req, type.slice(1), safeVisitor, safePath)
    if (admission === 0) return res.set('Retry-After', '60').status(429).json({ error: 'Too many requests' })
    if (admission === 2) return res.json({ ok: true, duplicate: true })
    req.metricsWrite.admitted = true
    return next()
  } catch {
    return res.set('Cache-Control', 'no-store').status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
  }
}

// POST /api/metrics/visit { visitorId?: string }
router.post('/visit', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') {
      res.setHeader('Cache-Control', 'no-store')
      return res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
    }

    const { visitorId, path: requestPath, admitted } = req.metricsWrite
    const path = telemetryBucket(requestPath)
    const admission = admitted ? 1 : await admitTelemetry(req, 'visit', visitorId, requestPath)
    if (admission === 0) return res.set('Retry-After', '60').status(429).json({ error: 'Too many requests' })
    if (admission === 2) return res.json({ ok: true, duplicate: true })
    const today = new Date().toISOString().slice(0, 10)

    // Stage 1: visitor uniqueness upserts (independent of each other)
    const [globalRes, dayRes, pathRes] = await Promise.all([
      visitorId
        ? Visitor.updateOne({ visitorId }, { $setOnInsert: { visitorId } }, { upsert: true })
        : null,
      visitorId
        ? VisitorDay.updateOne({ date: today, visitorId }, { $setOnInsert: { date: today, visitorId } }, { upsert: true })
        : null,
      visitorId
        ? VisitorDayPath.updateOne({ date: today, path, visitorId }, { $setOnInsert: { date: today, path, visitorId } }, { upsert: true })
        : null,
    ])
    const incUnique = globalRes?.upsertedCount > 0 ? 1 : 0
    const dayIncUnique = dayRes?.upsertedCount > 0 ? 1 : 0
    const pathIncUnique = pathRes?.upsertedCount > 0 ? 1 : 0

    // Parse User Agent manually or fallback to Unknown to prevent Vercel crashes
    const uaString = req.headers['user-agent'] || ''
    const { browser: browserName, os: osName } = parseUserAgent(uaString)
    const currentHour = new Date().getHours()

    // Stage 2: all counter updates and the access log, in parallel
    const [updated] = await Promise.all([
      Analytics.findOneAndUpdate(
        { key: 'global' },
        { $inc: { pageviews: 1, uniqueVisitors: incUnique } },
        { new: true, upsert: true, setDefaultsOnInsert: false }
      ).lean(),
      AnalyticsDaily.bulkWrite([['global', dayIncUnique], [`path:${path}`, pathIncUnique]].map(([key, uniqueVisitors]) => ({
        updateOne: { filter: { date: today, key }, update: { $inc: { pageviews: 1, uniqueVisitors } }, upsert: true },
      })), { ordered: false }),
      DeviceStats.bulkWrite([['browser', browserName], ['os', osName]].map(([type, name]) => ({
        updateOne: { filter: { type, name }, update: { $inc: { count: 1 } }, upsert: true },
      })), { ordered: false }),
      HourlyStats.updateOne(
        { date: today, hour: currentHour },
        { $setOnInsert: { date: today, hour: currentHour }, $inc: { pageviews: 1, uniqueVisitors: dayIncUnique } },
        { upsert: true }
      ),
      // Access log is best-effort (capped collection handles truncation)
      AccessLog.create({
        path: path,
        method: req.method || 'POST',
        visitorId: visitorId,
        userAgent: uaString,
        browser: browserName,
        os: osName
      }).catch(() => {
        console.warn('Analytics access log write failed')
      }),
    ])

    res.json({ ok: true, pageviews: updated?.pageviews || 0, uniqueVisitors: updated?.uniqueVisitors || 0 })
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
  }
})

// GET /api/metrics
router.get('/', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store')
    if (currentEngine !== 'mongo') return res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
    const doc = await Analytics.findOne({ key: 'global' }).lean()
    if (!doc) return res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
    res.json({ available: true, pageviews: doc.pageviews, uniqueVisitors: doc.uniqueVisitors })
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
  }
})

// GET /api/metrics/series?range=7|30
router.get('/series', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600')
    if (currentEngine !== 'mongo') return res.json({ series: [] })
    const range = Math.min(30, Math.max(1, Number(req.query.range || 7)))
    const today = new Date()
    const dates = Array.from({ length: range }).map((_, i) => {
      const d = new Date(today)
      d.setDate(d.getDate() - (range - 1 - i))
      return d.toISOString().slice(0, 10)
    })
    const docs = await AnalyticsDaily.find({ key: 'global', date: { $in: dates } }).lean()
    const byDate = new Map(docs.map(d => [d.date, d]))
    const series = dates.map(d => ({ date: d, pageviews: byDate.get(d)?.pageviews || 0, uniqueVisitors: byDate.get(d)?.uniqueVisitors || 0 }))
    res.json({ series })
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
  }
})

// GET /api/metrics/paths?range=7|30 returns totals per path
router.get('/paths', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') return res.json({ paths: [] })
    const range = Math.min(30, Math.max(1, Number(req.query.range || 7)))
    const today = new Date()
    const start = new Date(today)
    start.setDate(start.getDate() - (range - 1))
    const startDate = start.toISOString().slice(0, 10)
    const docs = await AnalyticsDaily.aggregate([
      { $match: { key: { $regex: /^path:/ }, date: { $gte: startDate } } },
      { $group: { _id: '$key', pageviews: { $sum: '$pageviews' }, uniqueVisitors: { $sum: '$uniqueVisitors' } } },
      { $sort: { pageviews: -1 } },
      { $limit: 10 },
    ])
    const paths = docs.flatMap(d => {
      const path = telemetryPath(d._id.slice(5))
      return path ? [{ path, pageviews: d.pageviews, uniqueVisitors: d.uniqueVisitors }] : []
    })
    res.json({ paths })
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ available: false, error: 'Metrics temporarily unavailable' })
  }
})

// POST /api/metrics/vitals { name, value, rating?, path?, visitorId? }
router.post('/vitals', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') return res.json({ ok: true })

    const { name, value, rating } = req.body || {}
    const { path, visitorId, admitted } = req.metricsWrite
    if (!admitted && await admitTelemetry(req, 'vitals') === 0) return res.set('Retry-After', '60').status(429).json({ error: 'Too many requests' })

    await WebVital.create({
      name,
      value,
      rating: ['good', 'needs-improvement', 'poor'].includes(rating) ? rating : '',
      path: telemetryBucket(path),
      visitorId,
    })
    res.json({ ok: true })
  } catch {
    res.json({ ok: true })
  }
})

export default router


