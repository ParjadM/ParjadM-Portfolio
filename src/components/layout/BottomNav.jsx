import React from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { openMobileMenu } from '../../utils/mobileMenuEvents.js';
import { LocalizedLink } from '../ui/LocalizedLink.jsx';
import { Mail, Menu } from '../ui/Icons.jsx';
import { stripLocalePrefix } from '../../utils/i18nRouting.js';
import { haptic } from '../../utils/haptics.js';

export const BottomNav = React.memo(function BottomNav() {
    const { t } = useTranslation();
    const location = useLocation();
    const path = stripLocalePrefix(location.pathname);

    const isActive = (itemPath) => {
        if (itemPath === '/explore') {
            return ['/explore', '/cli', '/os', '/algorithm-memorizer', '/intro', '/interview', '/tech-news'].some(
                (p) => path === p || path.startsWith(p + '/')
            );
        }
        return path === itemPath;
    };

    const navItems = [
        { name: t('nav.Home'), path: '/', icon: HomeIcon },
        { name: t('nav.Projects'), path: '/projects', icon: ProjectsIcon },
        { name: t('nav.Explore'), path: '/explore', icon: ExploreIcon },
        { name: t('nav.Contact'), path: '/contact', icon: Mail },
        { name: t('nav.Menu'), action: 'menu', icon: Menu },
    ];

    return (
        <nav className="mobile-dock lg:hidden" aria-label={t('a11y.shortcuts')}>
            <div className="mobile-dock-items">
                {navItems.map((item) => {
                    const active = item.action === 'menu' ? false : isActive(item.path);

                    if (item.action === 'menu') {
                        return (
                            <button
                                key="menu"
                                type="button"
                                onClick={() => { haptic(); openMobileMenu(); }}
                                className="mobile-dock-item"
                                aria-label={t('nav.Menu')}
                                aria-haspopup="dialog"
                            >
                                <item.icon aria-hidden="true" />
                                <span>{item.name}</span>
                            </button>
                        );
                    }

                    return (
                        <LocalizedLink
                            key={item.path}
                            to={item.path}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => haptic()}
                            className="mobile-dock-item"
                        >
                            <item.icon aria-hidden="true" />
                            <span>{item.name}</span>
                        </LocalizedLink>
                    );
                })}
            </div>
        </nav>
    );
});

const HomeIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
);

const ProjectsIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M2 7a2 2 0 0 1 2-2h3.5l2-2H16a2 2 0 0 1 2 2v1"/><path d="M2 13a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>
);

const ExploreIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
);
