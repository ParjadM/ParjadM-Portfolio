import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import { checkRateLimit } from '../utils/rateLimit.js'
import { getClientIp, hashClientValue } from '../utils/clientIp.js'
import { getRequestOrigin, isFirstPartyOrigin } from '../utils/requestOrigin.js'
import { currentEngine } from '../db/index.js'
import {
  listAlgorithms,
  getAlgorithmById,
  getAlgorithmBySlug,
  saveAttempt,
  getProgress,
} from '../services/algorithmMemorizerStore.js'

const router = Router()
const memoryRate = new Map()
const memorySessions = new Map()
const progressSchema = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false })
const ProgressSession = mongoose.models.AlgorithmProgressSession ||
  mongoose.model('AlgorithmProgressSession', progressSchema, 'algorithm_progress_sessions')

const MAX_CODE_LENGTH = 20_000
const MAX_OUTPUT_LENGTH = 8_000
const PROGRESS_SESSION_MS = 180 * 24 * 60 * 60 * 1_000
const validId = /^[a-z0-9_-]{1,64}$/i

function allowPrivateOrigin(req) {
  const site = req.get('sec-fetch-site')
  return isFirstPartyOrigin(req) && (!site || site === 'same-origin')
}

async function allowRate(key, limit, windowMs) {
  if (currentEngine === 'mongo') return checkRateLimit(key, limit, windowMs)
  const now = Date.now()
  const entry = memoryRate.get(key)
  if (!entry || now - entry.start > windowMs) {
    memoryRate.set(key, { start: now, count: 1 })
    return true
  }
  entry.count += 1
  return entry.count <= limit
}

function progressCookie(origin) {
  const secure = origin.startsWith('https:')
  return { name: secure ? '__Host-parjadm-progress' : 'parjadm-progress', options: { secure, httpOnly: true, sameSite: 'strict', path: '/' } }
}

function progressId(origin, token) {
  return hashClientValue(`algorithm-progress:${origin}:${token}`)
}

async function readProgressSession(req) {
  const origin = getRequestOrigin(req)
  if (!origin) return null
  const prefix = `${progressCookie(origin).name}=`
  const cookies = (req.get('cookie') || '').split(';').map(value => value.trim()).filter(value => value.startsWith(prefix))
  if (cookies.length !== 1) return null
  const token = cookies[0].slice(prefix.length)
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  const id = progressId(origin, token)
  const now = Date.now()
  if (currentEngine === 'mongo') {
    return await ProgressSession.exists({ _id: id, expiresAt: { $gt: new Date(now) } }) ? id : null
  }
  if (memorySessions.get(id) > now) return id
  memorySessions.delete(id)
  return null
}

function publicAttempt(attempt) {
  if (!attempt) return null
  const { visitorId: _privateId, ...visible } = attempt
  return visible
}

router.use(['/progress', '/session', '/attempts'], (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})

router.get('/', async (_req, res) => {
  try {
    const algorithms = await listAlgorithms({ admin: false })
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')
    res.json({
      algorithms: algorithms.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        category: a.category,
        difficulty: a.difficulty,
        description: a.description,
        image: a.image,
        timeComplexity: a.timeComplexity,
        spaceComplexity: a.spaceComplexity,
        order: a.order,
        visibleTestCount: (a.testCases || []).filter((t) => t.visible).length,
      })),
      limits: { maxCodeLength: MAX_CODE_LENGTH, maxOutputLength: MAX_OUTPUT_LENGTH },
    })
  } catch {
    res.status(503).json({ error: 'Could not load algorithms' })
  }
})

router.post('/session', async (req, res) => {
  if (!allowPrivateOrigin(req)) return res.status(403).json({ error: 'Request origin denied' })
  try {
    if (await readProgressSession(req)) return res.sendStatus(204)
    if (!await allowRate(`algo:session:${hashClientValue(getClientIp(req))}`, 20, 60 * 60_000)) {
      return res.status(429).json({ error: 'Too many progress sessions. Try again later.' })
    }
    const origin = getRequestOrigin(req)
    const cookie = progressCookie(origin)
    const token = randomBytes(32).toString('base64url')
    const id = progressId(origin, token)
    const expiresAt = Date.now() + PROGRESS_SESSION_MS
    if (currentEngine === 'mongo') {
      await ProgressSession.create({ _id: id, expiresAt: new Date(expiresAt) })
    } else {
      if (memorySessions.size >= 1_024) {
        for (const [key, expires] of memorySessions) {
          if (expires <= Date.now()) memorySessions.delete(key)
        }
        if (memorySessions.size >= 1_024) return res.status(503).json({ error: 'Could not start a progress session' })
      }
      memorySessions.set(id, expiresAt)
    }
    res.cookie(cookie.name, token, { ...cookie.options, maxAge: PROGRESS_SESSION_MS })
    return res.sendStatus(204)
  } catch {
    return res.status(503).json({ error: 'Could not start a progress session' })
  }
})

