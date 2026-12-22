import React, { Suspense, lazy, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LocalizedLink } from './ui/LocalizedLink.jsx';
import { getAccent } from '../utils/themeTokens.js';
import { stripLocalePrefix } from '../utils/i18nRouting.js';
import {
  acceptAll,
  closeBanner,
  getConsentState,
  getServerConsentState,
  openPreferences,
  rejectAll,
  subscribeConsent,
} from '../utils/consentManager.js';

const ConsentPreferencesModal = lazy(() => import('./ConsentPreferencesModal.jsx'));

export function ConsentBanner({ theme = 'emerald' }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const state = useSyncExternalStore(subscribeConsent, getConsentState, getServerConsentState);
  const accent = getAccent(theme);
  const isOsRoute = stripLocalePrefix(pathname) === '/os';

  if (!state.bannerOpen && !state.preferencesOpen) {
    return null;
  }

  return (
    <>
      {state.bannerOpen && (
        <aside
          id="cookie-consent-banner"
          data-testid="consent-banner"
          data-consent-cmp="self-hosted"
          role="region"
          aria-label={t('consent.banner.ariaLabel')}
          style={{
            zIndex: 130,
            backgroundColor: 'var(--toast-bg)',
            borderColor: 'var(--toast-border)',
            color: 'var(--contrast-text)',
            ...(isOsRoute
              ? {
                  bottom: 'calc(76px + max(3dvh, env(safe-area-inset-bottom)))',
                  maxHeight: 'calc(94dvh - 88px - env(safe-area-inset-bottom))',
                  overflowY: 'auto',
                  right: '1rem',
                  left: 'auto',
                  width: 'min(24rem, calc(100vw - 2rem))',
                }
              : {}),
          }}
          className="consent-banner-panel fixed bottom-24 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm lg:bottom-5 lg:right-24 rounded-2xl border p-4 shadow-2xl backdrop-blur-md transition-all"
        >
          <div className="consent-copy">
            <div className="consent-heading flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--contrast-text)' }}>
                {t('consent.banner.title')}
              </h2>
              <button
                type="button"
                data-testid="consent-banner-close"
                onClick={closeBanner}
                aria-label={t('consent.banner.close')}
                style={{ color: 'var(--contrast-muted)' }}
                className="min-h-8 min-w-8 shrink-0 rounded-lg text-sm font-semibold hover:bg-white/10"
              >
                ×
              </button>
            </div>

            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--contrast-muted)' }}>
              {t('consent.banner.description')}{' '}
              <LocalizedLink to="/privacy" className="underline underline-offset-2 hover:opacity-80">
                {t('footer.privacy')}
              </LocalizedLink>
              {' · '}
              <LocalizedLink to="/terms" className="underline underline-offset-2 hover:opacity-80">
                {t('footer.terms')}
              </LocalizedLink>
            </p>

            {state.gpcActive && (
              <p
                data-testid="consent-gpc-badge"
                className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium"
                style={{ color: 'var(--contrast-text)' }}
              >
                {t('consent.gpcNotice')}
              </p>
            )}
          </div>

          <div className="consent-actions mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="consent-reject-all"
              onClick={rejectAll}
              style={{
                borderColor: 'var(--contrast-border)',
                color: 'var(--contrast-text)',
              }}
              className="min-h-11 rounded-xl border bg-white/5 px-3 py-2 text-xs font-semibold hover:bg-white/10"
            >
              {t('consent.actions.rejectAll')}
            </button>
            <button
              type="button"
              data-testid="consent-accept-all"
              onClick={acceptAll}
              className={`theme-action min-h-11 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow ${accent.btnPrimary}`}
            >
              {t('consent.actions.acceptAll')}
            </button>
          </div>

          <button
            type="button"
            data-testid="consent-customize"
            onClick={openPreferences}
            style={{ color: 'var(--contrast-accent)' }}
            className="consent-customize mt-2 min-h-11 w-full rounded-lg py-1.5 text-center text-xs font-medium underline underline-offset-2 hover:bg-white/5"
          >
            {t('consent.actions.customize')}
          </button>
        </aside>
      )}

      {state.preferencesOpen && (
        <Suspense fallback={null}>
          <ConsentPreferencesModal state={state} theme={theme} />
        </Suspense>
      )}
    </>
  );
}

export default ConsentBanner;
