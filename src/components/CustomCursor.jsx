import React, { useEffect, useLayoutEffect, useRef, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { getAccent } from '../utils/themeTokens.js';
import { getCursorTheme, isCustomCursorEnabled } from '../utils/cursorThemeConfig.js';

export const CustomCursor = ({
  theme,
  darkMode = true,
  reducedMotion = false,
  cursorStyle = 'accent',
}) => {
  const accent = getAccent(theme);
  const cursorTheme = getCursorTheme(cursorStyle);
  const cursorAccent = !darkMode ? '#059669' : theme === 'green' ? '#4ade80' : accent.hex;
  const rootRef = useRef(null);
  const rafRef = useRef(null);
  const positionRef = useRef(null);
  const hoveringRef = useRef(false);
  const pressingRef = useRef(false);
  const textTargetRef = useRef(false);
  const visibleRef = useRef(false);
  const cursorStyleRef = useRef(cursorStyle);
  cursorStyleRef.current = cursorStyle;

  const [finePointer, setFinePointer] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)');
    const change = () => setFinePointer(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const customEnabled = finePointer && isCustomCursorEnabled(cursorStyle);

  const applyPosition = useCallback(() => {
    rafRef.current = null;
    const node = rootRef.current;
    if (!node) return;

    if (positionRef.current) {
      node.style.transform = `translate3d(${positionRef.current.x}px, ${positionRef.current.y}px, 0)`;
    }
    node.style.opacity = visibleRef.current && !textTargetRef.current ? '1' : '0';
    node.dataset.style = cursorStyleRef.current;
    node.dataset.hover = hoveringRef.current ? 'true' : 'false';
    node.dataset.press = pressingRef.current ? 'true' : 'false';
  }, []);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(applyPosition);
  }, [applyPosition]);

  const syncCursor = useCallback(() => {
    visibleRef.current = Boolean(positionRef.current);
    pressingRef.current = false;
    scheduleUpdate();
  }, [scheduleUpdate]);

  useEffect(() => {
    if (reducedMotion || !customEnabled) {
      document.body.classList.remove('custom-cursor-active');
      return undefined;
    }

    document.body.classList.add('custom-cursor-active');
    return () => document.body.classList.remove('custom-cursor-active');
  }, [reducedMotion, customEnabled]);

  useEffect(() => {
    if (reducedMotion || !customEnabled) return undefined;

    const isClickableTarget = (target) => target instanceof Element && Boolean(
      target.closest('a, button, summary, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="tab"], label[for], .cursor-pointer'),
    );

    const isTextOrDialogTarget = (target) => target instanceof Element && Boolean(
      target.closest('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]), textarea, select, [contenteditable="true"], .cm-editor, dialog'),
    );

    const onPointerMove = (e) => {
      positionRef.current = { x: e.clientX, y: e.clientY };
      visibleRef.current = e.clientX >= 0 && e.clientY >= 0 && e.clientX <= window.innerWidth && e.clientY <= window.innerHeight;
      hoveringRef.current = isClickableTarget(e.target);
      textTargetRef.current = isTextOrDialogTarget(e.target);
      scheduleUpdate();
    };

    const onPointerDown = (e) => {
      positionRef.current = { x: e.clientX, y: e.clientY };
      pressingRef.current = true;
      visibleRef.current = true;
      textTargetRef.current = isTextOrDialogTarget(e.target);
      scheduleUpdate();
    };

    const onPointerUp = () => {
      pressingRef.current = false;
      visibleRef.current = Boolean(positionRef.current);
      scheduleUpdate();
    };

    const onPointerLeave = () => {
      visibleRef.current = false;
      pressingRef.current = false;
      hoveringRef.current = false;
      scheduleUpdate();
    };

    const onWindowBlur = () => {
      pressingRef.current = false;
      visibleRef.current = false;
      scheduleUpdate();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onWindowBlur);

    syncCursor();

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onWindowBlur);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [reducedMotion, customEnabled, scheduleUpdate, syncCursor]);

  useLayoutEffect(() => {
    if (reducedMotion || !customEnabled) return;
    syncCursor();
    applyPosition();
  }, [cursorStyle, theme, darkMode, reducedMotion, customEnabled, syncCursor, applyPosition]);

  if (reducedMotion || !customEnabled || cursorTheme.usesNativePointer) return null;

  if (typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
    return null;
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      key={cursorStyle}
      ref={rootRef}
      className={`custom-cursor-root custom-cursor-root--${cursorStyle} fixed top-0 left-0 pointer-events-none hidden md:block`}
      data-style={cursorStyle}
      data-mode={darkMode ? 'dark' : 'light'}
      style={{
        opacity: 0,
        '--cursor-accent': cursorAccent,
        '--cursor-accent-tint': `${cursorAccent}1f`,
        '--cursor-accent-ring': darkMode ? `${cursorAccent}b3` : `${cursorAccent}d9`,
        '--cursor-accent-glow': darkMode ? `${cursorAccent}44` : `${cursorAccent}2e`,
        '--cursor-fg': darkMode ? '#f8fafc' : '#0f172a',
        '--cursor-contrast': darkMode ? 'rgba(2, 6, 23, 0.55)' : 'rgba(255, 255, 255, 0.88)',
      }}
      aria-hidden="true"
    >
      <div className="custom-cursor-focus" />
      <div className="custom-cursor-crosshair" aria-hidden="true" />
      <div className="custom-cursor-pointer">
        <span className="custom-cursor-dot" />
      </div>
    </div>,
    document.body,
  );
};