router.delete('/session', async (req, res) => {
  if (!allowPrivateOrigin(req)) return res.status(403).json({ error: 'Request origin denied' })
  try {
    const origin = getRequestOrigin(req)
    const cookie = progressCookie(origin)
    const id = await readProgressSession(req)
    if (id) {
      if (currentEngine === 'mongo') {
        await ProgressSession.deleteOne({ _id: id })
      } else {
        memorySessions.delete(id)
      }
    }
    res.clearCookie(cookie.name, cookie.options)
    return res.sendStatus(204)
  } catch {
    return res.status(503).json({ error: 'Could not clear progress session' })
  }
})

router.get('/progress', async (req, res) => {
  const { algorithmId } = req.query
  if (algorithmId !== undefined && (typeof algorithmId !== 'string' || !validId.test(algorithmId))) {
    return res.status(400).json({ error: 'Invalid algorithm ID' })
  }
  try {
    const visitorId = await readProgressSession(req)
    const progress = visitorId ? await getProgress(visitorId, algorithmId) : { attempts: [], personalBest: null, attemptCount: 0 }
    return res.json({
      attempts: progress.attempts.map(publicAttempt),
      personalBest: publicAttempt(progress.personalBest),
      attemptCount: progress.attemptCount,
      notice: 'Progress is tied to this browser’s progress session.',
    })
  } catch {
    return res.status(503).json({ error: 'Could not load progress' })
  }
})

router.get('/:idOrSlug', async (req, res) => {
  try {
    const key = req.params.idOrSlug
    const forRunner = req.query.runner === '1'
    let algo = currentEngine !== 'mongo' || mongoose.isObjectIdOrHexString(key)
      ? await getAlgorithmById(key, { forRunner }) : null
    if (!algo) algo = await getAlgorithmBySlug(key, { forRunner })
    if (!algo) return res.status(404).json({ error: 'Algorithm not found' })

    // Never expose reference on public API
    const { reference: _ref, ...safe } = algo
    res.setHeader('Cache-Control', forRunner ? 'private, no-store' : 'public, max-age=30')
    res.json({
      algorithm: safe,
      limits: { maxCodeLength: MAX_CODE_LENGTH, maxOutputLength: MAX_OUTPUT_LENGTH },
      notice: 'Hidden tests are evaluated in your browser worker and are not cryptographically secret.',
    })
  } catch {
    res.status(503).json({ error: 'Could not load the algorithm' })
  }
})

/**
 * Persist an attempt result after client-side (Pyodide) evaluation.
 * Server does not execute Python.
 */
router.post('/attempts', async (req, res) => {
  if (!allowPrivateOrigin(req)) return res.status(403).json({ error: 'Request origin denied' })
  try {
    const body = req.body || {}
    const { algorithmId, difficultyMode, elapsedMilliseconds, passed } = body
    if (typeof algorithmId !== 'string' || !validId.test(algorithmId)) return res.status(400).json({ error: 'Invalid algorithm ID' })
    if (!['easy', 'hard'].includes(difficultyMode) || typeof passed !== 'boolean') return res.status(400).json({ error: 'Invalid attempt result' })

    if (!Number.isFinite(elapsedMilliseconds) || elapsedMilliseconds < 0) {
      return res.status(400).json({ error: 'Invalid elapsedMilliseconds' })
    }
    if ((typeof body.code === 'string' && body.code.length > MAX_CODE_LENGTH) || body.codeLength > MAX_CODE_LENGTH) {
      return res.status(400).json({ error: 'Code exceeds maximum length' })
    }
    const visitorId = await readProgressSession(req)
    if (!visitorId) return res.status(401).json({ code: 'PROGRESS_SESSION_REQUIRED', error: 'Start a browser progress session first.' })
    const allowed = await allowRate(`algo:attempt:${hashClientValue(getClientIp(req))}`, 40, 60 * 60_000)
    if (!allowed) return res.status(429).json({ error: 'Too many attempts. Try again later.' })

    // Do not persist submitted source code — only results metadata
    const saved = await saveAttempt({
      visitorId,
      algorithmId,
      difficultyMode,
      elapsedMilliseconds,
      passed,
      testResults: sanitizeTestResults(body.testResults),
    })

    const progress = await getProgress(visitorId, saved.algorithmId)
    const isPersonalBest =
      passed &&
      progress.personalBest &&
      Number(progress.personalBest.elapsedMilliseconds) === Number(saved.elapsedMilliseconds)

    res.status(201).json({
      ok: true,
      attempt: publicAttempt(saved),
      personalBest: publicAttempt(progress.personalBest),
      isPersonalBest,
      attemptCount: progress.attemptCount,
      notice: 'Progress is tied to this browser and may be lost if storage is cleared.',
    })
  } catch {
    res.status(503).json({ error: 'Could not save the attempt' })
  }
})

function sanitizeTestResults(raw) {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 50).map((t) => ({
    id: String(t?.id || '').slice(0, 64),
    name: String(t?.name || '').slice(0, 120),
    visible: !!t?.visible,
    passed: !!t?.passed,
    error: String(t?.error || '').slice(0, 500),
    output: String(t?.output || '').slice(0, 200),
  }))
}

export default router
export { MAX_CODE_LENGTH, MAX_OUTPUT_LENGTH }
