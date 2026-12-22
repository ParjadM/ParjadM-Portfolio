import { PUBLIC_STATIC_ROUTES } from '../src/config/publicRoutes.js'
import { isFullscreenPath } from '../src/utils/i18nRouting.js'

const paths = new Set([...PUBLIC_STATIC_ROUTES.map(route => route.path), '/resume'])

// Web Vitals and historical reports can include routes outside the current portfolio.
export function telemetryPath(value = '/') {
  if (typeof value !== 'string' || value.length > 200) return null
  const raw = value.split(/[?#]/, 1)[0].replace(/^\/fr(?=\/|$)/, '').replace(/\/$/, '') || '/'
  if (paths.has(raw)) return raw
  return /^\/blog\/[a-f0-9]{24}$/i.test(raw) ? raw.toLowerCase() : null
}

export function impressionPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.split(/[?#]/, 1)[0].includes('//')) return null
  const path = telemetryPath(value)
  return path && path !== '/resume' && !isFullscreenPath(path) ? path : null
}
