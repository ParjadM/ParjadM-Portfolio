import { PUBLIC_STATIC_ROUTES } from '../../../src/config/publicRoutes.js'
import { redisClient } from '../db/redis.js'
import { getClientIp, hashClientValue } from './clientIp.js'
import { consumeRateLimit } from './rateLimit.js'

const paths = new Set([...PUBLIC_STATIC_ROUTES.map(route => route.path), '/resume'])
const oneMinute = 60_000
const duplicatesFor = 3_000

const redisAdmission = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[2]) end
  if count > tonumber(ARGV[1]) then return 0 end
  if #KEYS == 2 and not redis.call('SET', KEYS[2], '1', 'NX', 'PX', ARGV[3]) then return 2 end
  return 1
`

export function telemetryPath(value = '/') {
  if (typeof value !== 'string' || value.length > 200) return null
  const raw = value.split(/[?#]/, 1)[0].replace(/^\/fr(?=\/|$)/, '').replace(/\/$/, '') || '/'
  if (paths.has(raw)) return raw
  return /^\/blog\/[a-f0-9]{24}$/i.test(raw) ? raw.toLowerCase() : null
}

export function telemetryVisitor(value = '') {
  return typeof value === 'string' && (value === '' || /^[A-Za-z0-9_-]{16,64}$/.test(value)) ? value : null
}

export function telemetryBucket(path) {
  // Keep one article category instead of trusting arbitrary caller-selected document IDs.
  return path.startsWith('/blog/') ? '/blog' : path
}

export async function admitTelemetry(req, type, visitor, path) {
  const limit = type === 'visit' ? 60 : 120
  const ipKey = `telemetry:${type}:${hashClientValue(getClientIp(req))}`
  const dedupKey = type === 'visit' && visitor ? `telemetry:dedup:${hashClientValue(`${visitor}/${path}`)}` : null
  if (redisClient) {
    const bucket = Math.floor(Date.now() / oneMinute)
    const keys = [`${ipKey}:${bucket}`, ...(dedupKey ? [dedupKey] : [])]
    return Number(await redisClient.eval(redisAdmission, keys, [limit, 90, duplicatesFor]))
  }
  const window = await consumeRateLimit(ipKey, limit, oneMinute)
  if (!window.allowed) return 0
  if (dedupKey && !(await consumeRateLimit(dedupKey, 1, duplicatesFor)).allowed) return 2
  return 1
}
