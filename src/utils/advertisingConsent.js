// A site-configured CMP owns the regional decisions, consent records and UI.
// This adapter only consumes its current decision. Missing or unavailable
// decisions always block ad requests.
let currentProvider = null;
let unsubscribeProvider;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export function installAdvertisingConsentProvider(provider) {
  unsubscribeProvider?.();
  unsubscribeProvider = undefined;
  currentProvider = null;
  if (provider && typeof provider.canRequestAds === 'function' &&
      typeof provider.subscribe === 'function' && typeof provider.openChoices === 'function') {
    try {
      unsubscribeProvider = provider.subscribe(notify);
      currentProvider = provider;
    } catch { /* An unavailable CMP must block delivery. */ }
  }
  notify();
}

export function subscribeToAdvertisingConsent(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAdvertisingConsent() {
  if (!currentProvider) return 'unavailable';
  try {
    return currentProvider.canRequestAds() === true ? 'granted' : 'blocked';
  } catch {
    return 'blocked';
  }
}

export const getServerAdvertisingConsent = () => 'unavailable';

export function openAdvertisingChoices() {
  currentProvider?.openChoices();
}
