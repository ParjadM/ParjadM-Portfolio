import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getRouteMeta } from '../../config/publicRoutes.js';
import { isFullscreenPath, stripLocalePrefix } from '../../utils/i18nRouting.js';

const scrollPositions = new Map();

function focusHashTarget(hash) {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // A literal percent sign is valid in an element ID.
  }
  const el = document.getElementById(id);
  if (!el) return false;
  if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.scrollIntoView({ block: 'start' });
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
  return true;
}

function focusMain() {
  const main = document.getElementById('main-content');
  if (!main) return;
  try {
    main.focus({ preventScroll: true });
  } catch {
    main.focus();
  }
}

function runAfterLazyPaint(restore, fallback) {
  // Lazy routes can mount after the navigation. Stop retrying as soon as
  // the destination is ready or the visitor starts interacting with it.
  const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
  const tryRestore = () => {
    if (restore()) cancel();
  };
  const frame = requestAnimationFrame(tryRestore);
  const timers = [
    setTimeout(tryRestore, 50),
    setTimeout(tryRestore, 200),
    setTimeout(() => {
      if (!restore()) fallback?.();
      cancel();
    }, 500),
  ];
  function cancel() {
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    events.forEach(event => window.removeEventListener(event, cancel, true));
  }
  events.forEach(event => window.addEventListener(event, cancel, { capture: true, passive: true }));
  return cancel;
}

/**
 * Restores focus/scroll after client-side navigations and announces the new page title.
 */
export function NavigationEffects() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { i18n } = useTranslation();
  const [announcement, setAnnouncement] = useState('');
  const previousLocation = useRef(location);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Continuously remember scroll for the current history entry (back/forward restore).
  useEffect(() => {
    const key = location.key || location.pathname;
    const onScroll = () => {
      scrollPositions.set(key, window.scrollY || window.pageYOffset || 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.key, location.pathname]);

  useEffect(() => {
    const pathname = location.pathname;
    const hash = location.hash;
    const key = location.key || pathname;
    const stripped = stripLocalePrefix(pathname) || '/';
    const fullscreen = isFullscreenPath(pathname);
    const prev = previousLocation.current;
    previousLocation.current = location;
    if (prev === location) {
      if (hash) {
        return runAfterLazyPaint(() => focusHashTarget(hash));
      }
      return undefined;
    }

    const localeOnly = stripLocalePrefix(prev.pathname) === stripped && prev.pathname !== pathname;
    if (localeOnly && !hash) {
      return undefined;
    }

    const routeMeta = getRouteMeta(stripped);
    const title = routeMeta?.titleKey
      ? i18n.t(routeMeta.titleKey)
      : (document.title || stripped);
    setAnnouncement(i18n.t('a11y.routeAnnouncement', { title }));

    if (navigationType === 'POP') {
      const y = scrollPositions.get(key) ?? 0;
      const restoreScroll = () => {
        window.scrollTo(0, y);
        return Math.abs(window.scrollY - y) < 1;
      };
      return hash ? runAfterLazyPaint(() => focusHashTarget(hash), restoreScroll)
        : runAfterLazyPaint(restoreScroll);
    }

    const moveToMain = () => {
      window.scrollTo(0, 0);
      focusMain();
      return true;
    };
    if (hash) {
      return runAfterLazyPaint(() => focusHashTarget(hash), fullscreen ? undefined : moveToMain);
    }
    if (!fullscreen && prev.pathname !== pathname) {
      return runAfterLazyPaint(moveToMain);
    }
    return undefined;
  }, [location, navigationType, i18n]);

  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  );
}

/** Test helper — clear remembered scroll positions between cases. */
export function __resetNavigationScrollMemory() {
  scrollPositions.clear();
}
