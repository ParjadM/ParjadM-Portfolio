// A site-configured CMP owns the regional decisions, consent records and UI.
// This adapter only consumes its current decision. Missing or unavailable
// decisions always block ad requests.
let currentProvider = null;
let unsubscribeProvider;
const listeners = new Set();

function syncConsentSignals(status, hasProvider) {
  if (typeof window === 'undefined') return;
  const granted = status === 'granted';
  if (hasProvider || typeof window.gtag === 'function') {
    window.gtag?.('consent', 'update', {
      ad_storage: granted ? 'granted' : 'denied',
      ad_user_data: granted ? 'granted' : 'denied',
      ad_personalization: granted ? 'granted' : 'denied',
    });
  }
  if (hasProvider || window.adsbygoogle) {
    (window.adsbygoogle = window.adsbygoogle || []).pauseAdRequests = granted ? 0 : 1;
  }
}

const notify = () => {
  syncConsentSignals(getAdvertisingConsent(), Boolean(currentProvider));
  listeners.forEach((listener) => listener());
};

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

const GOOGLE_TCF_VENDOR_ID = 755;
const GOOGLE_TCF_MIN_POLICY_VERSION = 5;

export function detectExternalGoogleCmp(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return false;
  return (
    typeof win.__tcfapi === 'function' ||
    typeof win.googlefc?.showRevocationMessage === 'function' ||
    Array.isArray(win.googlefc?.callbackQueue)
  );
}

function isVendorDisclosed(tcData, vendorId) {
  const disclosed = tcData?.disclosedVendors ?? tcData?.vendor?.disclosed;
  if (!disclosed) return false;
  if (Array.isArray(disclosed)) return disclosed.includes(vendorId) || disclosed.includes(String(vendorId));
  if (disclosed instanceof Set) return disclosed.has(vendorId) || disclosed.has(String(vendorId));
  return Boolean(disclosed[vendorId] === true || disclosed[String(vendorId)] === true);
}

function getPublisherRestriction(tcData, purposeId, vendorId) {
  const restrictions = tcData?.publisherRestrictions ?? tcData?.publisher?.restrictions;
  const entry = restrictions?.[purposeId] ?? restrictions?.[String(purposeId)];
  if (!entry) return null;
  if (Array.isArray(entry)) {
    for (const rule of entry) {
      const vendors = rule?.vendorIds;
      if (Array.isArray(vendors) && (vendors.includes(vendorId) || vendors.includes(String(vendorId)))) {
        return rule.restrictionType ?? null;
      }
    }
    return null;
  }
  return entry[vendorId] ?? entry[String(vendorId)] ?? null;
}

function isPurposeSatisfied(tcData, purposeId) {
  const restriction = getPublisherRestriction(tcData, purposeId, GOOGLE_TCF_VENDOR_ID);
  if (restriction === 2) return false;

  const hasConsent = tcData.purpose?.consents?.[purposeId] === true;
  const hasLegitInterest = tcData.purpose?.legitimateInterests?.[purposeId] === true;

  if (purposeId === 1) return hasConsent && restriction !== 1;
  if (restriction === 0) return hasConsent;
  if (restriction === 1) return hasLegitInterest;
  return hasConsent || hasLegitInterest;
}

/**
 * Evaluate an IAB TCF v2.3 / v2.4 (API v2, policy v5+) TCData payload for Google AdSense delivery.
 * Checks cmpStatus, policy version, mandatory disclosedVendors, publisherRestrictions,
 * Vendor 755 consent, and Google AdSense Basic Ads purposes. Fails closed when unresolved.
 */
export function parseTcfConsentDecision(tcData) {
  if (!tcData || typeof tcData !== 'object' || tcData.cmpStatus === 'error') return 'blocked';

  const settled = tcData.eventStatus === 'tcloaded' || tcData.eventStatus === 'useractioncomplete';
  if (tcData.gdprApplies === false) {
    return !tcData.eventStatus || settled ? 'granted' : 'blocked';
  }
  if (!settled) return 'blocked';

  const hasPolicyVersion = tcData.tcfPolicyVersion != null;
  const policyVersion = hasPolicyVersion ? Number(tcData.tcfPolicyVersion) : null;
  if (hasPolicyVersion && (!Number.isFinite(policyVersion) || policyVersion < GOOGLE_TCF_MIN_POLICY_VERSION)) {
    return 'blocked';
  }

  const expectsDisclosedCheck =
    tcData.disclosedVendors != null || tcData.vendor?.disclosed != null || policyVersion >= GOOGLE_TCF_MIN_POLICY_VERSION;
  if (expectsDisclosedCheck && !isVendorDisclosed(tcData, GOOGLE_TCF_VENDOR_ID)) {
    return 'blocked';
  }

  if (tcData.vendor?.consents?.[GOOGLE_TCF_VENDOR_ID] !== true) return 'blocked';

  const requiredPurposes = policyVersion >= GOOGLE_TCF_MIN_POLICY_VERSION ? [1, 2, 7, 9, 10] : [1, 2, 7];
  return requiredPurposes.every((purposeId) => isPurposeSatisfied(tcData, purposeId)) ? 'granted' : 'blocked';
}

