import { act, renderHook, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { __resetImpressionCountMemory, applyRecordedVisit, useImpressionCount } from './useImpressionCount.js'
import { useFetchWithCache, __resetApiClient } from './useFetchWithCache.js'
import { __resetConsentForTests, savePreferences } from './consentManager.js'
const response = data => ({ ok: true, json: async () => data })
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); __resetApiClient(); __resetConsentForTests(); __resetImpressionCountMemory() })
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); __resetConsentForTests(); __resetImpressionCountMemory() })

it('ignores the old cached fallback zero, recovers in memory without storage pre-consent, and persists when preferences consent is granted', async () => {
  localStorage.setItem('cachedVisitors', '0')
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValue(response({ available: true, uniqueVisitors: 2034, pageviews: 10234 }))
  vi.stubGlobal('fetch', fetch)
  const hook = renderHook(() => useImpressionCount())
  await act(async () => {})
  expect(hook.result.current).toBe(null)
  await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
  expect(hook.result.current).toBe(10234)
  expect(localStorage.getItem('verifiedImpressions')).toBeNull()

  savePreferences({ preferences: true })
  __resetImpressionCountMemory()
  const consentedHook = renderHook(() => useImpressionCount())
  await act(async () => {})
  expect(consentedHook.result.current).toBe(10234)
  expect(localStorage.getItem('verifiedImpressions')).toBe('10234')
})

it('never presents old visitor totals as impressions, even with preferences consent', async () => {
  savePreferences({ preferences: true })
  localStorage.setItem('verifiedVisitors', '2034')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ available: true, uniqueVisitors: 2035 })))
  const hook = renderHook(() => useImpressionCount())
  await act(async () => { applyRecordedVisit({ ok: true, uniqueVisitors: 2036 }) })
  expect(hook.result.current).toBeNull()
  expect(localStorage.getItem('verifiedImpressions')).toBeNull()
})

it('retains verified count when a server returns an unverified zero and preferences consent is granted', async () => {
  savePreferences({ preferences: true })
  localStorage.setItem('verifiedImpressions', '10234')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ pageviews: 0 })))
  const hook = renderHook(() => useImpressionCount())
  await act(async () => {})
  expect(hook.result.current).toBe(10234)
})

it('accepts a genuinely verified zero and cancels polling on unmount', async () => {
  const fetch = vi.fn().mockResolvedValue(response({ available: true, pageviews: 0 }))
  vi.stubGlobal('fetch', fetch)
  const hook = renderHook(() => useImpressionCount())
  await act(async () => {})
  expect(hook.result.current).toBe(0)
  hook.unmount()
  await act(async () => { await vi.advanceTimersByTimeAsync(60000) })
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps the confirmed impression total when an earlier poll or visit response finishes late', async () => {
  let finishPoll
  const fetch = vi.fn().mockImplementation(() => new Promise(resolve => { finishPoll = resolve }))
  vi.stubGlobal('fetch', fetch)
  const hook = renderHook(() => useImpressionCount())
  act(() => applyRecordedVisit({ ok: true, uniqueVisitors: 2034, pageviews: 10235 }))
  expect(hook.result.current).toBe(10235)
  await act(async () => {
    finishPoll(response({ available: true, uniqueVisitors: 2034, pageviews: 10234 }))
    applyRecordedVisit({ ok: true, uniqueVisitors: 2034, pageviews: 10234 })
    applyRecordedVisit({ ok: true, duplicate: true, pageviews: 10236 })
  })
  expect(hook.result.current).toBe(10235)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(localStorage.getItem('verifiedImpressions')).toBeNull()
})

it('retries content after an outage instead of leaving the page empty', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValue(response({ projects: [{ id: 'restored' }] })))
  const hook = renderHook(() => useFetchWithCache('/api/projects'))
  await act(async () => {})
  expect(hook.result.current.error).toBeTruthy()
  await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
  expect(hook.result.current.data.projects[0].id).toBe('restored')
  expect(hook.result.current.error).toBe(null)
})

it('does not repeatedly retry a genuine 404', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })
  vi.stubGlobal('fetch', fetch)
  const hook = renderHook(() => useFetchWithCache('/api/blog/missing'))
  await act(async () => {})
  expect(hook.result.current.errorStatus).toBe(404)
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(fetch).toHaveBeenCalledTimes(1)
})
