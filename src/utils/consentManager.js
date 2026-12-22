import {
  detectExternalGoogleCmp,
  installAdvertisingConsentProvider,
  installGooglePrivacyMessagingProvider,
} from './advertisingConsent.js';

export const CONSENT_STORAGE_KEY = 'parjadm_consent';
export const CONSENT_VERSION = 1;

export const DEFAULT_CATEGORIES = Object.freeze({
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
});

export const PREFERENCE_STORAGE_KEYS = Object.freeze(
  'i18nextLng,verifiedVisitors,verifiedImpressions,portfolio_theme_id,portfolio_theme_manual,portfolio_theme_manual_est_day,portfolio_cursor_theme_id,pwa_install_dismissed,parjadm_intro_seen,os_wallpaper,os_theme,os_file_system,os_desktop_icons,os_windows,os_camera_photos,os_notepad_content,os_snake_highscore,parjadm_os_achievements,parjadm_os_session'.split(','),
);

export const PREFERENCE_SESSION_KEYS = Object.freeze(['os_booted']);

export const ANALYTICS_STORAGE_KEYS = Object.freeze(['visitorId']);

export const MARKETING_STORAGE_KEYS = Object.freeze([
  'google_auto_fc_cmp_setting',
  'google_ama_config',
  'google_adsense_settings',
]);

export const MARKETING_STORAGE_PREFIXES = Object.freeze(['google_experiment_mod']);

export function isExternalAdvertisingCmpActive(
  env = import.meta.env,
  win = typeof window !== 'undefined' ? window : undefined,
  regionState = externalCmpRegionState,
) {
  if (env?.VITE_ADSENSE_ENABLED !== 'true') return false;
  if (regionState === 'non_applicable' || regionState === 'unavailable') return false;
  if (regionState === 'eea_active' || regionState === 'pending') return true;
  return env?.VITE_ADSENSE_CMP_MODE === 'google-privacy-messaging' || detectExternalGoogleCmp(win);
}

const SERVER_SNAPSHOT = Object.freeze({
  decided: false,
  updatedAt: null,
  method: null,
  gpcActive: false,
  externalCmpActive: false,
  categories: DEFAULT_CATEGORIES,
  bannerOpen: false,
  preferencesOpen: false,
});

const listeners = new Set();

let initialized = false;
let preferencesOpen = false;
let preferencesTrigger = null;
let bannerDismissedInMemory = false;
let externalCmpRegionState = null;
let lastRawJson;
let lastGpc;
let lastPreferencesOpen;
let lastBannerDismissed;
let lastExternalCmpActive;
let cachedSnapshot = null;

export function isGpcEnabled() {
  return typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true;
}

function normalizeCategories(raw) {
  return {
    necessary: true,
    preferences: Boolean(raw?.preferences),
    analytics: Boolean(raw?.analytics),
    marketing: Boolean(raw?.marketing),
  };
}

function readRawStoredConsent() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readStoredConsent() {
  const raw = readRawStoredConsent();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CONSENT_VERSION || typeof parsed.categories !== 'object') {
      return null;
    }
    return {
      version: CONSENT_VERSION,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      method: typeof parsed.method === 'string' ? parsed.method : 'custom',
      categories: Object.freeze(normalizeCategories(parsed.categories)),
    };
  } catch {
    return null;
  }
}

export function getServerConsentState() {
  return SERVER_SNAPSHOT;
}

export function getConsentState() {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT;
  const raw = readRawStoredConsent();
  const gpcActive = isGpcEnabled();
  const externalCmpActive = isExternalAdvertisingCmpActive();
  if (
    cachedSnapshot &&
    raw === lastRawJson &&
    gpcActive === lastGpc &&
    preferencesOpen === lastPreferencesOpen &&
    bannerDismissedInMemory === lastBannerDismissed &&
    externalCmpActive === lastExternalCmpActive
  ) {
    return cachedSnapshot;
  }

  const parsed = readStoredConsent();
  const decided = Boolean(parsed);
  const categories = parsed ? parsed.categories : DEFAULT_CATEGORIES;
  const bannerOpen = !decided && !bannerDismissedInMemory && !preferencesOpen && !externalCmpActive;

  lastRawJson = raw;
  lastGpc = gpcActive;
  lastPreferencesOpen = preferencesOpen;
  lastBannerDismissed = bannerDismissedInMemory;
  lastExternalCmpActive = externalCmpActive;

  cachedSnapshot = Object.freeze({
    decided,
    updatedAt: parsed?.updatedAt ?? null,
    method: parsed?.method ?? null,
    gpcActive,
    externalCmpActive,
    categories,
    bannerOpen,
    preferencesOpen,
  });

  return cachedSnapshot;
}

export function hasConsent(category) {
  if (category === 'necessary') return true;
  const state = getConsentState();
  return Boolean(state.categories?.[category]);
}

export function hasConsentDecision() {
  return getConsentState().decided;
}

export function subscribeConsent(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  cachedSnapshot = null;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* keep subscriber loop resilient */
    }
  }
}

