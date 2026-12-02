import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { getLocaleFromPath, localizePath } from '../../utils/i18nRouting.js';
import { hasConsent } from '../../utils/consentManager.js';

export const LanguageSwitcher = ({ onLanguageChange }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const current = getLocaleFromPath(location.pathname);

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className="language-switcher inline-flex items-center rounded-full bg-white/5 border border-white/10 p-0.5 text-xs font-semibold"
    >
      {['en', 'fr'].map(language => (
        <Link
          key={language}
          to={`${localizePath(location.pathname, language)}${location.search}${location.hash}`}
          replace
          lang={language}
          aria-label={`${language.toUpperCase()} — ${t(language === 'fr' ? 'language.french' : 'language.english')}`}
          aria-current={current === language ? 'page' : undefined}
          onClick={event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            if (current === language) {
              event.preventDefault();
              return;
            }
            if (hasConsent('preferences')) {
              try { localStorage.setItem('i18nextLng', language); } catch {}
            }
            onLanguageChange?.(t(language === 'fr' ? 'language.toastFr' : 'language.toastEn'));
          }}
          className={`inline-flex items-center justify-center px-2.5 py-1.5 min-h-[36px] min-w-[36px] rounded-full transition-colors ${
            current === language ? 'bg-white/20 text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          {language.toUpperCase()}
        </Link>
      ))}
    </div>
  );
};
