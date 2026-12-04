import React, { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Github, Linkedin, Instagram } from '../ui/Icons.jsx';
import { LocalizedLink } from '../ui/LocalizedLink.jsx';
import { getAdvertisingConsent, getServerAdvertisingConsent, openAdvertisingChoices, subscribeToAdvertisingConsent } from '../../utils/advertisingConsent.js';
import { openPreferences } from '../../utils/consentManager.js';
import { stripLocalePrefix } from '../../utils/i18nRouting.js';
import './Footer.css';

const PAGES = [
    ['/', 'nav.Home'],
    ['/about', 'nav.About'],
    ['/projects', 'nav.Projects'],
    ['/blog', 'nav.Blog'],
    ['/explore', 'nav.Explore'],
    ['/contact', 'nav.Contact'],
];

const SITE_INFORMATION = [
    ['/trust', 'footer.trust'],
    ['/privacy', 'footer.privacy'],
    ['/terms', 'footer.terms'],
];

const SOCIAL_LINKS = [
    ['GitHub', 'https://github.com/ParjadM', Github],
    ['LinkedIn', 'https://www.linkedin.com/in/parjadminooei', Linkedin],
    ['Instagram', 'https://www.instagram.com/parjad.m/', Instagram],
];

function AdvertisingChoices({ label }) {
    const consent = useSyncExternalStore(subscribeToAdvertisingConsent, getAdvertisingConsent, getServerAdvertisingConsent);
    if (consent === 'unavailable') return null;
    return <li><button type="button" onClick={openAdvertisingChoices} className="site-footer-choice">{label}</button></li>;
}

export const Footer = React.memo(function Footer() {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const currentPage = stripLocalePrefix(pathname).replace(/\/$/, '') || '/';

    const renderLink = ([path, label]) => (
        <li key={path}>
            <LocalizedLink to={path} aria-current={currentPage === path ? 'page' : undefined}>
                {t(label)}
            </LocalizedLink>
        </li>
    );

    return (
        <footer className="site-footer">
            <div className="site-footer-inner">
                <div className="site-footer-content">
                    <div className="site-footer-brand">
                        <LocalizedLink to="/">Parjad Minooei</LocalizedLink>
                        <p>{t('footer.desc')}</p>
                        <ul className="site-footer-socials" role="list">
                            {SOCIAL_LINKS.map(([name, url, Icon]) => (
                                <li key={name}>
                                    <a href={url} target="_blank" rel="noopener noreferrer">
                                        <Icon size={16} aria-hidden="true" />
                                        <span>{name}<span className="sr-only"> {t('footer.newTab')}</span></span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <nav className="site-footer-links" aria-label={t('footer.navigation')}>
                        <div>
                            <h2>{t('footer.pages')}</h2>
                            <ul className="site-footer-pages" role="list">{PAGES.map(renderLink)}</ul>
                        </div>
                        <div>
                            <h2>{t('footer.siteInformation')}</h2>
                            <ul role="list">
                                {SITE_INFORMATION.map(renderLink)}
                                <li>
                                    <button type="button" className="site-footer-choice" data-testid="footer-cookie-settings" onClick={openPreferences}>
                                        {t('footer.cookieSettings')}
                                    </button>
                                </li>
                                {import.meta.env.VITE_ADSENSE_ENABLED === 'true' && <AdvertisingChoices label={t('footer.adChoices')} />}
                            </ul>
                        </div>
                    </nav>
                </div>
                <p className="site-footer-copyright">{t('footer.rights', { year: new Date().getFullYear() })}</p>
            </div>
        </footer>
    );
});
