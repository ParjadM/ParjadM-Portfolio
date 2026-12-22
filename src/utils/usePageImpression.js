import { useEffect, useRef, useSyncExternalStore } from 'react'
import { impressionPath } from '../../shared/telemetryPath.js'
import { getOrCreateVisitorId } from './algorithmMemorizer/visitorId.js'
import { getConsentState, getServerConsentState, subscribeConsent } from './consentManager.js'
import { applyRecordedVisit } from './useImpressionCount.js'

const MIN_VISIBLE_MS = 1_000

export function usePageImpression(pathname) {
  const path = impressionPath(pathname)
  const { categories } = useSyncExternalStore(subscribeConsent, getConsentState, getServerConsentState)
  const recorded = useRef(false)

  // Only leaving the canonical page starts another view, not toggling consent or locale.
  useEffect(() => { recorded.current = false }, [path])

  useEffect(() => {
    if (!path || !categories.analytics || recorded.current) return
    let timer
    const isVisible = () => document.visibilityState === 'visible' && !document.prerendering
    const record = async () => {
      if (!isVisible() || recorded.current) return
      // Recheck consent before creating an identifier, even if the timer was already queued.
      const visitorId = getOrCreateVisitorId()
      if (!visitorId) return
      recorded.current = true
      try {
        const response = await fetch('/api/metrics/visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorId, path }),
          keepalive: true,
        })
        if (response.ok) applyRecordedVisit(await response.json())
      } catch {
        // The server may already have counted this view. Let the public read refresh the total.
      }
    }
    const schedule = () => {
      clearTimeout(timer)
      if (isVisible() && !recorded.current) timer = setTimeout(record, MIN_VISIBLE_MS)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    document.addEventListener('prerenderingchange', schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
      document.removeEventListener('prerenderingchange', schedule)
    }
  }, [path, categories.analytics])
}
