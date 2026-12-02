import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');

const TRACKER_REQUEST_PATTERN = /pagead2\.googlesyndication\.com|doubleclick\.net|googleadservices\.com|google-analytics\.com|googletagmanager\.com|youtube\.com\/embed|youtube-nocookie\.com\/embed|fonts\.googleapis\.com/i;

test.describe('Trust Centre & WCAG 2.2 AA Verification', () => {
  test('is reachable via header navigation and footer links cleanly without unauthorized tracking', async ({ page }) => {
    const trackers = [];
    page.on('request', (req) => {
      if (TRACKER_REQUEST_PATTERN.test(req.url())) trackers.push(req.url());
    });

    await page.goto('/');
    const navTrust = page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link', { name: 'Trust Centre', exact: true });
    await expect(navTrust).toBeVisible();
    await navTrust.click();

    await expect(page).toHaveURL(/\/trust$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Trust Centre' })).toBeVisible();

    const preConsent = await page.evaluate(() => ({
      localStorageKeys: Object.keys(window.localStorage),
      sessionStorageKeys: Object.keys(window.sessionStorage),
      cookies: document.cookie,
      hasFooterTrustLink: Boolean(document.querySelector('footer a[href="/trust"]')),
      hasFooterPrivacyLink: Boolean(document.querySelector('footer a[href="/privacy"]')),
      hasFooterTermsLink: Boolean(document.querySelector('footer a[href="/terms"]')),
    }));

    expect(preConsent).toEqual({
      localStorageKeys: [],
      sessionStorageKeys: [],
      cookies: '',
      hasFooterTrustLink: true,
      hasFooterPrivacyLink: true,
      hasFooterTermsLink: true,
    });
    expect(trackers).toEqual([]);

    // Expand technical details inside an AssessmentCard & open privacy modal from Trust Centre
    await page.getByTestId('assessment-card-blacklight').locator('summary').click();
    await expect(page.getByTestId('assessment-card-blacklight').locator('details')).toHaveAttribute('open', '');

    await page.getByTestId('consent-banner-close').click();
    await page.getByTestId('trust-open-preferences').click();
    await expect(page.getByTestId('consent-preferences-modal')).toBeVisible();
    await page.getByTestId('consent-modal-close').click();

    // French Trust Centre navigation & localization
    await page.goto('/fr/trust');
    await expect(page.getByRole('heading', { level: 1, name: 'Centre de confiance' })).toBeVisible();
    await expect(page.locator('footer a[href="/fr/trust"]')).toBeVisible();
  });

  test('passes WCAG 2.2 AA axe-core checks across Trust Centre and core pages in dark and light themes and responsive viewports', async ({ browser }) => {
    const routesToAudit = ['/', '/trust', '/fr/trust', '/privacy', '/terms'];
    for (const [label, viewport] of [['desktop', { width: 1280, height: 800 }], ['tablet', { width: 796, height: 734 }], ['mobile', { width: 390, height: 844 }]]) {
      const ctx = await browser.newContext({ viewport, bypassCSP: true });
      const page = await ctx.newPage();
      try {
        for (const theme of ['emerald-dark', 'emerald-light']) {
          for (const route of routesToAudit) {
            if (label !== 'desktop' && route !== '/trust') continue;
            await page.goto(route, { waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(250);

            if (theme === 'emerald-light') {
              const paletteBtn = page.locator('button[aria-label="Theme palette"]:visible, button[aria-label="Palette de thèmes"]:visible').first();
              await paletteBtn.click();
              await page.getByRole('menuitemradio', { name: /High Contrast Light/i }).click();
              await page.waitForTimeout(150);
            }

            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
            expect(overflow, `horizontal overflow on ${label} ${theme} ${route}`).toBe(false);

            await page.addScriptTag({ path: axePath });
            const axe = await page.evaluate(async () => {
              const r = await window.axe.run(document, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
              });
              return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.length, targets: v.nodes.map((n) => n.target) }));
            });
            expect(axe, `axe violations on ${label} ${theme} ${route}`).toEqual([]);
          }
        }
      } finally {
        await ctx.close();
      }
    }
  });
});
