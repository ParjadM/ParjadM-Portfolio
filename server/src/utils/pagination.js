/**
 * Shared pagination helpers for public list endpoints.
 */

export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 12
export const MAX_LIMIT = 50
const MAX_PAGE = 1_000

/**
 * Parse page/limit from query. When neither page nor limit is present and
 * `legacyUnpaginated` is true, returns { paginate: false } so callers can
 * keep the old full-list response during migration.
 */
export function parsePaginationQuery(query = {}, { legacyUnpaginated = true } = {}) {
  const hasPage = query.page !== undefined && query.page !== ''
  const hasLimit = query.limit !== undefined && query.limit !== ''

  if (legacyUnpaginated && !hasPage && !hasLimit) {
    return { paginate: false }
  }

  const page = parsePositiveInteger(query.page, DEFAULT_PAGE, MAX_PAGE)
  const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT)

  return {
    paginate: true,
    page,
    limit,
    skip: (page - 1) * limit,
  }
}

function parsePositiveInteger(value, fallback, max) {
  if (!(typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)))) return fallback
  const number = Number(value)
  return number < 1 || !Number.isInteger(number) ? fallback : Math.min(max, number)
}

export function buildPaginationMeta({ page, limit, totalItems }) {
  const total = Math.max(0, Number(totalItems) || 0)
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1)
  const safePage = Math.min(Math.max(1, page), totalPages)
  return {
    page: safePage,
    limit,
    totalItems: total,
    totalPages,
    hasPreviousPage: safePage > 1,
    hasNextPage: safePage < totalPages,
  }
}

/** Stable cache-key fragment from normalized query params. */
export function cacheKeyFromQuery(prefix, params = {}) {
  const parts = Object.keys(params)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k] ?? '')}`)
    .join('&')
  return parts ? `${prefix}:${parts}` : prefix
}
