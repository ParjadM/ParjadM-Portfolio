import { useEffect, useState } from 'react'
import { hasConsent } from './consentManager.js'

const CACHE_KEY = 'verifiedVisitors'
const VISIT_RECORDED = 'visitor-count:recorded'
let memoryVerifiedVisitors = null

export function applyRecordedVisit(data) {
  const visitors = data?.uniqueVisitors
  if (data?.ok === true && Number.isSafeInteger(visitors) && visitors >= 0) {
    window.dispatchEvent(new CustomEvent(VISIT_RECORDED, { detail: visitors }))
  }
}

export function __resetVisitorCountMemory() {
  memoryVerifiedVisitors = null
}

function readCachedCount() {
  if (memoryVerifiedVisitors !== null) return memoryVerifiedVisitors
  if (!hasConsent('preferences')) return null
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached === null) return null
    const value = Number(cached)
    return Number.isSafeInteger(value) && value >= 0 ? value : null
  } catch { return null }
}

export function useVisitorCount() {
  const [count, setCount] = useState(readCachedCount)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    let pending = false
    let visitVersion = 0
    const updateCount = visitors => {
      memoryVerifiedVisitors = visitors
      setCount(visitors)
      if (hasConsent('preferences')) {
        try { localStorage.setItem(CACHE_KEY, String(visitors)) } catch { /* Storage may be disabled. */ }
      }
    }
    const onVisitRecorded = ({ detail: visitors }) => {
      if (memoryVerifiedVisitors !== null && visitors < memoryVerifiedVisitors) return
      visitVersion++
      updateCount(visitors)
    }
    const refresh = async () => {
      if (pending || controller.signal.aborted) return
      pending = true
      clearTimeout(timer)
      let delay = 60_000
      const requestedVersion = visitVersion
      try {
        // Versioned URL avoids previously cached successful-looking fallback zeros.
        const res = await fetch('/api/metrics?v=2', { cache: 'no-store', signal: controller.signal })
        if (!res.ok) throw new Error('Metrics unavailable')
        const data = await res.json()
        if (data.available !== true || !Number.isSafeInteger(data.uniqueVisitors) || data.uniqueVisitors < 0) {
          throw new Error('Unverified metrics')
        }
        if (controller.signal.aborted || requestedVersion !== visitVersion) return
        updateCount(data.uniqueVisitors)
      } catch {
        // Keep verified data; never turn an outage into a zero.
        delay = 10_000
      } finally {
        pending = false
        if (!controller.signal.aborted) timer = setTimeout(refresh, delay)
      }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    refresh()
    window.addEventListener(VISIT_RECORDED, onVisitRecorded)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      controller.abort()
      clearTimeout(timer)
      window.removeEventListener(VISIT_RECORDED, onVisitRecorded)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return count
}
