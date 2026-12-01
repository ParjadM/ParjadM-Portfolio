// Tiny in-process TTL cache for hot read endpoints.
// Keep a bounded LRU per warm process and prune expired entries on insert.
const MAX_ENTRIES = 128
const store = new Map()

export function cacheGet(key) {
  const entry = store.get(key)
  if (!entry) return undefined
  store.delete(key)
  if (Date.now() >= entry.expiresAt) return undefined
  store.set(key, entry)
  return entry.value
}

export function cacheSet(key, value, ttlMs) {
  const now = Date.now()
  for (const [entryKey, entry] of store) {
    if (entry.expiresAt <= now) store.delete(entryKey)
  }
  store.delete(key)
  store.set(key, { value, expiresAt: now + ttlMs })
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value)
}

/** Delete all entries whose key starts with the given prefix. */
export function cacheInvalidate(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}
