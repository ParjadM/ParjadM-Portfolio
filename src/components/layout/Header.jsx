import React, { useCallback, useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Palette, Menu } from '../ui/Icons.jsx';
import { Monitor, Newspaper, Film, Terminal, MessageSquare, Activity, Shield, ChevronDown, ChevronRight, X } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard.jsx';
import Logo from '../../Images/Logo.webp';
import {
    THEMES,
    THEME_TIME_ZONE_LABEL,
    formatDurationHoursMinutes,
    getDailyDefaultThemeId,
    getNextDailyDefaultThemeId,
    msUntilNextEstMidnight,
} from '../../utils/themeConfig.js';
import { CURSOR_THEMES } from '../../utils/cursorThemeConfig.js';
import { getAccent } from '../../utils/themeTokens.js';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../ui/LanguageSwitcher.jsx';
import { LocalizedLink } from '../ui/LocalizedLink.jsx';
import { MOBILE_MENU_OPEN } from '../../utils/mobileMenuEvents.js';
import { stripLocalePrefix } from '../../utils/i18nRouting.js';
import { useSwipeDown } from '../../utils/useSwipeDown.js';
import { useFocusTrap } from '../../utils/useFocusTrap.js';
import { useVisitorCount } from '../../utils/useVisitorCount.js';
import { useMenuPopover } from '../../utils/useMenuPopover.js';
import './ResponsiveNavigation.css';

const THEME_SWATCHES = {
    'emerald-dark': ['#091014', '#34d399'],
    'emerald-light': ['#f8fafc', '#059669'],
    'crimson-dark': ['#120c10', '#fb7185'],
    'ocean-dark': ['#080e1a', '#60a5fa'],
    'terminal': ['#040806', '#4ade80'],
};

