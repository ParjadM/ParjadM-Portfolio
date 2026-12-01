import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { getClientIp } from './utils/clientIp.js'
import { getRequestOrigin, isFirstPartyOrigin } from './utils/requestOrigin.js'
import { addAuthEntry, consumeAuthAttempt, deleteAuthEntry, getAuthEntry } from './authStore.js'

const router = Router()
const SESSION_MS = 30 * 60_000
const ATTEMPT_WINDOW_MS = 10 * 60_000
const TOTP_STEP_MS = 30_000
const MAX_LOGIN_FIELD = 1_024
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

function protectedRuntime() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
}

function adminConfig() {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password, JWT_SECRET: key, ADMIN_TOTP_SECRET: otp } = process.env
  if (!username?.trim() || !password?.trim() || username.length > MAX_LOGIN_FIELD || password.length > MAX_LOGIN_FIELD || !key?.trim() || Buffer.byteLength(key) < 32) return null
  const otpKey = otp === undefined ? null : decodeTotpKey(otp)
  if (otp !== undefined && !otpKey) return null
  return { username, password, key, otpKey }
}

function decodeTotpKey(value) {
  if (!/^[A-Z2-7]{32,103}={0,6}$/i.test(value)) return null
  const bytes = []
  let bits = 0
  let pending = 0
  for (const character of value.toUpperCase().replace(/=+$/, '')) {
    pending = (pending << 5) | BASE32.indexOf(character)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push(pending >> bits)
      pending &= (1 << bits) - 1
    }
  }
  return pending === 0 && bytes.length >= 20 ? Buffer.from(bytes) : null
}

function verifiedTotpStep(key, otp, now) {
  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return null
  const current = Math.floor(now / TOTP_STEP_MS)
  for (const step of [current, current - 1, current + 1]) {
    const bytes = Buffer.alloc(8)
    bytes.writeBigUInt64BE(BigInt(step))
    const digest = createHmac('sha1', key).update(bytes).digest()
    const offset = digest.at(-1) & 15
    const expected = ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0')
    if (timingSafeEqual(Buffer.from(otp), Buffer.from(expected))) return step
  }
  return null
}

function keyedId(key, prefix, ...parts) {
  return prefix + ':' + createHmac('sha256', key).update(JSON.stringify([prefix, ...parts])).digest('base64url')
}

function matchText(actual, expected) {
  if (typeof actual !== 'string' || actual.length > MAX_LOGIN_FIELD) return false
  return timingSafeEqual(createHash('sha256').update(actual).digest(), createHash('sha256').update(expected).digest())
}

function allowsOrigin(req) {
  const fetchSite = req.get('sec-fetch-site')
  return safeMethods.has(req.method) || (isFirstPartyOrigin(req) && (!fetchSite || fetchSite === 'same-origin'))
}

function sameOrigin(req, res, next) {
  return allowsOrigin(req) ? next() : res.status(403).json({ error: 'Request origin denied' })
}

function cookieSettings(req) {
  const secure = getRequestOrigin(req)?.startsWith('https:') === true
  return { name: secure ? '__Host-parjadm-admin' : 'parjadm-admin', options: { httpOnly: true, sameSite: 'strict', secure, path: '/' } }
}

function readSessionToken(req, name) {
  const prefix = `${name}=`
  const cookies = (req.get('cookie') || '').split(';').map(cookie => cookie.trim()).filter(cookie => cookie.startsWith(prefix))
  if (cookies.length !== 1) return null
  const token = cookies[0].slice(prefix.length)
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null
}

function sessionId(config, origin, token) {
  return keyedId(config.key, 'admin-session', origin, config.username, config.password, config.otpKey?.toString('base64'), token)
}

function unavailable(res) {
  return res.status(503).json({ error: 'Authentication temporarily unavailable' })
}

function unauthorized(res) {
  return res.status(401).json({ error: 'Unauthorized' })
}

