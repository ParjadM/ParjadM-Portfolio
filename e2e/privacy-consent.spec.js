import { test, expect } from '@playwright/test';

const NON_ESSENTIAL_PREFIXES = [
  'visitorId',
  'i18nextLng',
  'verifiedVisitors',
  'portfolio_theme',
  'portfolio_cursor_theme_id',
  'os_',
  'parjadm_os_',
  'parjadm_intro_seen',
  'google_auto_fc_cmp_setting',
  'google_ama_config',
  'google_adsense_settings',
  'google_experiment_mod',
];

const THIRD_PARTY_TRACKER_PATTERN = /pagead2\.googlesyndication\.com|doubleclick\.net|googleadservices\.com|googletagservices\.com|google-analytics\.com|googletagmanager\.com|fundingchoicesmessages\.google\.com|youtube\.com\/embed|youtube-nocookie\.com\/embed|img\.youtube\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|giscus\.app/i;

test.describe('Privacy & Consent Enforcement', () => {
  test('blocks non-essential storage, cookies, analytics beacons, and third-party trackers before consent', async ({ page }) => {
    const telemetryRequests = [];
    const thirdPartyRequests = [];

    page.on('request', (req) => {
      const url = req.url();
      if (/\/api\/metrics\/(visit|vitals)/.test(url)) {
        telemetryRequests.push(url);
      }
      if (THIRD_PARTY_TRACKER_PATTERN.test(url)) {
        thirdPartyRequests.push(url);
      }
    });

    for (const route of ['/', '/fr', '/privacy', '/stats', '/guides/browser-labs', '/os']) {
      await page.goto(route);
      await page.waitForTimeout(300);

      const snapshot = await page.evaluate(() => ({
        localStorageKeys: Object.keys(window.localStorage),
        sessionStorageKeys: Object.keys(window.sessionStorage),
        documentCookie: document.cookie,
      }));

      expect(snapshot.localStorageKeys, `localStorage on ${route}`).toEqual([]);
      expect(snapshot.sessionStorageKeys, `sessionStorage on ${route}`).toEqual([]);
      expect(snapshot.documentCookie, `cookies on ${route}`).toBe('');
      await expect(page.getByTestId('consent-banner')).toBeVisible();
    }

    expect(telemetryRequests).toEqual([]);
    expect(thirdPartyRequests).toEqual([]);
  });

  test('supports Reject All, Accept All, Custom Preferences, and Consent Withdrawal with persistent state', async ({ page, context }) => {
    const telemetryRequests = [];
    await page.route('**/api/metrics/visit', async (route) => {
      telemetryRequests.push({ method: route.request().method(), url: route.request().url() });
      await route.fulfill({ status: 204, body: '' });
    });
    await page.route('**/api/algorithms/session', async (route) => {
      await route.fulfill({ status: 204, body: '' });
    });

    // 1. Reject All keeps non-essential trackers disabled across reload
    await page.goto('/');
    await page.getByTestId('consent-reject-all').click();
    await expect(page.getByTestId('consent-banner')).toBeHidden();

    let storage = await page.evaluate(() => Object.keys(window.localStorage));
    expect(storage).toEqual(['parjadm_consent']);
    expect(telemetryRequests).toEqual([]);

    await page.reload();
    await expect(page.getByTestId('consent-banner')).toBeHidden();
    expect(telemetryRequests).toEqual([]);

    // 2. Reopen via footer control -> Custom Preferences (Preferences ON, Analytics/Marketing OFF)
    await page.getByTestId('footer-cookie-settings').click();
    await expect(page.getByTestId('consent-preferences-modal')).toBeVisible();
    await page.getByTestId('consent-inventory-toggle').click();
    await expect(page.getByTestId('consent-inventory-list')).toBeVisible();

    await page.getByTestId('consent-toggle-preferences').click();
    await page.getByTestId('consent-save-preferences').click();
    await expect(page.getByTestId('consent-preferences-modal')).toBeHidden();

    storage = await page.evaluate(() => ({
      keys: Object.keys(window.localStorage),
      consent: JSON.parse(window.localStorage.getItem('parjadm_consent')),
    }));
    expect(storage.consent.categories).toEqual({
      necessary: true,
      preferences: true,
      analytics: false,
      marketing: false,
    });
    expect(storage.keys.includes('visitorId')).toBe(false);
    expect(telemetryRequests).toEqual([]);

    // 3. Open Preferences -> Accept All -> triggers single deduplicated /api/metrics/visit and creates visitorId
    await page.getByTestId('footer-cookie-settings').click();
    await page.getByTestId('consent-modal-accept-all').click();
    await expect.poll(() => telemetryRequests.length).toBe(1);

    const afterAccept = await page.evaluate(() => ({
      visitorId: window.localStorage.getItem('visitorId'),
      consent: JSON.parse(window.localStorage.getItem('parjadm_consent')),
      dataLayer: window.dataLayer.map((e) => Array.from(e)),
    }));
    expect(afterAccept.visitorId).toBeTruthy();
    expect(afterAccept.consent.categories).toEqual({
      necessary: true,
      preferences: true,
      analytics: true,
      marketing: true,
    });
    expect(afterAccept.dataLayer).toContainEqual([
      'consent',
      'update',
      expect.objectContaining({
        ad_storage: 'granted',
        analytics_storage: 'granted',
        functionality_storage: 'granted',
        personalization_storage: 'granted',
      }),
    ]);

    // 4. Withdraw Consent via /privacy -> purges visitorId & optional keys & clears session
    await page.goto('/privacy');
    await page.getByTestId('privacy-withdraw-consent').click();

    const afterWithdraw = await page.evaluate((prefixes) => {
      const keys = Object.keys(window.localStorage);
      const consent = JSON.parse(window.localStorage.getItem('parjadm_consent'));
      return {
        keys,
        nonEssentialLeftovers: keys.filter((k) => prefixes.some((p) => k.startsWith(p))),
        consent,
        cookies: document.cookie,
        contextCookies: '',
      };
    }, NON_ESSENTIAL_PREFIXES);

    expect(afterWithdraw.nonEssentialLeftovers).toEqual([]);
    expect(afterWithdraw.consent.method).toBe('withdrawn');
    expect(afterWithdraw.consent.categories).toEqual({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });
    expect(await context.cookies()).toEqual([]);
  });

  test('emits zero Alphabet ad/tracking requests before and after Reject All while keeping AdSense meta verification and policy disclosures intact', async ({ page }) => {
    const alphabetRequests = [];
    page.on('request', (req) => {
      if (THIRD_PARTY_TRACKER_PATTERN.test(req.url())) {
        alphabetRequests.push(req.url());
      }
    });

    await page.goto('/');
    await page.getByTestId('consent-reject-all').click();

    for (const route of ['/', '/guides/browser-labs', '/os', '/privacy', '/fr/privacy']) {
      await page.goto(route);
      await page.waitForTimeout(300);

      const state = await page.evaluate(() => ({
        meta: document.head.querySelector('meta[name="google-adsense-account"]')?.getAttribute('content'),
        adScripts: document.querySelectorAll('script[src*="adsbygoogle"]').length,
        pauseAdRequests: window.adsbygoogle?.pauseAdRequests,
        bodyText: document.body.innerText,
      }));

      expect(state.meta, route).toBe('ca-pub-5089808267007371');
      expect(state.adScripts, route).toBe(0);
      expect(state.pauseAdRequests, route).toBe(1);

      if (route === '/privacy') {
        expect(state.bodyText).toContain('Google AdSense');
        expect(state.bodyText).toContain('Google Gemini');
        expect(state.bodyText).toContain('storage.googleapis.com');
        expect(state.bodyText).toContain('Cloudinary');
        expect(state.bodyText).toContain('res.cloudinary.com');
        expect(state.bodyText).toContain('international');
      }
      if (route === '/fr/privacy') {
        expect(state.bodyText).toContain('Google AdSense');
        expect(state.bodyText).toContain('Google Gemini');
        expect(state.bodyText).toContain('storage.googleapis.com');
        expect(state.bodyText).toContain('Cloudinary');
        expect(state.bodyText).toContain('res.cloudinary.com');
        expect(state.bodyText).toContain('transferts internationaux');
      }
    }

    expect(alphabetRequests).toEqual([]);
  });

  test('purges seeded google_auto_fc_cmp_setting before consent and marks CDN media images no-referrer', async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.localStorage.getItem('parjadm_consent')) {
        window.localStorage.setItem('google_auto_fc_cmp_setting', '1');
      }
    });

    await page.goto('/projects');
    await page.waitForTimeout(250);

    const result = await page.evaluate(() => ({
      legacyKey: window.localStorage.getItem('google_auto_fc_cmp_setting'),
      externalImagesMissingNoReferrer: [...document.querySelectorAll('img')]
        .filter((img) => /^https?:\/\//i.test(img.getAttribute('src') || ''))
        .filter((img) => img.getAttribute('referrerpolicy') !== 'no-referrer')
        .map((img) => img.getAttribute('src')),
    }));

    expect(result.legacyKey).toBeNull();
    expect(result.externalImagesMissingNoReferrer).toEqual([]);
  });
});