export const Header = ({ setThemeId, currentThemeId, setCursorThemeId, currentCursorThemeId, theme, darkMode = true, isMobileMenuOpen, setIsMobileMenuOpen, onLanguageChange }) => {
    const accent = getAccent(theme);
    const { t } = useTranslation();
    const [themeCountdown, setThemeCountdown] = useState(() => formatDurationHoursMinutes(msUntilNextEstMidnight()));
    const [dailyDefaultThemeId, setDailyDefaultThemeId] = useState(() => getDailyDefaultThemeId());
    const [nextDailyThemeId, setNextDailyThemeId] = useState(() => getNextDailyDefaultThemeId());
    const [isPaletteOpen, setIsPaletteOpen] = useState(false);
    const [paletteRect, setPaletteRect] = useState(null);
    const paletteTriggerRef = useRef(null);
    const mobilePaletteTriggerRef = useRef(null);
    const activePaletteTriggerRef = useRef(null);
    const [isMoreOpen, setIsMoreOpen] = useState(false);
    const [moreRect, setMoreRect] = useState(null);
    const moreTriggerRef = useRef(null);
    const navLinksRef = useRef(null);
    const [navIndicator, setNavIndicator] = useState(null);
    const visitors = useVisitorCount();
    const location = useLocation();
    const navItems = [
        { name: t('nav.Home'), path: '/' },
        { name: t('nav.About'), path: '/about' },
        { name: t('nav.Projects'), path: '/projects' },
        { name: t('nav.Blog'), path: '/blog' },
        { name: t('nav.Contact'), path: '/contact' }
    ];

    const handleNavClick = () => {
        if (setIsMobileMenuOpen) setIsMobileMenuOpen(false);
    };

    const showMobileMenu = useCallback(() => {
        setIsPaletteOpen(false);
        setIsMoreOpen(false);
        setIsMobileMenuOpen?.(true);
    }, [setIsMobileMenuOpen]);

    const menuScrollRef = useRef(null);
    const menuSwipeHandlers = useSwipeDown(() => setIsMobileMenuOpen?.(false), 80, menuScrollRef);
    const menuTrapRef = useFocusTrap(isMobileMenuOpen, () => setIsMobileMenuOpen?.(false));

    const isActive = (path) => stripLocalePrefix(location.pathname) === path;

    const MORE_ITEMS = [
        { name: t('more.os'), path: '/os', icon: <Monitor className="w-4 h-4" />, description: t('more.osDesc') },
        { name: t('more.techNews'), path: '/tech-news', icon: <Newspaper className="w-4 h-4" />, description: t('more.techNewsDesc') },
        { name: t('more.intro'), path: '/intro', icon: <Film className="w-4 h-4" />, description: t('more.introDesc') },
        { name: t('more.cli'), path: '/cli', icon: <Terminal className="w-4 h-4" />, description: t('more.cliDesc') },
        { name: t('more.interview'), path: '/interview', icon: <MessageSquare className="w-4 h-4" />, description: t('more.interviewDesc') },
        { name: t('nav.Stats'), path: '/stats', icon: <Activity className="w-4 h-4" />, description: t('more.statsDesc') },
        { name: t('nav.Trust'), path: '/trust', icon: <Shield className="w-4 h-4" />, description: t('more.trustDesc') }
    ];
    const isMoreActive = MORE_ITEMS.some((item) => isActive(item.path));

    useEffect(() => {
        const syncDailyThemeMeta = () => {
            setThemeCountdown(formatDurationHoursMinutes(msUntilNextEstMidnight()));
            setDailyDefaultThemeId(getDailyDefaultThemeId());
            setNextDailyThemeId(getNextDailyDefaultThemeId());
        };

        syncDailyThemeMeta();
        const intervalId = window.setInterval(() => {
            if (document.visibilityState === 'visible') syncDailyThemeMeta();
        }, 60_000);
        const onVisible = () => {
            if (document.visibilityState === 'visible') syncDailyThemeMeta();
        };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', syncDailyThemeMeta);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', syncDailyThemeMeta);
        };
    }, []);

    const paletteTriggers = useMemo(
        () => [paletteTriggerRef, mobilePaletteTriggerRef],
        [],
    );

    const moreTriggers = useMemo(() => [moreTriggerRef], []);

    const {
        menuId: paletteMenuId,
        menuRef: paletteDropdownRef,
    } = useMenuPopover({
        open: isPaletteOpen,
        onClose: () => setIsPaletteOpen(false),
        triggerRefs: paletteTriggers,
    });

    const {
        menuId: moreMenuId,
        menuRef: moreMenuRef,
    } = useMenuPopover({
        open: isMoreOpen,
        onClose: () => setIsMoreOpen(false),
        triggerRefs: moreTriggers,
    });

    const getPaletteTriggerEl = () => {
        const isVisible = (el) => {
            if (!el) return false;
            const { width, height } = el.getBoundingClientRect();
            return width > 0 && height > 0;
        };
        const active = activePaletteTriggerRef.current?.current;
        if (isVisible(active)) return active;
        if (isVisible(mobilePaletteTriggerRef.current)) return mobilePaletteTriggerRef.current;
        if (isVisible(paletteTriggerRef.current)) return paletteTriggerRef.current;
        return active || mobilePaletteTriggerRef.current || paletteTriggerRef.current;
    };

    const updatePaletteRect = () => {
        const trigger = getPaletteTriggerEl();
        if (!trigger) return;
        const rect = trigger.getBoundingClientRect();
        const w = 240;
        const margin = 8;
        const left = Math.max(margin, Math.min(rect.right - w, window.innerWidth - w - margin));
        setPaletteRect({ top: rect.bottom + margin, left });
    };

    const updateMoreRect = () => {
        const trigger = moreTriggerRef.current;
        if (!trigger) return;
        const rect = trigger.getBoundingClientRect();
        setMoreRect({ top: rect.bottom + 8, left: rect.left });
    };

    const openPalette = (triggerRef) => {
        activePaletteTriggerRef.current = triggerRef;
        setIsMoreOpen(false);
        setIsPaletteOpen((open) => {
            const next = !open;
            if (next) {
                // Position synchronously so the portal exists before menu focus runs.
                const trigger = triggerRef?.current || getPaletteTriggerEl();
                if (trigger) {
                    const rect = trigger.getBoundingClientRect();
                    const w = 240;
                    const margin = 8;
                    const left = Math.max(margin, Math.min(rect.right - w, window.innerWidth - w - margin));
                    setPaletteRect({ top: rect.bottom + margin, left });
                }
            }
            return next;
        });
    };

    const openMore = () => {
        setIsPaletteOpen(false);
        setIsMoreOpen((open) => {
            const next = !open;
            if (next && moreTriggerRef.current) {
                const rect = moreTriggerRef.current.getBoundingClientRect();
                setMoreRect({ top: rect.bottom + 8, left: rect.left });
            }
            return next;
        });
    };

    useLayoutEffect(() => {
        if (!isPaletteOpen || typeof window === 'undefined') {
            setPaletteRect(null);
            return undefined;
        }
        updatePaletteRect();
        window.addEventListener('resize', updatePaletteRect);
        window.addEventListener('scroll', updatePaletteRect, true);
        return () => {
            window.removeEventListener('resize', updatePaletteRect);
            window.removeEventListener('scroll', updatePaletteRect, true);
        };
    }, [isPaletteOpen]);

    useLayoutEffect(() => {
        if (!isMoreOpen || typeof window === 'undefined') {
            setMoreRect(null);
            return undefined;
        }
        updateMoreRect();
        window.addEventListener('resize', updateMoreRect);
        window.addEventListener('scroll', updateMoreRect, true);
        return () => {
            window.removeEventListener('resize', updateMoreRect);
            window.removeEventListener('scroll', updateMoreRect, true);
        };
    }, [isMoreOpen]);

    // Sliding indicator that follows the active desktop nav link.
    useEffect(() => {
        const update = () => {
            const container = navLinksRef.current;
            if (!container) return;
            const active = container.querySelector('a[aria-current="page"], [data-more-active="true"]');
            if (!active) {
                setNavIndicator(null);
                return;
            }
            setNavIndicator({ left: active.offsetLeft, width: active.offsetWidth });
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, [location.pathname, t]);

    useEffect(() => {
        window.addEventListener(MOBILE_MENU_OPEN, showMobileMenu);
        return () => window.removeEventListener(MOBILE_MENU_OPEN, showMobileMenu);
    }, [showMobileMenu]);

    useEffect(() => {
        if (!isMobileMenuOpen) return undefined;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const desktop = window.matchMedia('(min-width: 1024px)');
        const closeOnDesktop = (event) => {
            if (event.matches) setIsMobileMenuOpen?.(false);
        };
        desktop.addEventListener('change', closeOnDesktop);
        return () => {
            document.body.style.overflow = prev;
            desktop.removeEventListener('change', closeOnDesktop);
        };
    }, [isMobileMenuOpen, setIsMobileMenuOpen]);

    // Close popovers on route changes.
    useEffect(() => {
        setIsPaletteOpen(false);
        setIsMoreOpen(false);
        setIsMobileMenuOpen?.(false);
    }, [location.pathname, setIsMobileMenuOpen]);

    const popoverThemeClass = `theme-popover ${darkMode ? (currentThemeId === 'terminal' ? 'terminal-mode' : '') : 'light-mode'}`;

    const paletteEl = isPaletteOpen && paletteRect && typeof document !== 'undefined' && createPortal(
        <div
            ref={paletteDropdownRef}
            id={paletteMenuId}
            role="menu"
            aria-label={t('a11y.themeMenu')}
            data-theme={currentThemeId}
            className={`${popoverThemeClass} fixed z-[9999] w-60 rounded-xl border shadow-2xl overflow-y-auto overscroll-contain`}
            style={{ top: paletteRect.top, left: paletteRect.left, maxHeight: `calc(100dvh - ${paletteRect.top + 8}px)` }}
        >
            <div role="group" aria-label={t('a11y.themes')}>
                <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">{t('a11y.themes')}</div>
                <div className="px-3 pb-2 text-[11px] text-gray-400 tabular-nums">
                    {t('a11y.themeDefaultCountdown', { time: themeCountdown, tz: THEME_TIME_ZONE_LABEL })}
                </div>
                {Object.values(THEMES).map((themeOption) => {
                    const isSelected = currentThemeId === themeOption.id;
                    const isToday = themeOption.id === dailyDefaultThemeId;
                    const isNext = themeOption.id === nextDailyThemeId;
                    const [bgColor, accentColor] = THEME_SWATCHES[themeOption.id] || ['#0f172a', '#34d399'];
                    return (
                    <button
                        key={themeOption.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                            setThemeId(themeOption.id);
                            setIsPaletteOpen(false);
                        }}
                        className={`compact-palette-option w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between gap-2 ${
                            isSelected
                                ? accent.menuActive
                                : isNext
                                  ? `text-gray-100 bg-white/5 border-l-2 ${accent.borderSolid}`
                                  : 'text-gray-300 hover:bg-white/10'
                        }`}
                    >
                        <span className="flex items-center gap-2.5 min-w-0">
                            <span
                                aria-hidden="true"
                                className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                                style={{ background: `linear-gradient(135deg, ${bgColor} 50%, ${accentColor} 50%)` }}
                            />
                            <span className="min-w-0 truncate">{themeOption.name}</span>
                        </span>
                        {isNext ? (
                            <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wider ${accent.text}`}>
                                {t('a11y.themeNextBadge')}
                            </span>
                        ) : isToday ? (
                            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                {t('a11y.themeTodayBadge')}
                            </span>
                        ) : null}
                    </button>
                    );
                })}
            </div>
            <div role="group" aria-label={t('a11y.cursorThemes')}>
                <div className="border-t border-white/10 mt-1 px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {t('a11y.cursorThemes')}
                </div>
                {Object.values(CURSOR_THEMES).map((cursorOption) => (
                    <button
                        key={cursorOption.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={currentCursorThemeId === cursorOption.id}
                        onClick={() => {
                            setCursorThemeId(cursorOption.id);
                            setIsPaletteOpen(false);
                        }}
                        className={`compact-palette-option w-full text-left px-4 py-2 text-sm transition-colors flex items-center gap-2 ${currentCursorThemeId === cursorOption.id ? accent.menuActive : 'text-gray-300 hover:bg-white/10'}`}
                    >
                        <span className={`cursor-glyph cursor-glyph--${cursorOption.id}`} aria-hidden="true" />
                        <span className="min-w-0 truncate">{t(cursorOption.nameKey)}</span>
                    </button>
                ))}
            </div>
        </div>,
        document.body
    );

    const moreEl = typeof document !== 'undefined' && isMoreOpen && moreRect && createPortal(
        <div
            ref={moreMenuRef}
            id={moreMenuId}
            role="menu"
            aria-label={t('a11y.moreMenu')}
            data-theme={currentThemeId}
            className={`${popoverThemeClass} dropdown-pop fixed z-[9999] w-64 rounded-2xl backdrop-blur-xl border shadow-2xl overflow-y-auto overscroll-contain p-2 flex flex-col gap-1`}
            style={{ top: moreRect.top, left: moreRect.left, maxHeight: `calc(100dvh - ${moreRect.top + 8}px)` }}
        >
            {MORE_ITEMS.map((item) => {
                const active = isActive(item.path);
                return (
                <LocalizedLink
                    key={item.path}
                    to={item.path}
                    role="menuitem"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setIsMoreOpen(false)}
                    className={`flex items-start gap-3 p-2.5 rounded-xl transition-colors group ${active ? accent.menuActiveBorder : 'hover:bg-white/10'}`}
                >
                    <div className={`mt-0.5 p-2 rounded-lg transition-colors ${active ? `${accent.bgSoft} ${accent.text300}` : 'bg-white/5 text-gray-400 group-hover:text-white group-hover:bg-white/20'}`}>
                        {item.icon}
                    </div>
                    <div className="flex flex-col">
                        <span className={`text-sm font-semibold transition-colors ${active ? accent.text300 : 'text-gray-200 group-hover:text-white'}`}>{item.name}</span>
                        <span className="text-[10px] text-gray-300 group-hover:text-white transition-colors">{item.description}</span>
                    </div>
                </LocalizedLink>
                );
            })}
        </div>,
        document.body
    );

    return (
        <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
            <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-black focus:text-white focus:px-3 focus:py-2 focus:rounded">
                {t('a11y.skipToContent')}
            </a>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex container mx-auto px-6 py-4 justify-between items-center" aria-label={t('a11y.primaryNavigation')}>
                <LocalizedLink to="/" className="text-2xl font-bold text-white tracking-wider inline-flex items-center transition-transform hover:scale-105">
                    <img src={Logo} width="216" height="216" alt={`Parjad Minooei — ${t('nav.Home')}`} className="h-[4.5rem] w-auto drop-shadow-lg" />
                </LocalizedLink>

                <GlassCard className="!rounded-full border border-white/10 shadow-lg backdrop-blur-md" theme={theme}>
                    <div className="flex items-center px-2 py-1.5">
                        <div ref={navLinksRef} className="relative flex items-center space-x-1 pr-4 border-r border-white/10">
                            {navIndicator && (
                                <span
                                    aria-hidden="true"
                                    className={`absolute top-1/2 -translate-y-1/2 h-9 rounded-full transition-all duration-300 ease-out pointer-events-none ${accent.navIndicator}`}
                                    style={{ left: navIndicator.left, width: navIndicator.width }}
                                />
                            )}
                            {navItems.map(item => {
                                const isItemActive = isActive(item.path);
                                return (
                                    <LocalizedLink
                                        key={item.name}
                                        to={item.path}
                                        className={`relative z-10 px-3 xl:px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-300 border border-transparent ${
                                            isItemActive
                                            ? accent.navActiveText
                                            : 'text-gray-300 hover:text-white hover:bg-white/10'
                                        }`}
                                        aria-current={isItemActive ? 'page' : undefined}
                                    >
                                        {item.name}
                                    </LocalizedLink>
                                );
                            })}
                            <div className="relative">
                                <button
                                    ref={moreTriggerRef}
                                    type="button"
                                    onClick={openMore}
                                    data-more-active={isMoreActive ? 'true' : undefined}
                                    className={`relative z-10 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 border border-transparent ${isMoreOpen ? 'bg-white/10 text-white shadow-inner' : isMoreActive ? accent.navActiveText : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
                                    aria-haspopup="menu"
                                    aria-expanded={isMoreOpen}
                                    aria-controls={isMoreOpen ? moreMenuId : undefined}
                                    aria-label={t('a11y.moreMenu')}
                                >
                                    <span>{t('nav.More')}</span>
                                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ${isMoreOpen ? 'rotate-180 text-white' : 'text-gray-400'}`} aria-hidden="true" />
                                </button>
                                {moreEl}
                            </div>
                        </div>

                        <div className="flex items-center pl-4 space-x-3">
                            {visitors !== null && (
                                <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/5 shadow-inner" title={t('a11y.uniqueVisitors')}>
                                    <div className={`w-2 h-2 rounded-full animate-pulse ${accent.bgDot}`}></div>
                                    <span className="text-gray-300 text-xs font-semibold tracking-wide whitespace-nowrap">
                                        {t('nav.Visitors', { count: visitors })}
                                    </span>
                                </div>
                            )}

                            <LanguageSwitcher onLanguageChange={onLanguageChange} />

                            <div className="relative">
                                <button
                                    ref={paletteTriggerRef}
                                    type="button"
                                    onClick={() => openPalette(paletteTriggerRef)}
                                    className="p-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/20 transition-all duration-300"
                                    aria-label={t('a11y.themeMenu')}
                                    aria-haspopup="menu"
                                    aria-expanded={isPaletteOpen}
                                    aria-controls={isPaletteOpen ? paletteMenuId : undefined}
                                >
                                    <Palette className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </div>
                </GlassCard>
            </nav>

            {/* Mobile & Tablet Navigation (< lg) */}
            <nav className="mobile-header lg:hidden" aria-label={t('a11y.primaryNavigation')}>
                <GlassCard className="mobile-header-panel !rounded-full" theme={theme}>
                    <div className="flex justify-between items-center gap-2">
                        <LocalizedLink to="/" className="mobile-header-brand">
                            <img src={Logo} width="216" height="216" alt={`Parjad Minooei — ${t('nav.Home')}`} />
                        </LocalizedLink>

                        <ul className="mobile-header-links hidden md:flex items-center gap-1">
                            {navItems.map((item) => (
                                <li key={item.path}>
                                    <LocalizedLink to={item.path} aria-current={isActive(item.path) ? 'page' : undefined}>
                                        {item.name}
                                    </LocalizedLink>
                                </li>
                            ))}
                        </ul>

                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                            <LanguageSwitcher onLanguageChange={onLanguageChange} />
                            <button
                                ref={mobilePaletteTriggerRef}
                                type="button"
                                onClick={() => openPalette(mobilePaletteTriggerRef)}
                                className="mobile-header-control"
                                aria-label={t('a11y.themeMenu')}
                                aria-haspopup="menu"
                                aria-expanded={isPaletteOpen}
                                aria-controls={isPaletteOpen ? paletteMenuId : undefined}
                            >
                                <Palette className="size-5" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={showMobileMenu}
                                className="mobile-header-control mobile-header-menu"
                                aria-label={t('a11y.openMenu')}
                                aria-expanded={isMobileMenuOpen}
                                aria-haspopup="dialog"
                                aria-controls={isMobileMenuOpen ? 'site-navigation-dialog' : undefined}
                            >
                                <Menu className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </GlassCard>

                {isMobileMenuOpen && typeof document !== 'undefined' && createPortal(
                    <div
                        ref={menuTrapRef}
                        id="site-navigation-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="site-navigation-title"
                        className="site-menu-overlay"
                        onClick={(event) => {
                            if (event.target === event.currentTarget) handleNavClick();
                        }}
                        {...menuSwipeHandlers}
                    >
                        <div className={`site-menu ${popoverThemeClass}`} data-theme={currentThemeId}>
                            <div className="site-menu-toolbar">
                                <h2 id="site-navigation-title">{t('a11y.siteMenu')}</h2>
                                <button
                                    type="button"
                                    onClick={handleNavClick}
                                    className="mobile-header-control"
                                    aria-label={t('a11y.closeMenu')}
                                >
                                    <X className="size-5" aria-hidden="true" />
                                </button>
                            </div>

                            <div ref={menuScrollRef} className="mobile-menu-scroll">
                                <div className="site-menu-grid">
                                    {[...navItems, { name: t('nav.Explore'), path: '/explore' }].map((item) => (
                                        <LocalizedLink
                                            key={item.path}
                                            to={item.path}
                                            onClick={handleNavClick}
                                            aria-current={isActive(item.path) ? 'page' : undefined}
                                            className="menu-primary-link"
                                        >
                                            {item.name}
                                            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                                        </LocalizedLink>
                                    ))}
                                </div>

                                <div className="site-menu-grid site-menu-more">
                                    {MORE_ITEMS.map((item) => (
                                        <LocalizedLink
                                            key={item.path}
                                            to={item.path}
                                            onClick={handleNavClick}
                                            aria-current={isActive(item.path) ? 'page' : undefined}
                                            className="menu-secondary-link"
                                        >
                                            <span className="site-menu-link-icon" aria-hidden="true">{item.icon}</span>
                                            <span>{item.name}</span>
                                        </LocalizedLink>
                                    ))}
                                </div>

                                {visitors !== null && (
                                    <div className="site-menu-visitors flex items-center gap-2">
                                        <div className={`size-2 rounded-full ${accent.bgDot}`} aria-hidden="true" />
                                        <span>{t('nav.Visitors', { count: visitors })}</span>
                                    </div>
                                )}

                                <div className="site-menu-settings">
                                    <div>
                                        <h3>{t('a11y.themes')}</h3>
                                        <p>{t('a11y.themeDefaultCountdown', { time: themeCountdown, tz: THEME_TIME_ZONE_LABEL })}</p>
                                        <div className="site-menu-grid site-menu-options">
                                            {Object.values(THEMES).map((themeOption) => {
                                                const isSelected = currentThemeId === themeOption.id;
                                                const isToday = themeOption.id === dailyDefaultThemeId;
                                                const isNext = themeOption.id === nextDailyThemeId;
                                                const [bgColor, accentColor] = THEME_SWATCHES[themeOption.id] || ['#0f172a', '#34d399'];
                                                return (
                                                    <button
                                                        key={themeOption.id}
                                                        type="button"
                                                        aria-pressed={isSelected}
                                                        onClick={() => {
                                                            setThemeId(themeOption.id);
                                                            handleNavClick();
                                                        }}
                                                        className="site-menu-option"
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className="size-2.5 shrink-0 rounded-full border border-current/25"
                                                            style={{ background: `linear-gradient(135deg, ${bgColor} 50%, ${accentColor} 50%)` }}
                                                        />
                                                        <span>{themeOption.name}</span>
                                                        {(isNext || isToday) && (
                                                            <span className="site-menu-badge">
                                                                {t(isNext ? 'a11y.themeNextBadge' : 'a11y.themeTodayBadge')}
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <h3>{t('a11y.cursorThemes')}</h3>
                                        <div className="site-menu-grid site-menu-options">
                                            {Object.values(CURSOR_THEMES).map((cursorOption) => (
                                                <button
                                                    key={cursorOption.id}
                                                    type="button"
                                                    aria-pressed={currentCursorThemeId === cursorOption.id}
                                                    onClick={() => {
                                                        setCursorThemeId(cursorOption.id);
                                                        handleNavClick();
                                                    }}
                                                    className="site-menu-option"
                                                >
                                                    <span className={`cursor-glyph cursor-glyph--${cursorOption.id}`} aria-hidden="true" />
                                                    <span>{t(cursorOption.nameKey)}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </nav>

            {paletteEl}
        </header>
    );
};
