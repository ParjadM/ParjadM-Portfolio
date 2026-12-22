import { StrictMode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { __resetConsentForTests, savePreferences } from './consentManager.js'
import { usePageImpression } from './usePageImpression.js'

const advance = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const consent = analytics => act(() => savePreferences({ analytics }))
const mount = path => renderHook(usePageImpression, { initialProps: path, wrapper: StrictMode })
const recordedPaths = () => fetch.mock.calls
  .filter(([url]) => url === '/api/metrics/visit')
  .map(([, options]) => JSON.parse(options.body).path)

function visibility(state) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }))
  localStorage.clear()
  __resetConsentForTests()
  visibility('visible')
})

afterEach(() => {
  cleanup()
  __resetConsentForTests()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('waits for a continuous second in the foreground and counts a page only once', async () => {
  consent(true)
  visibility('hidden')
  const hook = mount('/fr/projects/')
  await advance(3000)
  visibility('visible')
  await advance(800)
  visibility('hidden')
  await advance(800)
  visibility('visible')
  await advance(999)
  expect(recordedPaths()).toEqual([])
  expect(localStorage.getItem('visitorId')).toBeNull()
  await advance(1)
  expect(recordedPaths()).toEqual(['/projects'])
  visibility('hidden')
  visibility('visible')
  hook.rerender('/projects?source=nav#demo')
  await advance(3000)
  expect(recordedPaths()).toEqual(['/projects'])
})

it('cancels on withdrawal, and reconsenting after a recorded view does not count it again', async () => {
  mount('/')
  await advance(2000)
  consent(true)
  await advance(800)
  consent(false)
  await advance(3000)
  expect(recordedPaths()).toEqual([])
  expect(localStorage.getItem('visitorId')).toBeNull()
  consent(true)
  await advance(1000)
  consent(false)
  consent(true)
  await advance(2000)
  expect(recordedPaths()).toEqual(['/'])
})

it('skips redirects and private pages, distinguishes articles and counts a genuine return', async () => {
  consent(true)
  const first = '/blog/0123456789abcdef01234567'
  const second = '/blog/0123456789abcdef01234568'
  const hook = mount('/about')
  await advance(300)
  for (const path of ['/fr/admin', '/missing', '/os', first, second, '/contact', first]) {
    hook.rerender(path)
    await advance(1200)
  }
  hook.rerender('/projects')
  hook.unmount()
  await advance(1000)
  expect(recordedPaths()).toEqual([first, second, '/contact', first])
})
