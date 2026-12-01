import {
  ANALYTICS_STORAGE_KEYS,
  PREFERENCE_SESSION_KEYS,
  PREFERENCE_STORAGE_KEYS,
  hasConsent,
} from './consentManager.js';

export function readPreferenceStorage(key, fallback = null) {
  if (typeof window === 'undefined' || !hasConsent('preferences')) return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function writePreferenceStorage(key, value) {
  if (typeof window === 'undefined' || !hasConsent('preferences')) return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function readPreferenceSession(key, fallback = null) {
  if (typeof window === 'undefined' || !hasConsent('preferences')) return fallback;
  try {
    const value = window.sessionStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function writePreferenceSession(key, value) {
  if (typeof window === 'undefined' || !hasConsent('preferences')) return false;
  try {
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function clearNonConsentBrowserStorage() {
  if (typeof window === 'undefined') return;
  for (const key of [...PREFERENCE_STORAGE_KEYS, ...ANALYTICS_STORAGE_KEYS]) {
    try {
      window.localStorage.removeItem(key);
    } catch {}
  }
  for (const key of PREFERENCE_SESSION_KEYS) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {}
  }
}
