import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ANALYTICS_STORAGE_KEYS,
  CONSENT_STORAGE_KEY,
  MARKETING_STORAGE_KEYS,
  PREFERENCE_SESSION_KEYS,
  PREFERENCE_STORAGE_KEYS,
  __resetConsentForTests,
  acceptAll,
  closeBanner,
  getConsentState,
  hasConsent,
  installConsentRuntime,
  isExternalAdvertisingCmpActive,
  openPreferences,
  rejectAll,
  savePreferences,
  withdrawConsent,
} from './consentManager.js';
import { TRACKER_INVENTORY } from './trackerInventory.js';
import {
  getAdvertisingConsent,
  openAdvertisingChoices,
} from './advertisingConsent.js';

describe('consentManager', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    __resetConsentForTests();
    delete window.gtag;
    delete window.adsbygoogle;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    __resetConsentForTests();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    delete navigator.globalPrivacyControl;
    delete window.__tcfapi;
  });

  it('denies all non-essential categories by default with banner open', () => {
    const state = getConsentState();
    expect(state.decided).toBe(false);
    expect(state.bannerOpen).toBe(true);
    expect(state.categories).toEqual({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });
    expect(hasConsent('necessary')).toBe(true);
    expect(hasConsent('preferences')).toBe(false);
    expect(hasConsent('analytics')).toBe(false);
    expect(hasConsent('marketing')).toBe(false);
  });

  it('handles Accept All, Custom Preferences, Reject All, and Consent Withdrawal with Consent Mode updates and storage purges', () => {
    const gtag = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    window.gtag = gtag;
    window.adsbygoogle = { pauseAdRequests: 1 };
    vi.stubGlobal('fetch', fetchMock);

    acceptAll();
    expect(hasConsent('preferences')).toBe(true);
    expect(hasConsent('analytics')).toBe(true);
    expect(hasConsent('marketing')).toBe(true);
    expect(getConsentState().method).toBe('accept_all');
    expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY)).categories.marketing).toBe(true);
    expect(window.adsbygoogle.pauseAdRequests).toBe(0);
    expect(gtag).toHaveBeenCalledWith('consent', 'update', expect.objectContaining({
      ad_storage: 'granted',
      analytics_storage: 'granted',
      functionality_storage: 'granted',
      personalization_storage: 'granted',
    }));

    // Simulate stored preference & analytics keys
    localStorage.setItem(ANALYTICS_STORAGE_KEYS[0], 'vis-123');
    localStorage.setItem(PREFERENCE_STORAGE_KEYS[0], 'fr');
    sessionStorage.setItem(PREFERENCE_SESSION_KEYS[0], '1');

    // Save custom keeping preferences only
    savePreferences({ preferences: true, analytics: false, marketing: false });
    expect(hasConsent('preferences')).toBe(true);
    expect(hasConsent('analytics')).toBe(false);
    expect(hasConsent('marketing')).toBe(false);
    expect(localStorage.getItem(ANALYTICS_STORAGE_KEYS[0])).toBeNull();
    expect(localStorage.getItem(PREFERENCE_STORAGE_KEYS[0])).toBe('fr');

    // Withdraw revokes preferences, purges storage, and clears algorithm progress session cookie
    withdrawConsent();
    expect(getConsentState().method).toBe('withdrawn');
    expect(hasConsent('preferences')).toBe(false);
    expect(localStorage.getItem(PREFERENCE_STORAGE_KEYS[0])).toBeNull();
    expect(sessionStorage.getItem(PREFERENCE_SESSION_KEYS[0])).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/algorithms/session', expect.objectContaining({ method: 'DELETE' }));

    rejectAll();
    expect(getConsentState().method).toBe('reject_all');
    expect(getConsentState().bannerOpen).toBe(false);
  });

  it('closes banner only in memory without granting any optional categories', () => {
    closeBanner();
    expect(getConsentState().bannerOpen).toBe(false);
    expect(getConsentState().decided).toBe(false);
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBeNull();
    expect(hasConsent('analytics')).toBe(false);
  });

  it('detects Global Privacy Control and wires advertisingConsent provider', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    const cleanup = installConsentRuntime();
    const state = getConsentState();
    expect(state.gpcActive).toBe(true);
    expect(getAdvertisingConsent()).toBe('blocked');

    openAdvertisingChoices();
    expect(getConsentState().preferencesOpen).toBe(true);

    acceptAll();
    expect(getAdvertisingConsent()).toBe('granted');
    cleanup();
  });

  it('documents every tracker in EN and FR without unclassified items', () => {
    expect(TRACKER_INVENTORY.length).toBeGreaterThanOrEqual(10);
    for (const item of TRACKER_INVENTORY) {
      expect(['necessary', 'preferences', 'analytics', 'marketing']).toContain(item.category);
      expect(item.purpose.en).toBeTruthy();
      expect(item.purpose.fr).toBeTruthy();
    }
  });

  it('supports opening preferences directly via openPreferences', () => {
    openPreferences();
    expect(getConsentState().preferencesOpen).toBe(true);
    expect(getConsentState().bannerOpen).toBe(false);
  });

  it('purges Google AdSense and Funding Choices keys including google_auto_fc_cmp_setting when marketing consent is off or withdrawn', () => {
    expect(MARKETING_STORAGE_KEYS).toContain('google_auto_fc_cmp_setting');
    localStorage.setItem('google_auto_fc_cmp_setting', '1');
    localStorage.setItem('google_ama_config', '{}');
    localStorage.setItem('google_adsense_settings', '{}');
    localStorage.setItem('google_experiment_mod44', '99');

    const cleanup = installConsentRuntime();
    expect(localStorage.getItem('google_auto_fc_cmp_setting')).toBeNull();
    expect(localStorage.getItem('google_ama_config')).toBeNull();
    expect(localStorage.getItem('google_adsense_settings')).toBeNull();
    expect(localStorage.getItem('google_experiment_mod44')).toBeNull();

    acceptAll();
    localStorage.setItem('google_auto_fc_cmp_setting', '1');
    localStorage.setItem('google_experiment_mod44', '99');
    expect(localStorage.getItem('google_auto_fc_cmp_setting')).toBe('1');

    withdrawConsent();
    expect(localStorage.getItem('google_auto_fc_cmp_setting')).toBeNull();
    expect(localStorage.getItem('google_experiment_mod44')).toBeNull();
    cleanup();
  });

  it('suppresses duplicate banners in active EEA TCF mode and restores non-EEA/timed-out controls without deadlock', () => {
    expect(isExternalAdvertisingCmpActive({ VITE_ADSENSE_ENABLED: 'false', VITE_ADSENSE_CMP_MODE: 'google-privacy-messaging' }, {})).toBe(false);
    expect(isExternalAdvertisingCmpActive({ VITE_ADSENSE_ENABLED: 'true', VITE_ADSENSE_CMP_MODE: 'google-privacy-messaging' }, {})).toBe(true);
    expect(isExternalAdvertisingCmpActive({ VITE_ADSENSE_ENABLED: 'true' }, { __tcfapi: () => {} })).toBe(true);

    vi.useFakeTimers();
    let tcfCallback;
    window.__tcfapi = (cmd, _ver, cb) => {
      if (cmd === 'addEventListener') tcfCallback = cb;
    };
    vi.stubEnv('VITE_ADSENSE_ENABLED', 'true');
    vi.stubEnv('VITE_ADSENSE_CMP_MODE', 'google-privacy-messaging');
    __resetConsentForTests();
    const cleanup = installConsentRuntime();

    expect(getConsentState().externalCmpActive).toBe(true);
    expect(getConsentState().bannerOpen).toBe(false);

    // Active EEA visitor: Google TCF owns the banner (zero duplicate banner).
    tcfCallback({
      listenerId: 1,
      gdprApplies: true,
      eventStatus: 'tcloaded',
      tcfPolicyVersion: 5,
      disclosedVendors: { 755: true },
      purpose: { consents: { 1: true, 2: true, 7: true, 9: true, 10: true } },
      vendor: { consents: { 755: true } },
    }, true);
    expect(getConsentState().externalCmpActive).toBe(true);
    expect(getConsentState().bannerOpen).toBe(false);
    expect(getAdvertisingConsent()).toBe('granted');

    // Non-EEA visitor: European message doesn't apply -> first-party ConsentBanner opens & governs Marketing.
    tcfCallback({ listenerId: 1, gdprApplies: false, eventStatus: 'tcloaded' }, true);
    expect(getConsentState().externalCmpActive).toBe(false);
    expect(getConsentState().bannerOpen).toBe(true);
    expect(getAdvertisingConsent()).toBe('blocked');
    acceptAll();
    expect(getAdvertisingConsent()).toBe('granted');
    cleanup();

    // Missing/stalled external CMP recovers automatically after initTimeout without blocking bannerOpen.
    localStorage.clear();
    delete window.__tcfapi;
    __resetConsentForTests();
    const cleanupTimeout = installConsentRuntime();
    expect(getConsentState().bannerOpen).toBe(false);
    vi.advanceTimersByTime(1600);
    expect(getConsentState().externalCmpActive).toBe(false);
    expect(getConsentState().bannerOpen).toBe(true);
    cleanupTimeout();
  });
});
