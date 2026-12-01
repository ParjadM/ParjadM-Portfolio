import { Router } from 'express'
import { CommunityApp } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { checkRateLimit } from '../utils/rateLimit.js'
import { getClientIp, hashClientValue } from '../utils/clientIp.js'

const router = Router()

function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && !u.username && !u.password
  } catch {
    return false
  }
}

// GET /api/apps - approved apps only (public, powers the OS App Store)
router.get('/', async (_req, res) => {
  try {
    if (currentEngine !== 'mongo') {
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ apps: [] })
    }
    const docs = await CommunityApp.find(
      { status: 'approved' },
      { name: 1, description: 1, url: 1, iconUrl: 1, author: 1, approvedAt: 1 }
    ).sort({ approvedAt: -1 }).limit(200).lean()
    res.setHeader('Cache-Control', 'no-store')
    res.json({ apps: docs.map(d => ({ id: d._id.toString(), ...d })) })
  } catch {
    res.setHeader('Cache-Control', 'no-store')
    res.json({ apps: [] })
  }
})

// POST /api/apps/submit - public submission, lands in the moderation queue
router.post('/submit', async (req, res) => {
  try {
    if (currentEngine !== 'mongo') return res.status(503).json({ error: 'Store unavailable' })

    const { name, description, url, iconUrl, author, authorEmail, company } = req.body || {}

    // Honeypot: real users never fill the hidden 'company' field
    if (company) return res.json({ ok: true })

    if (![name, description, url, author].every(value => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ error: 'Missing required fields' })
    }
    if (name.length > 60 || description.length > 300 || author.length > 60 ||
      (authorEmail && (typeof authorEmail !== 'string' || authorEmail.length > 254))) {
      return res.status(400).json({ error: 'Field too long' })
    }
    if (!isValidHttpsUrl(url)) {
      return res.status(400).json({ error: 'App URL must be a valid https:// link' })
    }
    if (iconUrl && !isValidHttpsUrl(iconUrl)) {
      return res.status(400).json({ error: 'Icon URL must be a valid https:// link' })
    }

    const ip = getClientIp(req)
    const allowed = await checkRateLimit(`appsubmit:${hashClientValue(ip)}`, 3, 60 * 60 * 1000)
    if (!allowed) return res.status(429).json({ error: 'Too many submissions. Try again later.' })

    // Avoid duplicate pending/approved entries for the same URL
    const existing = await CommunityApp.findOne({ url: String(url).trim(), status: { $in: ['pending', 'approved'] } }).lean()
    if (existing) return res.status(409).json({ error: 'This app has already been submitted' })

    const doc = await CommunityApp.create({
      name: String(name).trim(),
      description: String(description).trim(),
      url: String(url).trim(),
      iconUrl: iconUrl ? String(iconUrl).trim() : '',
      author: String(author).trim(),
      authorEmail: authorEmail ? String(authorEmail).trim() : '',
      status: 'pending',
      submittedIp: ip,
    })
    res.status(201).json({ ok: true, id: doc._id.toString(), status: 'pending' })
  } catch {
    res.status(500).json({ error: 'App submission failed' })
  }
})

export default router
