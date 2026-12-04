import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusTrap } from '../utils/useFocusTrap.js';
import { getAccent } from '../utils/themeTokens.js';
import { TRACKER_INVENTORY } from '../utils/trackerInventory.js';
import {
  acceptAll,
  closePreferences,
  getPreferencesTrigger,
  rejectAll,
  savePreferences,
  withdrawConsent,
} from '../utils/consentManager.js';

const OPTIONAL_CATEGORIES = ['preferences', 'analytics', 'marketing'];

export function ConsentPreferencesModal({ state, theme = 'emerald' }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('fr') ? 'fr' : 'en';
  const accent = getAccent(theme);
  const dialogRef = useFocusTrap(true, closePreferences, getPreferencesTrigger());
  const [showInventory, setShowInventory] = useState(false);
  const [draft, setDraft] = useState({
    preferences: Boolean(state.categories?.preferences),
    analytics: Boolean(state.categories?.analytics),
    marketing: Boolean(state.categories?.marketing),
  });

  useEffect(() => {
    setDraft({
      preferences: Boolean(state.categories?.preferences),
      analytics: Boolean(state.categories?.analytics),
      marketing: Boolean(state.categories?.marketing),
    });
  }, [state.categories]);

  const toggleCategory = (key) => {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = () => {
    savePreferences({ necessary: true, ...draft });
  };

  const hasAnyGranted = Boolean(
    state.categories?.preferences || state.categories?.analytics || state.categories?.marketing,
  );

  return (
    <div
      data-testid="consent-modal-backdrop"
      style={{ zIndex: 140 }}
      className="fixed inset-0 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePreferences();
      }}
    >
      <div
        ref={dialogRef}
        data-testid="consent-preferences-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-modal-title"
        style={{
          maxHeight: '88vh',
          backgroundColor: 'var(--contrast-surface)',
          borderColor: 'var(--contrast-border)',
          color: 'var(--contrast-text)',
        }}
        className="w-full max-w-2xl overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="consent-modal-title" className="text-lg font-bold">
              {t('consent.modal.title')}
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--contrast-muted)' }}>
              {t('consent.modal.subtitle')}
            </p>
          </div>
          <button
            type="button"
            data-testid="consent-modal-close"
            onClick={closePreferences}
            aria-label={t('consent.modal.close')}
            style={{
              borderColor: 'var(--contrast-border)',
              color: 'var(--contrast-text)',
            }}
            className="min-h-11 min-w-11 shrink-0 rounded-lg border px-2.5 text-sm font-semibold hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        {state.gpcActive && (
          <p
            data-testid="consent-modal-gpc"
            className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs"
          >
            {t('consent.gpcNotice')}
          </p>
        )}

        <div className="mt-4 space-y-3">
          <div
            style={{ borderColor: 'var(--contrast-border)' }}
            className="rounded-xl border bg-white/[0.03] p-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">{t('consent.categories.necessary.title')}</h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--contrast-muted)' }}>
                  {t('consent.categories.necessary.description')}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold">
                {t('consent.categories.necessary.badge')}
              </span>
            </div>
          </div>

          {OPTIONAL_CATEGORIES.map((categoryKey) => {
            const enabled = draft[categoryKey];
            const switchId = `consent-toggle-${categoryKey}`;
            return (
              <div
                key={categoryKey}
                style={{ borderColor: 'var(--contrast-border)' }}
                className="rounded-xl border bg-white/[0.03] p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <label htmlFor={switchId} className="text-sm font-semibold cursor-pointer">
                      {t(`consent.categories.${categoryKey}.title`)}
                    </label>
                    <p id={`${switchId}-description`} className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--contrast-muted)' }}>
                      {t(`consent.categories.${categoryKey}.description`)}
                    </p>
                  </div>
                  <button
                    id={switchId}
                    type="button"
                    role="switch"
                    data-testid={`consent-toggle-${categoryKey}`}
                    aria-checked={enabled}
                    aria-label={t(`consent.categories.${categoryKey}.title`)}
                    aria-describedby={`${switchId}-description`}
                    onClick={() => toggleCategory(categoryKey)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                      enabled
                        ? 'border-emerald-400 bg-emerald-600'
                        : 'border-white/25 bg-slate-600/60'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <button
            type="button"
            data-testid="consent-inventory-toggle"
            onClick={() => setShowInventory((prev) => !prev)}
            aria-expanded={showInventory}
            aria-controls="consent-tracker-inventory"
            style={{ color: 'var(--contrast-accent)' }}
            className="min-h-11 text-start text-sm font-semibold underline underline-offset-2"
          >
            {showInventory ? t('consent.modal.hideInventory') : t('consent.modal.showInventory')} ({TRACKER_INVENTORY.length})
          </button>

            <ul
              id="consent-tracker-inventory"
              data-testid="consent-inventory-list"
              hidden={!showInventory}
              role="list"
              style={{ borderColor: 'var(--contrast-border)' }}
              className="mt-2.5 rounded-xl border bg-black/20 p-3 space-y-2.5 [overflow-wrap:anywhere]"
            >
              {TRACKER_INVENTORY.map((item) => (
                <li
                  key={item.name}
                  style={{ borderColor: 'var(--contrast-border)' }}
                  className="border-b pb-2 last:border-b-0 last:pb-0 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold">{item.name}</span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] uppercase tracking-wide">
                      {t(`consent.categories.${item.category}.title`)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--contrast-muted)' }}>
                    {item.provider} · {item.type} · {item.duration}
                  </p>
                  <p className="mt-0.5 text-[11px]">{item.purpose[locale] || item.purpose.en}</p>
                </li>
              ))}
            </ul>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--contrast-border)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="consent-modal-reject-all"
              onClick={rejectAll}
              style={{
                borderColor: 'var(--contrast-border)',
                color: 'var(--contrast-text)',
              }}
              className="min-h-11 rounded-xl border bg-white/5 px-3.5 py-2 text-sm font-semibold hover:bg-white/10"
            >
              {t('consent.actions.rejectAll')}
            </button>
            {(state.decided || hasAnyGranted) && (
              <button
                type="button"
                data-testid="consent-withdraw-btn"
                onClick={withdrawConsent}
                className="min-h-11 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-sm font-semibold hover:bg-rose-500/25"
              >
                {t('consent.actions.withdraw')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="consent-save-preferences"
              onClick={handleSave}
              style={{
                borderColor: 'var(--contrast-border)',
                color: 'var(--contrast-text)',
              }}
              className="min-h-11 rounded-xl border bg-white/10 px-3.5 py-2 text-sm font-semibold hover:bg-white/15"
            >
              {t('consent.actions.savePreferences')}
            </button>
            <button
              type="button"
              data-testid="consent-modal-accept-all"
              onClick={acceptAll}
              className={`theme-action min-h-11 rounded-xl px-3.5 py-2 text-sm font-semibold text-white shadow ${accent.btnPrimary}`}
            >
              {t('consent.actions.acceptAll')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ConsentPreferencesModal;