function syncExtendedConsentMode(categories) {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      ad_storage: categories.marketing ? 'granted' : 'denied',
      ad_user_data: categories.marketing ? 'granted' : 'denied',
      ad_personalization: categories.marketing ? 'granted' : 'denied',
      analytics_storage: categories.analytics ? 'granted' : 'denied',
      functionality_storage: categories.preferences ? 'granted' : 'denied',
      personalization_storage: categories.preferences ? 'granted' : 'denied',
      security_storage: 'granted',
    });
    window.gtag('set', 'ads_data_redaction', !categories.marketing);
  }
  if (window.adsbygoogle) {
    window.adsbygoogle.pauseAdRequests = categories.marketing ? 0 : 1;
  }
}

function purgeDisabledStorage(categories, { clearProgressCookie = false } = {}) {
  if (typeof window === 'undefined') return;
  if (!categories.analytics) {
    for (const key of ANALYTICS_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  }
  if (!categories.marketing) {
    for (const key of MARKETING_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const key = window.localStorage.key(i);
        if (key && MARKETING_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {}
  }
  if (!categories.preferences) {
    for (const key of PREFERENCE_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
    for (const key of PREFERENCE_SESSION_KEYS) {
      try {
        window.sessionStorage.removeItem(key);
      } catch {}
    }
    if (clearProgressCookie && typeof window.fetch === 'function') {
      window.fetch('/api/algorithms/session', { method: 'DELETE', keepalive: true }).catch(() => {});
    }
  }
}

function commitDecision(nextCategories, method, { clearProgressCookie = false } = {}) {
  const prev = getConsentState().categories;
  const normalized = normalizeCategories(nextCategories);
  const record = {
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    method,
    categories: normalized,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      /* In-memory fallback still works if storage is blocked. */
    }
  }

  bannerDismissedInMemory = true;
  preferencesOpen = false;
  preferencesTrigger = null;

  const shouldClearCookie = clearProgressCookie || (prev.preferences && !normalized.preferences);
  purgeDisabledStorage(normalized, { clearProgressCookie: shouldClearCookie });
  syncExtendedConsentMode(normalized);
  notify();

  // If the third-party Google AdSense runtime was injected before withdrawal,
  // reload the document so its script runtime cannot persist in memory.
  if (
    prev.marketing &&
    !normalized.marketing &&
    typeof document !== 'undefined' &&
    document.querySelector('script[data-editorial-adsense], script[src*="pagead/js/adsbygoogle.js"]')
  ) {
    window.location.reload();
  }
}

export function acceptAll() {
  commitDecision(
    { necessary: true, preferences: true, analytics: true, marketing: true },
    'accept_all',
  );
}

export function rejectAll() {
  commitDecision(DEFAULT_CATEGORIES, 'reject_all', {
    clearProgressCookie: getConsentState().categories.preferences,
  });
}

export function savePreferences(categories) {
  commitDecision(categories, 'custom');
}

export function withdrawConsent() {
  commitDecision(DEFAULT_CATEGORIES, 'withdrawn', { clearProgressCookie: true });
}

export function openPreferences(event) {
  if (!preferencesOpen && typeof document !== 'undefined') {
    preferencesTrigger = event?.currentTarget ?? document.activeElement;
  }
  preferencesOpen = true;
  notify();
}

export function getPreferencesTrigger() {
  return preferencesTrigger;
}

export function closePreferences() {
  preferencesOpen = false;
  preferencesTrigger = null;
  notify();
}

export function closeBanner() {
  bannerDismissedInMemory = true;
  notify();
}

export function installConsentRuntime() {
  if (typeof window === 'undefined') return () => {};
  const state = getConsentState();
  purgeDisabledStorage(state.categories);
  syncExtendedConsentMode(state.categories);

  if (isExternalAdvertisingCmpActive()) {
    installGooglePrivacyMessagingProvider({
      fallbackCanRequestAds: () => hasConsent('marketing'),
      onFallbackSubscribe: (listener) => subscribeConsent(listener),
      onFallbackOpenChoices: () => openPreferences(),
      onRegionStateChange: (nextRegion) => {
        if (externalCmpRegionState !== nextRegion) {
          externalCmpRegionState = nextRegion;
          notify();
        }
      },
    });
  } else {
    externalCmpRegionState = null;
    installAdvertisingConsentProvider({
      canRequestAds: () => hasConsent('marketing'),
      subscribe: (listener) => subscribeConsent(listener),
      openChoices: () => openPreferences(),
    });
  }

  if (initialized) return () => {};
  initialized = true;

  const onStorage = (event) => {
    if (event.key === null || event.key === CONSENT_STORAGE_KEY) {
      const next = getConsentState();
      purgeDisabledStorage(next.categories);
      syncExtendedConsentMode(next.categories);
      notify();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    initialized = false;
  };
}

export function __resetConsentForTests() {
  initialized = false;
  preferencesOpen = false;
  preferencesTrigger = null;
  bannerDismissedInMemory = false;
  externalCmpRegionState = null;
  lastRawJson = undefined;
  lastGpc = undefined;
  lastPreferencesOpen = undefined;
  lastBannerDismissed = undefined;
  lastExternalCmpActive = undefined;
  cachedSnapshot = null;
  listeners.clear();
  installAdvertisingConsentProvider(null);
}
