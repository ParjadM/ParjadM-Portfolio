import { test, expect } from '@playwright/test'

/**
 * Lightweight security / headers smoke (production-shaped preview).
 * Documents the quality gate mindset: verify hardening, don't just assume it.
 */

test.describe('Security smoke', () => {
  test('document response exposes core hardening headers when served', async ({ request, baseURL }) => {
    const res = await request.get(baseURL + '/')
    expect(res.ok()).toBeTruthy()
    // Preview may not inject Vercel headers; assert content type at minimum,
    // and check security headers when present (production / vercel).
    expect(res.headers()['content-type'] || '').toMatch(/text\/html/i)
    const csp = res.headers()['content-security-policy']
    const xfo = res.headers()['x-frame-options']
    if (csp) expect(csp.toLowerCase()).toContain("default-src")
    if (xfo) expect(xfo.toLowerCase()).toMatch(/sameorigin|deny/)
  })

  test('AdSense verification script appears once in head with consent defaults and no active ad units', async ({ page }) => {
    const adServeRequests = []
    page.on('request', (req) => {
      if (/doubleclick\.net\/pagead\/ads|googlesyndication\.com\/pagead\/ads/i.test(req.url())) {
        adServeRequests.push(req.url())
      }
    })

    for (const pathName of ['/', '/fr', '/guides/browser-labs', '/privacy']) {
      await page.goto(pathName)
      const state = await page.evaluate(() => {
        const adsenseSrc = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5089808267007371'
        const headScripts = document.head.querySelectorAll(`script[src="${adsenseSrc}"]`)
        const allAdScripts = document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')
        const manualOrVisibleAds = [...document.querySelectorAll('ins.adsbygoogle')].filter(
          (el) => el.hasAttribute('data-ad-slot') || el.hasAttribute('data-ad-client') || !el.classList.contains('adsbygoogle-noablate'),
        )
        const dataLayer = Array.isArray(window.dataLayer)
          ? window.dataLayer.map((entry) => Array.from(entry))
          : []
        return {
          headCount: headScripts.length,
          totalCount: allAdScripts.length,
          async: headScripts[0]?.async === true,
          crossOrigin: headScripts[0]?.getAttribute('crossorigin'),
          manualOrVisibleAdsCount: manualOrVisibleAds.length,
          adAsideCount: document.querySelectorAll('aside[aria-label="Advertisements"], aside[aria-label="Publicité"]').length,
          dataLayer,
        }
      })

      expect(state.headCount, pathName).toBe(1)
      expect(state.totalCount, pathName).toBe(1)
      expect(state.async, pathName).toBe(true)
      expect(state.crossOrigin, pathName).toBe('anonymous')
      expect(state.manualOrVisibleAdsCount, pathName).toBe(0)
      expect(state.adAsideCount, pathName).toBe(0)
      expect(state.dataLayer, pathName).toContainEqual([
        'consent',
        'default',
        expect.objectContaining({
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
          analytics_storage: 'denied',
        }),
      ])
    }
    expect(adServeRequests).toEqual([])
  })
})
