import { isIP } from 'node:net'
import { createHash } from 'node:crypto'

export function getClientIp(req) {
  // Vercel overwrites this header at ingress. Direct deployments use the socket.
  const address = process.env.VERCEL ? req.get('x-vercel-forwarded-for') : req.socket.remoteAddress
  const ip = typeof address === 'string' ? address.replace(/^::ffff:/i, '') : ''
  return isIP(ip) ? ip : 'unknown'
}

export function hashClientValue(value) {
  return createHash('sha256').update(value).digest('hex')
}
