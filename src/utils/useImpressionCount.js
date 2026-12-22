import { useEffect, useState } from 'react'
import { hasConsent } from './consentManager.js'

const CACHE_KEY = 'verifiedImpressions'
const VISIT_RECORDED = 'impression-count:recorded'
let verifiedTotal = null

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0
}

export function applyRecordedVisit(data) {
  if (data?.ok === true && !data.duplicate && isCount(data.pageviews)) {
    window.dispatchEvent(new CustomEvent(VISIT_RECORDED, { detail: data.pageviews }))
  }
}

export function __resetImpressionCountMemory() {
  verifiedTotal = null
}

function readCachedCount() {
  if (verifiedTotal !== null) return verifiedTotal
  if (!hasConsent('preferences')) return null
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (!cached || !/^\d+$/.test(cached)) return null
    const value = Number(cached)
    return isCount(value) ? value : null
  } catch { return null }
}

export function useImpressionCount() {
  const [count, setCount] = useState(readCachedCount)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    let pending = false
    const updateCount = total => {
      // A slow poll or a delayed POST response may predate the last confirmed pageview.
      if (verifiedTotal !== null && total < verifiedTotal) return
      verifiedTotal = total
      setCount(total)
      if (hasConsent('preferences')) {
        try { localStorage.setItem(CACHE_KEY, String(total)) } catch { /* Storage may be disabled. */ }
      }
    }
    const onVisitRecorded = ({ detail }) => updateCount(detail)
    const refresh = async () => {
      if (pending || controller.signal.aborted) return
      pending = true
      clearTimeout(timer)
      let delay = 60_000
      try {
        const res = await fetch('/api/metrics?v=3', { cache: 'no-store', signal: controller.signal })
        if (!res.ok) throw new Error('Metrics unavailable')
        const data = await res.json()
        if (data.available !== true || !isCount(data.pageviews)) {
          throw new Error('Unverified metrics')
        }
        if (!controller.signal.aborted) updateCount(data.pageviews)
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
