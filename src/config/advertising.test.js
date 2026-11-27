import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adsTxt } from '../../scripts/ads-txt.mjs';
import { EditorialAd } from '../components/EditorialAd.jsx';
import { getEditorialUnit, isEditorialPlacement } from './advertising.js';
import { getAdvertisingConsent, installAdvertisingConsentProvider, openAdvertisingChoices, subscribeToAdvertisingConsent } from '../utils/advertisingConsent.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ADSENSE_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5089808267007371';

describe('editorial inventory', () => {
  it('requires the explicit enable flag and valid account configuration', () => {
    expect(getEditorialUnit('/guides/browser-labs', undefined, {})).toBeNull();
    expect(getEditorialUnit('/guides/browser-labs', undefined, { VITE_ADSENSE_ENABLED: 'true' })).toBeNull();
  });

  it('allows the guide in both languages and individually reviewed, loaded articles', () => {
    expect(isEditorialPlacement('/fr/guides/browser-labs')).toBe(true);
    expect(isEditorialPlacement('/guides/browser-labs')).toBe(true);
    expect(isEditorialPlacement('/blog/reviewed', 'reviewed', 'second, reviewed')).toBe(true);
    expect(isEditorialPlacement('/blog/reviewed', undefined, 'reviewed')).toBe(false);
    expect(isEditorialPlacement('/blog/unreviewed', 'unreviewed', 'reviewed')).toBe(false);
    expect(isEditorialPlacement('/fr/blog/reviewed', 'reviewed', 'reviewed')).toBe(false);
  });

  it('excludes portfolio, applications, directories, privacy and error screens', () => {
    for (const path of ['/', '/about', '/resume', '/contact', '/projects', '/projects/cameraFx', '/algorithm-memorizer', '/blog', '/tech-news', '/privacy', '/missing']) {
      expect(isEditorialPlacement(path)).toBe(false);
      expect(isEditorialPlacement('/fr' + path)).toBe(false);
    }
  });

  it('emits no seller declaration without an ID and rejects malformed IDs', () => {
    const plugin = adsTxt();
    const emitFile = vi.fn();
    plugin.configResolved({ env: {} });
    plugin.generateBundle.call({ emitFile });
    expect(emitFile).not.toHaveBeenCalled();
    plugin.configResolved({ env: { VITE_ADSENSE_PUBLISHER_ID: 'pending' } });
    expect(() => plugin.generateBundle.call({ emitFile })).toThrow(/publisher_id/i);
    expect(emitFile).not.toHaveBeenCalled();
  });
});

describe('advertising consent', () => {
  afterEach(() => installAdvertisingConsentProvider(null));
  it('blocks absent, incomplete and failing providers', () => {
    expect(getAdvertisingConsent()).toBe('unavailable');
    installAdvertisingConsentProvider({ canRequestAds: () => true });
    expect(getAdvertisingConsent()).toBe('unavailable');
    installAdvertisingConsentProvider({ canRequestAds: () => { throw new Error('CMP is offline'); }, subscribe: () => () => {}, openChoices: vi.fn() });
    expect(getAdvertisingConsent()).toBe('blocked');
  });

  it('propagates changes, including withdrawal, and reopens provider choices', () => {
    let granted = false;
    let onDecision;
    const unsubscribe = vi.fn();
    const openChoices = vi.fn();
    const listener = vi.fn();
    const stop = subscribeToAdvertisingConsent(listener);
    installAdvertisingConsentProvider({
      canRequestAds: () => granted, openChoices,
      subscribe: (callback) => { onDecision = callback; return unsubscribe; },
    });
    expect(getAdvertisingConsent()).toBe('blocked');
    granted = true;
    onDecision();
    expect(getAdvertisingConsent()).toBe('granted');
    granted = false;
    onDecision();
    expect(getAdvertisingConsent()).toBe('blocked');
    openAdvertisingChoices();
    expect(openChoices).toHaveBeenCalledOnce();
    installAdvertisingConsentProvider(null);
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledTimes(4);
    stop();
  });

  it('syncs Google Consent Mode and pauseAdRequests with CMP state changes', () => {
    const gtag = vi.fn();
    vi.stubGlobal('gtag', gtag);
    window.adsbygoogle = [];
    window.adsbygoogle.pauseAdRequests = 1;
    let granted = false;
    let onDecision;
    installAdvertisingConsentProvider({
      canRequestAds: () => granted,
      subscribe: (callback) => { onDecision = callback; return () => {}; },
      openChoices: vi.fn(),
    });
    expect(gtag).toHaveBeenCalledWith('consent', 'update', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);

    granted = true;
    onDecision();
    expect(gtag).toHaveBeenCalledWith('consent', 'update', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
    });
    expect(window.adsbygoogle.pauseAdRequests).toBe(0);

    granted = false;
    onDecision();
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);

    installAdvertisingConsentProvider(null);
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);
    vi.unstubAllGlobals();
    delete window.adsbygoogle;
  });
});

