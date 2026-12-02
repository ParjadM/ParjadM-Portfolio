import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VERCEL = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'))
const ENFORCED_CSP = VERCEL.headers
  .find((rule) => rule.source === '/(.*)')
  ?.headers.find((h) => h.key === 'Content-Security-Policy')?.value || ''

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

  test('AdSense meta verification tag and Consent Mode defaults load with zero pre-consent ad scripts', async ({ page }) => {
    const adRequests = []
    page.on('request', (req) => {
      if (/doubleclick\.net|googlesyndication\.com|googleadservices\.com|google-analytics\.com/i.test(req.url())) {
        adRequests.push(req.url())
      }
    })

    for (const pathName of ['/', '/fr', '/guides/browser-labs', '/privacy']) {
      await page.goto(pathName)
      const state = await page.evaluate(() => {
        const metaTag = document.head.querySelector('meta[name="google-adsense-account"]')
        const allAdScripts = document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')
        const manualOrVisibleAds = [...document.querySelectorAll('ins.adsbygoogle')].filter(
          (el) => el.hasAttribute('data-ad-slot') || el.hasAttribute('data-ad-client') || !el.classList.contains('adsbygoogle-noablate'),
        )
        const dataLayer = Array.isArray(window.dataLayer)
          ? window.dataLayer.map((entry) => Array.from(entry))
          : []
        return {
          metaContent: metaTag?.getAttribute('content') || '',
          totalCount: allAdScripts.length,
          manualOrVisibleAdsCount: manualOrVisibleAds.length,
          adAsideCount: document.querySelectorAll('aside[aria-label="Advertisements"], aside[aria-label="Publicité"]').length,
          dataLayer,
        }
      })

      expect(state.metaContent, pathName).toBe('ca-pub-5089808267007371')
      expect(state.totalCount, pathName).toBe(0)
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
          functionality_storage: 'denied',
          personalization_storage: 'denied',
          security_storage: 'granted',
        }),
      ])
    }
    expect(adRequests).toEqual([])
  })

  test('renders key routes under enforced vercel.json CSP with zero violations and zero inline style elements', async ({ page, baseURL }) => {
    expect(ENFORCED_CSP).toContain("style-src-elem 'self' https://giscus.app")
    // Local preview runs over HTTP; strip upgrade-insecure-requests only for loopback HTTP checks.
    const testCsp = baseURL?.startsWith('http://')
      ? ENFORCED_CSP.replace(/;\s*upgrade-insecure-requests\s*/i, '')
      : ENFORCED_CSP

    const violations = []
    await page.addInitScript(() => {
      window.__cspViolations = []
      window.addEventListener('securitypolicyviolation', (event) => {
        window.__cspViolations.push({
          directive: event.violatedDirective,
          blockedURI: event.blockedURI,
        })
      })
    })

    await page.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') {
        await route.continue()
        return
      }
      const response = await route.fetch()
      const headers = { ...response.headers(), 'content-security-policy': testCsp }
      await route.fulfill({ response, headers })
    })

    for (const route of ['/', '/fr', '/projects', '/blog', '/privacy', '/terms', '/fr/terms', '/trust', '/fr/trust', '/os', '/cli', '/camera-fx', '/qa-lab', '/algorithm-memorizer', '/tech-news', '/stats', '/guides/browser-labs']) {
      await page.goto(route)
      await page.waitForTimeout(250)

      const check = await page.evaluate(() => ({
        inlineStyleCount: document.querySelectorAll('style').length,
        violations: window.__cspViolations || [],
      }))

      expect(check.inlineStyleCount, `inline <style> count on ${route}`).toBe(0)
      if (check.violations.length > 0) {
        violations.push({ route, violations: check.violations })
      }
    }

    expect(violations).toEqual([])
  })
})