/**
 * Connect Google's certified Privacy & Messaging CMP (__tcfapi + googlefc) into
 * the site's fail-closed advertisingConsent adapter without initialization deadlocks
 * or losing privacy controls outside European consent-message regions.
 */
export function installGooglePrivacyMessagingProvider({
  win = typeof window !== 'undefined' ? window : undefined,
  fallbackCanRequestAds = () => false,
  onFallbackSubscribe = null,
  onFallbackOpenChoices = null,
  onRegionStateChange = null,
  initTimeoutMs = 1500,
} = {}) {
  let regionMode = 'pending';
  let latestTcData = null;

  const evaluateFallback = () => {
    try {
      return fallbackCanRequestAds() === true;
    } catch {
      return false;
    }
  };

  const canServeAds = () => {
    if (regionMode === 'eea_active') {
      return parseTcfConsentDecision(latestTcData) === 'granted';
    }
    if (regionMode === 'non_applicable') {
      return parseTcfConsentDecision(latestTcData) === 'granted' && evaluateFallback();
    }
    if (regionMode === 'unavailable') {
      return evaluateFallback();
    }
    return false;
  };

  const provider = {
    canRequestAds: canServeAds,
    subscribe(listener) {
      let active = true;
      let listenerId;
      let attached = false;
      let initTimer;
      let pollTimer;

      const setRegion = (next) => {
        if (next !== 'pending' && initTimer) {
          clearTimeout(initTimer);
          initTimer = undefined;
        }
        if (regionMode !== next) {
          regionMode = next;
          onRegionStateChange?.(next);
        }
      };

      const attachTcf = () => {
        if (!active || attached || typeof win?.__tcfapi !== 'function') return false;
        attached = true;
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = undefined;
        }
        try {
          win.__tcfapi('addEventListener', 2, (tcData, success) => {
            if (!active) return;
            if (tcData?.listenerId != null) listenerId = tcData.listenerId;
            if (!success || !tcData || tcData.cmpStatus === 'error') {
              latestTcData = null;
              setRegion('unavailable');
              listener();
              return;
            }
            latestTcData = tcData;
            setRegion(tcData.gdprApplies === false ? 'non_applicable' : 'eea_active');
            listener();
          });
        } catch {
          latestTcData = null;
          setRegion('unavailable');
          listener();
        }
        return true;
      };

      const fallbackUnsub = typeof onFallbackSubscribe === 'function'
        ? onFallbackSubscribe(() => {
            if (active && (regionMode === 'non_applicable' || regionMode === 'unavailable')) {
              listener();
            }
          })
        : undefined;

      onRegionStateChange?.(regionMode);

      if (typeof win?.googlefc?.callbackQueue?.push === 'function') {
        try {
          win.googlefc.callbackQueue.push(() => attachTcf());
        } catch {
          /* ignore non-standard callback queue errors and let fallback timer guard init */
        }
      }

      if (!attachTcf() && win) {
        pollTimer = setInterval(() => attachTcf(), 50);
        pollTimer.unref?.();
      }

      if (win && regionMode === 'pending') {
        initTimer = setTimeout(() => {
          if (!active || regionMode !== 'pending') return;
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = undefined;
          }
          setRegion('unavailable');
          listener();
        }, initTimeoutMs);
        initTimer.unref?.();
      }

      return () => {
        active = false;
        if (initTimer) clearTimeout(initTimer);
        if (pollTimer) clearInterval(pollTimer);
        fallbackUnsub?.();
        if (listenerId != null && typeof win?.__tcfapi === 'function') {
          try {
            win.__tcfapi('removeEventListener', 2, () => {}, listenerId);
          } catch {}
        }
      };
    },
    openChoices() {
      if (regionMode === 'eea_active') {
        if (typeof win?.googlefc?.showRevocationMessage === 'function') {
          win.googlefc.showRevocationMessage();
          return;
        }
        if (typeof win?.__tcfapi === 'function') {
          try {
            win.__tcfapi('displayConsentUi', 2, () => {});
            return;
          } catch {}
        }
      }
      onFallbackOpenChoices?.();
    },
  };

  installAdvertisingConsentProvider(provider);
  return provider;
}
