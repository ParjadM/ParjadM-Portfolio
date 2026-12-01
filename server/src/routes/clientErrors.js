import { Router } from 'express'
import { ClientError } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { notifyErrorSpike } from '../utils/alertNotify.js'
import { checkRateLimit } from '../utils/rateLimit.js'
import { getClientIp, hashClientValue } from '../utils/clientIp.js'

const router = Router()

function scrub(value, max) {
  if (typeof value !== 'string') return ''
  return value.slice(0, max * 2)
    .replace(/([\w/@.%-]+)[?#][^\s)]+/g, '$1')
    .replace(/\bBearer\s+\S+/gi, '[redacted]')
    .replace(/\b[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,}\b/g, '[redacted]')
    .replace(/\b[^\s@]+@[^\s@]+\.[A-Za-z]{2,}\b/g, '[redacted]')
    .slice(0, max)
}

function diagnosticPath(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return ''
  return raw.split(/[?#]/, 1)[0].slice(0, 200)
}

// POST /api/client-errors - browser error reports
router.post('/', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') return res.json({ ok: true })

    const { message, stack, source, url } = req.body || {}
    if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ error: 'Missing message' })

    const ip = hashClientValue(getClientIp(req))
    const allowed = await checkRateLimit(`clienterr:${ip}`, 20, 60 * 60 * 1000)
    if (!allowed) return res.json({ ok: true })

    await ClientError.create({
      message: scrub(message, 500),
      stack: scrub(stack, 2_000),
      source: scrub(source, 200),
      url: diagnosticPath(url),
      userAgent: (req.get('user-agent') || '').slice(0, 300),
    })

    if (await checkRateLimit('clienterr:check-spike', 1, 60_000)) {
      const windowMinutes = Math.max(1, Math.min(60, Number(process.env.ERROR_ALERT_WINDOW_MINUTES) || 15))
      const since = new Date(Date.now() - windowMinutes * 60_000)
      const count = await ClientError.countDocuments({ createdAt: { $gte: since } })
      await notifyErrorSpike({ count, windowMinutes })
    }

    res.json({ ok: true })
  } catch {
    // Never let error reporting cause more errors client-side
    res.json({ ok: true })
  }
})

export default router
