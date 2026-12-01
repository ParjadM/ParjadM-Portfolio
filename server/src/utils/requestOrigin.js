const portfolioOrigins = ['https://www.parjadm.ca', 'https://parjadm.ca']
const loopbackHosts = ['localhost', '127.0.0.1', '[::1]']

export function getRequestOrigin(req) {
  const host = req.get('host')
  if (!host || !/^(?:[a-z0-9.-]+|\[::1\])(?::[0-9]{1,5})?$/i.test(host)) return null
  try {
    const scheme = process.env.VERCEL || process.env.NODE_ENV === 'production' || req.secure ? 'https' : 'http'
    const url = new URL(`${scheme}://${host}`)
    return scheme === 'https' || loopbackHosts.includes(url.hostname) ? url.origin : null
  } catch {
    return null
  }
}

export function isFirstPartyOrigin(req) {
  const origin = getRequestOrigin(req)
  return origin !== null && req.get('origin') === origin
}

export function isAllowedApiOrigin(req) {
  const origin = req.get('origin')
  return isFirstPartyOrigin(req) || portfolioOrigins.includes(origin) ||
    (process.env.API_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).includes(origin)
}
