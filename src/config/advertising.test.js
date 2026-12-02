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
import {
  getAdvertisingConsent,
  installAdvertisingConsentProvider,
  installGooglePrivacyMessagingProvider,
  openAdvertisingChoices,
  parseTcfConsentDecision,
  subscribeToAdvertisingConsent,
} from '../utils/advertisingConsent.js';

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

    plugin.configResolved({ env: { VITE_ADSENSE_PUBLISHER_ID: 'pub-5089808267007371' } });
    plugin.generateBundle.call({ emitFile });
    expect(emitFile).toHaveBeenCalledWith({
      type: 'asset',
      fileName: 'ads.txt',
      source: 'google.com, pub-5089808267007371, DIRECT, f08c47fec0942fa0\n',
    });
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

  it('places the AdSense verification meta tag and denied Consent Mode defaults in index.html with matching Vercel CSP without pre-consent scripts', () => {
    const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] || '';
    const outsidePageHead = head.replace(/<!--page-head-->[\s\S]*?<!--end-page-head-->/, '');
    expect(outsidePageHead).toMatch(/<meta\s+name="google-adsense-account"\s+content="ca-pub-5089808267007371"\s*\/?>/);
    expect(outsidePageHead.match(/pagead\/js\/adsbygoogle\.js/g)).toBeNull();
    expect(html).not.toContain('enable_page_level_ads');
    expect(html).not.toContain('adsbygoogle"');

    const consentMatch = outsidePageHead.match(/<script>([\s\S]*?)<\/script>/);
    expect(consentMatch).toBeTruthy();
    expect(consentMatch[1]).toContain("consent','default'");
    expect(consentMatch[1]).toContain("ad_storage:'denied'");
    expect(consentMatch[1]).toContain("ad_user_data:'denied'");
    expect(consentMatch[1]).toContain("ad_personalization:'denied'");
    expect(consentMatch[1]).toContain("analytics_storage:'denied'");
    expect(consentMatch[1]).toContain("functionality_storage:'denied'");
    expect(consentMatch[1]).toContain("personalization_storage:'denied'");
    expect(consentMatch[1]).toContain("security_storage:'granted'");
    expect(consentMatch[1]).toContain("url_passthrough',false");
    expect(consentMatch[1]).toContain('pauseAdRequests=1');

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

  it('blocks adsbygoogle.js under consentManager default and rejectAll, and loads once on acceptAll with reload on withdrawal', async () => {
    vi.resetModules();
    localStorage.clear();
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'true');
    vi.stubEnv('VITE_ADSENSE_PUBLISHER_ID', 'pub-5089808267007371');
    vi.stubEnv('VITE_ADSENSE_EDITORIAL_SLOT', '1234567890');
    window.history.replaceState({}, '', '/guides/browser-labs');
    vi.doMock('../config/site.js', () => ({ SITE_URL: window.location.origin, SITE_NAME: 'Parjad Minooei' }));

    const gtag = vi.fn();
    vi.stubGlobal('gtag', gtag);
    window.adsbygoogle = [];
    window.adsbygoogle.pauseAdRequests = 1;

    const { EditorialAd: GatedEditorialAd } = await import('../components/EditorialAd.jsx');
    const consentMod = await import('../utils/consentManager.js');
    consentMod.__resetConsentForTests();
    const stopRuntime = consentMod.installConsentRuntime();

    const view = render(
      React.createElement(MemoryRouter, { initialEntries: ['/guides/browser-labs'] }, React.createElement(GatedEditorialAd)),
    );

    // Default undecided state: zero scripts, zero ad slots, pauseAdRequests = 1
    expect(document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')).toHaveLength(0);
    expect(view.container.querySelector('ins.adsbygoogle')).toBeNull();
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);

    // Explicit Reject All: stays blocked
    consentMod.rejectAll();
    view.rerender(
      React.createElement(MemoryRouter, { initialEntries: ['/guides/browser-labs'] }, React.createElement(GatedEditorialAd)),
    );
    expect(document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')).toHaveLength(0);
    expect(view.container.querySelector('ins.adsbygoogle')).toBeNull();
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);

    // Grant Marketing via acceptAll: loads adsbygoogle.js once and unpauses requests
    consentMod.acceptAll();
    view.rerender(
      React.createElement(MemoryRouter, { initialEntries: ['/guides/browser-labs'] }, React.createElement(GatedEditorialAd)),
    );
    const adScript = document.querySelector('script[src*="pagead/js/adsbygoogle.js"]');
    expect(adScript).toBeTruthy();
    expect(adScript.crossOrigin).toBe('anonymous');
    expect(adScript.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(document.head.querySelector('meta[name="referrer"]')?.getAttribute('content')).toBe('strict-origin-when-cross-origin');
    expect(document.querySelectorAll('script[src*="pagead/js/adsbygoogle.js"]')).toHaveLength(1);
    expect(view.container.querySelector('ins.adsbygoogle')).toBeTruthy();
    expect(window.adsbygoogle.pauseAdRequests).toBe(0);
    expect(gtag).toHaveBeenCalledWith('consent', 'update', expect.objectContaining({
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
    }));

    // Withdraw consent: reloads to evict third-party runtime & resets Consent Mode
    const reloadSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload: reloadSpy },
    });
    try {
      consentMod.withdrawConsent();
      expect(window.adsbygoogle.pauseAdRequests).toBe(1);
      expect(gtag).toHaveBeenCalledWith('consent', 'update', expect.objectContaining({
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      }));
      expect(reloadSpy).toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
      view.unmount();
      stopRuntime();
      consentMod.__resetConsentForTests();
    }
  });

  it('hardens vercel.json CSP, apex HSTS preload redirect, Referrer-Policy, and Permissions-Policy', () => {
    const vercel = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    const apexRedirect = vercel.redirects?.find((r) => r.destination === 'https://www.parjadm.ca/$1');
    expect(apexRedirect).toBeTruthy();
    expect(apexRedirect.permanent).toBe(true);
    expect(apexRedirect.has).toContainEqual({ type: 'host', value: 'parjadm.ca' });

    const globalRule = vercel.headers.find((rule) => rule.source === '/(.*)');
    expect(globalRule).toBeTruthy();
    const getHeader = (rule, key) => rule.headers.find((h) => h.key === key)?.value || '';

    const hsts = getHeader(globalRule, 'Strict-Transport-Security');
    expect(hsts).toContain('max-age=63072000');
    expect(hsts).toContain('includeSubDomains');
    expect(hsts).toContain('preload');

    expect(getHeader(globalRule, 'Referrer-Policy')).toBe('no-referrer');
    const editorialRule = vercel.headers.find((rule) => rule.source === '/(blog|fr/blog|guides/browser-labs|fr/guides/browser-labs)');
    expect(getHeader(editorialRule, 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');

    const permissions = getHeader(globalRule, 'Permissions-Policy');
    expect(permissions).toContain('camera=(self)');
    expect(permissions).toContain('microphone=(self)');
    expect(permissions).toContain('geolocation=(self)');
    expect(permissions).toContain('payment=()');
    expect(permissions).toContain('usb=()');
    expect(permissions).toContain('browsing-topics=()');

    const csp = getHeader(globalRule, 'Content-Security-Policy');
    expect(csp).not.toContain("connect-src 'self' https:;");
    expect(csp).not.toContain("frame-src https:");
    expect(csp).not.toContain("media-src 'self' blob: https:");
    expect(csp).not.toContain('fonts.gstatic.com');
    expect(csp).toContain("style-src 'self' https://giscus.app;");
    expect(csp).toContain("style-src-elem 'self' https://giscus.app;");
    expect(csp).toContain("style-src-attr 'unsafe-inline';");
  });

  it('evaluates IAB TCF v2.4 signals fail-closed, avoids init deadlocks, and keeps non-EEA controls functional', () => {
    expect(parseTcfConsentDecision(null)).toBe('blocked');
    expect(parseTcfConsentDecision({ cmpStatus: 'error', gdprApplies: false })).toBe('blocked');
    expect(parseTcfConsentDecision({ gdprApplies: true, eventStatus: 'cmpuishown' })).toBe('blocked');
    expect(parseTcfConsentDecision({ gdprApplies: false })).toBe('granted');
    expect(parseTcfConsentDecision({
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 4,
      disclosedVendors: { 755: true },
      purpose: { consents: { 1: true, 2: true, 7: true, 9: true, 10: true } },
      vendor: { consents: { 755: true } },
    })).toBe('blocked');
    expect(parseTcfConsentDecision({
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 5,
      purpose: { consents: { 1: true, 2: true, 7: true, 9: true, 10: true } },
      vendor: { consents: { 755: true } },
    })).toBe('blocked');
    expect(parseTcfConsentDecision({
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 5,
      disclosedVendors: { 755: true },
      purpose: { consents: { 1: true, 2: true, 7: true } },
      vendor: { consents: { 755: true } },
    })).toBe('blocked');
    expect(parseTcfConsentDecision({
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 5,
      disclosedVendors: { 755: true },
      purpose: { consents: { 1: true, 7: true, 9: true, 10: true }, legitimateInterests: { 2: true } },
      publisherRestrictions: { 2: [{ vendorIds: [755], restrictionType: 0 }] },
      vendor: { consents: { 755: true } },
    })).toBe('blocked');
    expect(parseTcfConsentDecision({
      gdprApplies: true,
      eventStatus: 'useractioncomplete',
      tcfPolicyVersion: 5,
      disclosedVendors: { 755: true },
      purpose: { consents: { 1: true, 2: true, 7: true }, legitimateInterests: { 9: true, 10: true } },
      vendor: { consents: { 755: true } },
    })).toBe('granted');

    const showRevocationMessage = vi.fn();
    const fallbackOpenChoices = vi.fn();
    const regionEvents = [];
    let tcfCallback;
    let fallbackGranted = false;
    const mockWin = {
      __tcfapi: vi.fn((cmd, _ver, cb, _arg) => {
        if (cmd === 'addEventListener') tcfCallback = cb;
      }),
      googlefc: {
        callbackQueue: { push: (fn) => fn() },
        showRevocationMessage,
      },
    };
    window.adsbygoogle = [];
    window.adsbygoogle.pauseAdRequests = 1;

    installGooglePrivacyMessagingProvider({
      win: mockWin,
      fallbackCanRequestAds: () => fallbackGranted,
      onFallbackOpenChoices: fallbackOpenChoices,
      onRegionStateChange: (state) => regionEvents.push(state),
    });
    expect(getAdvertisingConsent()).toBe('blocked');
    expect(window.adsbygoogle.pauseAdRequests).toBe(1);

    tcfCallback({
      listenerId: 7,
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 5,
      disclosedVendors: [755],
      purpose: { consents: { 1: true, 2: true, 7: true, 9: true, 10: true } },
      vendor: { consents: { 755: true } },
    }, true);
    expect(getAdvertisingConsent()).toBe('granted');
    expect(window.adsbygoogle.pauseAdRequests).toBe(0);
    expect(regionEvents).toContain('eea_active');

    openAdvertisingChoices();
    expect(showRevocationMessage).toHaveBeenCalledOnce();

    // Visitor outside European TCF scope keeps first-party consent controls and opt-in gate.
    tcfCallback({ listenerId: 7, gdprApplies: false, eventStatus: 'tcloaded' }, true);
    expect(regionEvents).toContain('non_applicable');
    expect(getAdvertisingConsent()).toBe('blocked');
    openAdvertisingChoices();
    expect(fallbackOpenChoices).toHaveBeenCalledOnce();

    installAdvertisingConsentProvider(null);
    expect(mockWin.__tcfapi).toHaveBeenCalledWith('removeEventListener', 2, expect.any(Function), 7);

    // Hung/missing CMP settles to unavailable after initTimeoutMs without deadlocking initialization.
    vi.useFakeTimers();
    try {
      const stalledRegions = [];
      installGooglePrivacyMessagingProvider({
        win: {},
        fallbackCanRequestAds: () => false,
        onRegionStateChange: (state) => stalledRegions.push(state),
        initTimeoutMs: 50,
      });
      expect(stalledRegions).toEqual(['pending']);
      vi.advanceTimersByTime(60);
      expect(stalledRegions).toEqual(['pending', 'unavailable']);
    } finally {
      vi.useRealTimers();
      installAdvertisingConsentProvider(null);
    }
  });
});
