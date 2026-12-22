import { getClientIp, hashClientValue } from './clientIp.js'
import { consumeRateLimit } from './rateLimit.js'

export { impressionPath, telemetryPath } from '../../../shared/telemetryPath.js'

const oneMinute = 60_000
const duplicatesFor = 3_000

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
  // Analytics writes already require MongoDB. Use the same store for admission.
  const window = await consumeRateLimit(ipKey, limit, oneMinute)
  if (!window.allowed) return 0
  if (dedupKey && !(await consumeRateLimit(dedupKey, 1, duplicatesFor)).allowed) return 2
  return 1
}