describe('global AdSense verification and consent integration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    installAdvertisingConsentProvider(null);
    document.head.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]').forEach((el) => el.remove());
    delete window.adsbygoogle;
  });

  it('places the AdSense verification script once in index.html head with consent defaults and matching Vercel CSP', () => {
    const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] || '';
    const outsidePageHead = head.replace(/<!--page-head-->[\s\S]*?<!--end-page-head-->/, '');
    const adMatches = outsidePageHead.match(/https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-5089808267007371/g) || [];
    expect(adMatches).toHaveLength(1);
    expect(outsidePageHead).toMatch(/<script\s+async\s+src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-5089808267007371"\s+crossorigin="anonymous">\s*<\/script>/);
    expect(html).not.toContain('enable_page_level_ads');
    expect(html).not.toContain('adsbygoogle"');

    const consentMatch = outsidePageHead.match(/<script>([\s\S]*?)<\/script>/);
    expect(consentMatch).toBeTruthy();
    expect(consentMatch[1]).toContain("consent','default'");
    expect(consentMatch[1]).toContain("ad_storage:'denied'");
    expect(consentMatch[1]).toContain("ad_user_data:'denied'");
    expect(consentMatch[1]).toContain("ad_personalization:'denied'");
    expect(consentMatch[1]).toContain("analytics_storage:'denied'");
    expect(consentMatch[1]).toContain('pauseAdRequests=1');
    expect(outsidePageHead.indexOf(consentMatch[0])).toBeLessThan(outsidePageHead.indexOf('adsbygoogle.js?client=ca-pub-5089808267007371'));

    const hash = 'sha256-' + createHash('sha256').update(consentMatch[1], 'utf8').digest('base64');
    const vercel = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    const cspHeader = vercel.headers
      .flatMap((rule) => rule.headers)
      .find((header) => header.key === 'Content-Security-Policy')?.value || '';
    expect(cspHeader).toContain(`'${hash}'`);
    expect(cspHeader).toContain('https://pagead2.googlesyndication.com');
  });

  it('keeps manual ad placements inactive by default and never loads adsbygoogle.js twice when already in head', async () => {
    const defaultRender = render(
      React.createElement(MemoryRouter, { initialEntries: ['/guides/browser-labs'] }, React.createElement(EditorialAd)),
    );
    expect(defaultRender.container.querySelector('ins.adsbygoogle')).toBeNull();
    defaultRender.unmount();

    const existing = document.createElement('script');
    existing.async = true;
    existing.crossOrigin = 'anonymous';
    existing.src = ADSENSE_SRC;
    document.head.appendChild(existing);

    vi.resetModules();
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'true');
    vi.stubEnv('VITE_ADSENSE_PUBLISHER_ID', 'pub-5089808267007371');
    vi.stubEnv('VITE_ADSENSE_EDITORIAL_SLOT', '1234567890');
    window.history.replaceState({}, '', '/guides/browser-labs');
    vi.doMock('../config/site.js', () => ({ SITE_URL: window.location.origin, SITE_NAME: 'Parjad Minooei' }));
    const [
      { EditorialAd: MockedEditorialAd },
      { installAdvertisingConsentProvider: installFreshConsent },
    ] = await Promise.all([
      import('../components/EditorialAd.jsx'),
      import('../utils/advertisingConsent.js'),
    ]);

    installFreshConsent({
      canRequestAds: () => true,
      subscribe: () => () => {},
      openChoices: vi.fn(),
    });

    const rendered = render(
      React.createElement(MemoryRouter, { initialEntries: ['/guides/browser-labs'] }, React.createElement(MockedEditorialAd)),
    );
    expect(document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')).toHaveLength(1);
    expect(rendered.container.querySelector('ins.adsbygoogle')).toBeTruthy();
    expect(window.adsbygoogle).toHaveLength(1);
    rendered.unmount();
    installFreshConsent(null);
  });
});
