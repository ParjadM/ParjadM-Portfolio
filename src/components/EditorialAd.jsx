import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { getEditorialUnit } from '../config/advertising.js';
import { SITE_URL } from '../config/site.js';
import { getLocaleFromPath } from '../utils/i18nRouting.js';
import { getAdvertisingConsent, getServerAdvertisingConsent, subscribeToAdvertisingConsent } from '../utils/advertisingConsent.js';

function ConsentedUnit({ client, slot, pathname }) {
  const element = useRef(null);
  useEffect(() => {
    if (getAdvertisingConsent() !== 'granted' || !element.current || window.location.pathname !== pathname) return;
    let script = document.querySelector(
      'script[data-editorial-adsense], script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]',
    );
    if (!script) {
      script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'strict-origin-when-cross-origin';
      const nonce = document.querySelector('script[nonce]')?.nonce;
      if (nonce) script.nonce = nonce;
      script.dataset.editorialAdsense = '';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      document.head.appendChild(script);
    }
    let meta = document.querySelector('meta[name="referrer"]');
    const hadMeta = Boolean(meta);
    const prevReferrer = meta?.getAttribute('content') ?? null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'referrer';
      meta.dataset.editorialReferrer = '';
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'strict-origin-when-cross-origin');
    if (!element.current.dataset.requested) {
      element.current.dataset.requested = 'true';
      (window.adsbygoogle ||= []).push({});
    }
    return () => {
      if (hadMeta && prevReferrer !== null) {
        meta.setAttribute('content', prevReferrer);
      } else if (!hadMeta && meta.parentNode) {
        meta.remove();
      }
      // Removing a script element cannot unload the third-party runtime.
      // End this document when leaving the placement or withdrawing consent.
      if (window.location.pathname !== pathname || window.location.search || getAdvertisingConsent() !== 'granted') {
        window.location.reload();
      }
    };
  }, [client, pathname, slot]);

  const label = getLocaleFromPath(pathname) === 'fr' ? 'Publicité' : 'Advertisements';
  return (
    <aside className="my-12 w-full" aria-label={label}>
      <p className="mb-2 text-sm text-gray-400">{label}</p>
      <ins ref={element} className="adsbygoogle block h-[100px] w-full sm:h-[90px]" data-ad-client={client} data-ad-slot={slot} />
    </aside>
  );
}

function ConnectedUnit(props) {
  const consent = useSyncExternalStore(subscribeToAdvertisingConsent, getAdvertisingConsent, getServerAdvertisingConsent);
  return consent === 'granted' ? <ConsentedUnit {...props} /> : null;
}

export function EditorialAd({ articleId }) {
  const { pathname, search } = useLocation();
  const unit = getEditorialUnit(pathname, articleId);
  if (!unit || search || typeof window === 'undefined' || window.location.origin !== SITE_URL || window.self !== window.top) return null;
  return <ConnectedUnit {...unit} pathname={pathname} />;
}
