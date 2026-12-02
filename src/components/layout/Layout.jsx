import React, { Suspense, lazy, useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation, Routes } from 'react-router-dom';
import { BackgroundBlobs } from '../ui/BackgroundBlobs.jsx';
import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';
import { BottomNav } from './BottomNav.jsx';
import { buildAppRouteElements } from './AppRoutes.jsx';
import { LocaleSync } from '../LocaleSync.jsx';
import { Toast } from '../ui/Toast.jsx';
import { OfflineBanner } from '../OfflineBanner.jsx';
import { NavigationEffects } from './NavigationEffects.jsx';
import { getOrCreateVisitorId } from '../../utils/algorithmMemorizer/visitorId.js';
import { getConsentState, getServerConsentState, subscribeConsent } from '../../utils/consentManager.js';
import { applyRecordedVisit } from '../../utils/useVisitorCount.js';

const CustomCursor = lazy(() => import('../CustomCursor.jsx').then((m) => ({ default: m.CustomCursor })));
const ChatbotLauncher = lazy(() => import('../ChatbotLauncher.jsx').then((m) => ({ default: m.ChatbotLauncher })));
const PwaInstallPrompt = lazy(() => import('../PwaInstallPrompt.jsx').then((m) => ({ default: m.PwaInstallPrompt })));
const PwaUpdatePrompt = lazy(() => import('../PwaUpdatePrompt.jsx').then((m) => ({ default: m.PwaUpdatePrompt })));
const ConsentBanner = lazy(() => import('../ConsentBanner.jsx'));

import { getAccent } from '../../utils/themeTokens.js';
import { getThemeConfig } from '../../utils/themeConfig.js';
import { useReducedMotion } from '../../utils/useReducedMotion.js';
import { isFullscreenPath, stripLocalePrefix } from '../../utils/i18nRouting.js';

export const Layout = ({ themeId, setThemeId, cursorThemeId, setCursorThemeId, toast, setToast }) => {
    const location = useLocation();
    const consentState = useSyncExternalStore(subscribeConsent, getConsentState, getServerConsentState);
    const analyticsAllowed = Boolean(consentState.categories?.analytics);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const themeConfig = getThemeConfig(themeId);
    const reducedMotion = useReducedMotion();
    const [staticBlobs, setStaticBlobs] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches
    );

    const isFullscreenRoute = isFullscreenPath(location?.pathname);

    const showLanguageToast = (message) => {
        setToast({ isVisible: true, message, type: 'success' });
    };

    useEffect(() => {
        const mq = window.matchMedia('(max-width: 1023px)');
        const onChange = (e) => setStaticBlobs(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        if (!analyticsAllowed) return
        try {
            const path = stripLocalePrefix(location?.pathname || '/')
            if (path.startsWith('/admin') || path === '/os' || path === '/cli') return
            const vid = getOrCreateVisitorId()
            if (!vid) return
            fetch('/api/metrics/visit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitorId: vid, path })
            }).then(async (response) => {
                if (response.ok) applyRecordedVisit(await response.json())
            }).catch(() => {})
        } catch {}
    }, [location?.pathname, analyticsAllowed])

    // Manual SEO moved to SEO.jsx component on individual pages

    return (
        <div data-theme={themeId} style={{ '--site-accent': getAccent(themeConfig.accentPrefix).hex }} className={`site-shell relative min-h-screen overflow-x-hidden font-sans transition-colors duration-500 ${
            themeConfig.backgroundClass
        } ${!themeConfig.isDark ? 'light-mode text-gray-900' : 'text-white'} ${themeConfig.isTerminal ? 'terminal-mode' : ''}`}>
            <LocaleSync />

            <BackgroundBlobs theme={themeConfig.accentPrefix} darkMode={themeConfig.isDark} customBlobClasses={themeConfig.blobClasses} reducedMotion={reducedMotion} staticOnMobile={staticBlobs} />
            <Suspense fallback={null}>
                <CustomCursor
                    theme={themeConfig.accentPrefix}
                    darkMode={themeConfig.isDark}
                    reducedMotion={reducedMotion}
                    cursorStyle={cursorThemeId}
                />
            </Suspense>
            
            {!isFullscreenRoute && (
                <Header 
                    setThemeId={setThemeId} 
                    currentThemeId={themeId}
                    setCursorThemeId={setCursorThemeId}
                    currentCursorThemeId={cursorThemeId}
                    theme={themeConfig.accentPrefix} 
                    darkMode={themeConfig.isDark} 
                    isMobileMenuOpen={isMobileMenuOpen}
                    setIsMobileMenuOpen={setIsMobileMenuOpen}
                    onLanguageChange={showLanguageToast}
                />
            )}
            
            <main id="main-content" role="main" tabIndex={-1} className={`relative z-10 transition-all duration-500 ${!isFullscreenRoute ? 'responsive-content pt-[4.75rem] sm:pt-20 md:pt-24 pb-28 lg:pb-0' : ''}`}>
                <Routes location={location} key={location.pathname}>
                    {buildAppRouteElements(themeConfig.accentPrefix)}
                </Routes>
            </main>

            {/* Footer */}
            {!isFullscreenRoute && <Footer theme={themeConfig.accentPrefix} />}
            
            {/* Mobile Bottom Navigation */}
            {!isFullscreenRoute && <BottomNav />}
            
            {/* AI Chatbot */}
            {!isFullscreenRoute && (
                <Suspense fallback={null}>
                    <ChatbotLauncher theme={themeConfig.accentPrefix} />
                </Suspense>
            )}
            
            <NavigationEffects />
            <OfflineBanner />
            <Suspense fallback={null}>
                <PwaInstallPrompt theme={themeConfig.accentPrefix} />
                <PwaUpdatePrompt theme={themeConfig.accentPrefix} />
                <ConsentBanner theme={themeId} />
            </Suspense>

            {/* Toast Notifications */}
            <Toast 
                isVisible={toast.isVisible} 
                message={toast.message} 
                type={toast.type} 
                onClose={() => setToast({ ...toast, isVisible: false })} 
            />
        </div>
    );
};

