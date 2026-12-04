import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');

const TRACKER_REQUEST_PATTERN = /pagead2\.googlesyndication\.com|doubleclick\.net|googleadservices\.com|google-analytics\.com|googletagmanager\.com|youtube\.com\/embed|youtube-nocookie\.com\/embed|fonts\.googleapis\.com/i;

test.describe('Trust Centre & WCAG 2.2 AA Verification', () => {
  test('is reachable via More dropdown, mobile menu, and footer links cleanly without unauthorized tracking', async ({ page }) => {
    const trackers = [];
    page.on('request', (req) => {
      if (TRACKER_REQUEST_PATTERN.test(req.url())) trackers.push(req.url());
    });

    await page.goto('/');
    const primaryNav = page.getByRole('navigation', { name: 'Primary', exact: true });
    await expect(primaryNav.locator('a[href="/trust"]')).toHaveCount(0);

    // Reach Trust Centre via keyboard/click in the "More" dropdown
    const moreBtn = primaryNav.getByRole('button', { name: 'More pages' });
    await moreBtn.focus();
    await page.keyboard.press('Enter');
    const trustMenuItem = page.getByRole('menuitem', { name: /Trust Centre/i });
    await expect(trustMenuItem).toBeVisible();
    await expect(trustMenuItem.locator('svg')).toBeVisible();
    await trustMenuItem.click();

    await expect(page).toHaveURL(/\/trust$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Trust Centre' })).toBeVisible();
    await expect(moreBtn).toHaveAttribute('data-more-active', 'true');

    // Active route highlighting inside More dropdown
    await moreBtn.click();
    await expect(page.getByRole('menuitem', { name: /Trust Centre/i })).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');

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

    await expect(page.getByTestId('assessment-card-blacklight')).toBeHidden();
    const privacyChecks = page.locator('summary').filter({ hasText: /^Privacy checks$/ });
    await privacyChecks.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('assessment-card-blacklight')).toBeVisible();
    await page.getByTestId('assessment-card-blacklight').locator('summary').click();
    await expect(page.getByTestId('assessment-card-blacklight').locator('details')).toHaveAttribute('open', '');

    await page.getByTestId('consent-banner-close').click();
    await page.getByTestId('trust-open-preferences').click();
    await expect(page.getByTestId('consent-preferences-modal')).toBeVisible();
    await page.getByTestId('consent-modal-close').click();
    await expect(page.getByTestId('trust-open-preferences')).toBeFocused();

    // French Trust Centre navigation & localization via More dropdown
    await page.goto('/fr');
    const frNav = page.getByRole('navigation', { name: 'Principale', exact: true });
    await expect(frNav.locator('a[href="/fr/trust"]')).toHaveCount(0);
    await frNav.getByRole('button', { name: 'Plus de pages' }).click();
    const frTrustItem = page.getByRole('menuitem', { name: /Centre de confiance/i });
    await expect(frTrustItem).toBeVisible();
    await frTrustItem.click();
    await expect(page).toHaveURL(/\/fr\/trust$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Centre de confiance' })).toBeVisible();
    await expect(page.locator('footer a[href="/fr/trust"]')).toBeVisible();

    // Mobile/tablet drawer exposes Trust Centre with active-route highlight & excludes primary top bar link
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/trust');
    await expect(page.locator('.mobile-header-links a[href="/trust"]')).toHaveCount(0);
    await page.getByRole('button', { name: /open menu/i }).click();
    const drawerDialog = page.getByRole('dialog', { name: /site menu/i });
    const mobileTrustLink = drawerDialog.locator('.site-menu-more a[href="/trust"]');
    await expect(mobileTrustLink).toBeVisible();
    await expect(mobileTrustLink).toHaveAttribute('aria-current', 'page');
    await expect(mobileTrustLink.locator('svg')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('uses the same localized footer links and reachable controls at small widths', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    for (const { routes, base, label } of [
      { routes: ['/', '/blog', '/trust'], base: '', label: 'Footer navigation' },
      { routes: ['/fr', '/fr/contact', '/fr/trust'], base: '/fr', label: 'Navigation du pied de page' },
    ]) {
      for (const route of routes) {
        await page.goto(route);
        const footer = page.getByRole('contentinfo');
        await expect(footer).toHaveCount(1);
        const links = await footer.getByRole('navigation', { name: label }).getByRole('link').evaluateAll(elements => elements.map(link => link.getAttribute('href')));
        expect(links).toEqual(['/', '/about', '/projects', '/blog', '/explore', '/contact', '/trust', '/privacy', '/terms'].map(path => path === '/' && base ? base : base + path));
        await expect(footer.getByTestId('footer-cookie-settings')).toBeVisible();
        expect(await footer.evaluate(element => element.scrollWidth <= innerWidth)).toBe(true);
      }
    }
    await page.getByTestId('consent-reject-all').click();
    const settings = page.getByTestId('footer-cookie-settings');
    await settings.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('consent-preferences-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settings).toBeFocused();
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