function limitResponse(res, resetAt, count, limit) {
  if (count === limit + 1) console.warn('Admin login rate limit reached')
  res.set('Retry-After', String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1_000))))
  return res.status(429).json({ error: 'Too many login attempts. Try again later.' })
}

function privateAuthResponse(_req, res, next) {
  res.set('Cache-Control', 'private, no-store')
  next()
}

router.use(privateAuthResponse, sameOrigin)

export async function requireAuth(req, res, next) {
  res.set('Cache-Control', 'private, no-store')
  if (!allowsOrigin(req)) return res.status(403).json({ error: 'Request origin denied' })
  const token = readSessionToken(req, cookieSettings(req).name)
  if (!token) return unauthorized(res)
  const config = adminConfig()
  const origin = getRequestOrigin(req)
  if (!config || !origin) return unavailable(res)
  const id = sessionId(config, origin, token)
  try {
    if (!await getAuthEntry(id)) return unauthorized(res)
  } catch {
    return unavailable(res)
  }
  req.user = { username: config.username }
  req.adminSessionId = id
  return next()
}

router.post('/login', async (req, res) => {
  const config = adminConfig()
  const origin = getRequestOrigin(req)
  if (!config || !origin) return unavailable(res)
  const now = Date.now()
  const bucket = Math.floor(now / ATTEMPT_WINDOW_MS)
  const resetAt = (bucket + 1) * ATTEMPT_WINDOW_MS
  const scope = process.env.VERCEL_ENV || (protectedRuntime() ? 'production' : 'local')
  const clientLimit = 5
  const globalLimit = 30
  try {
    const clientCount = await consumeAuthAttempt(keyedId(config.key, 'admin-client-limit', scope, getClientIp(req), bucket), resetAt)
    if (clientCount > clientLimit) return limitResponse(res, resetAt, clientCount, clientLimit)
    const totalCount = await consumeAuthAttempt(keyedId(config.key, 'admin-global-limit', scope, bucket), resetAt)
    if (totalCount > globalLimit) return limitResponse(res, resetAt, totalCount, globalLimit)

    const { username, password, otp } = req.body || {}
    const usernameMatches = matchText(username, config.username)
    const passwordMatches = matchText(password, config.password)
    if (!usernameMatches || !passwordMatches) return res.status(401).json({ error: 'Invalid credentials' })
    if (config.otpKey) {
      if (!otp) return res.status(403).json({ code: 'MFA_REQUIRED', error: 'Enter the code from your authenticator.' })
      const step = verifiedTotpStep(config.otpKey, otp, now)
      if (step === null) return res.status(401).json({ error: 'Invalid credentials or authenticator code' })
      const mfaId = keyedId(config.key, 'admin-totp', config.username, config.otpKey.toString('base64'), step)
      if (!await addAuthEntry(mfaId, (step + 2) * TOTP_STEP_MS)) return res.status(401).json({ error: 'Invalid credentials or authenticator code' })
    }

    const token = randomBytes(32).toString('base64url')
    const settings = cookieSettings(req)
    const oldToken = readSessionToken(req, settings.name)
    if (oldToken) await deleteAuthEntry(sessionId(config, origin, oldToken))
    if (!await addAuthEntry(sessionId(config, origin, token), Date.now() + SESSION_MS)) return unavailable(res)
    res.cookie(settings.name, token, { ...settings.options, maxAge: SESSION_MS })
    console.info('Admin session issued')
    return res.json({ user: { username: config.username } })
  } catch {
    return unavailable(res)
  }
})

router.post('/logout', requireAuth, async (req, res) => {
  try {
    await deleteAuthEntry(req.adminSessionId)
  } catch {
    return unavailable(res)
  }
  const settings = cookieSettings(req)
  res.clearCookie(settings.name, settings.options)
  console.info('Admin session revoked')
  return res.json({ ok: true })
})

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }))

export default router
