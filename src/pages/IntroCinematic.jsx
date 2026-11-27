import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './IntroCinematic.css';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Code, BrainCircuit, Palette } from '../components/ui/Icons.jsx';
import { RippleButton } from '../components/ui/RippleButton.jsx';
import { SEO } from '../components/SEO.jsx';
import { useReducedMotion } from '../utils/useReducedMotion.js';
import { markIntroSeen } from '../utils/introSeen.js';
import { localizePath } from '../utils/i18nRouting.js';

const CINEMA_THEMES = {
  emerald: {
    rgb: '52, 211, 153',
    bright: '110, 231, 183',
    titleGrad: 'linear-gradient(112deg, #f8fafc 8%, #6ee7b7 48%, #99f6e4 78%, #f8fafc 100%)',
  },
  pink: {
    rgb: '251, 113, 133',
    bright: '253, 164, 175',
    titleGrad: 'linear-gradient(112deg, #f8fafc 8%, #fda4af 48%, #f9a8d4 78%, #f8fafc 100%)',
  },
  blue: {
    rgb: '96, 165, 250',
    bright: '147, 197, 253',
    titleGrad: 'linear-gradient(112deg, #f8fafc 8%, #93c5fd 48%, #a5b4fc 78%, #f8fafc 100%)',
  },
  green: {
    rgb: '74, 222, 128',
    bright: '134, 239, 172',
    titleGrad: 'linear-gradient(112deg, #ecfdf5 8%, #4ade80 48%, #86efac 78%, #ecfdf5 100%)',
  },
};

const StarfieldCanvas = ({ rgb, reducedMotion, isCompact }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let frameId = null;
    let running = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = isCompact ? 24 : 52;
    const nodes = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.5 + 0.5,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      alpha: Math.random() * 0.45 + 0.15,
    }));

    const linkDist = isCompact ? 110 : 155;

    const draw = () => {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < nodes.length; i += 1) {
        const p = nodes[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        ctx.fillStyle = `rgba(${rgb}, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < nodes.length; j += 1) {
          const q = nodes[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = Math.hypot(dx, dy);
          if (d < linkDist) {
            ctx.strokeStyle = `rgba(${rgb}, ${((1 - d / linkDist) * 0.16).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }

      frameId = requestAnimationFrame(draw);
    };

    draw();

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        if (frameId != null) cancelAnimationFrame(frameId);
      } else {
        running = true;
        draw();
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      running = false;
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (frameId != null) cancelAnimationFrame(frameId);
    };
  }, [rgb, reducedMotion, isCompact]);

  if (reducedMotion) return null;
  return <canvas ref={canvasRef} className="w-full h-full opacity-70" aria-hidden="true" />;
};

export const IntroCinematic = ({ theme }) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const reducedMotion = useReducedMotion();

  const [isCompact] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (navigator.connection?.saveData) return true;
    } catch {
      /* ignore */
    }
    return window.matchMedia('(max-width: 767px)').matches;
  });

  // Act state: 0 = telemetry start, 1 = emblem lockup, 2 = title reveal, 3 = subtitle + actions ready
  const [act, setAct] = useState(() => (reducedMotion ? 3 : 0));
  const [bootIndex, setBootIndex] = useState(0);
  const [sequenceKey, setSequenceKey] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const stageRef = useRef(null);
  const pointerRaf = useRef(null);
  const exitTimer = useRef(null);
  useEffect(() => () => {
    clearTimeout(exitTimer.current);
    if (pointerRaf.current != null) cancelAnimationFrame(pointerRaf.current);
  }, []);

  const locale = i18n.language?.startsWith('fr') ? 'fr' : 'en';
  const paletteKey = theme === 'crimson-dark' ? 'pink' : theme === 'ocean-dark' ? 'blue' : theme === 'terminal' ? 'green' : theme;
  const palette = CINEMA_THEMES[paletteKey] || CINEMA_THEMES.emerald;

  const bootLines = useMemo(() => {
    const raw = t('introCinematic.bootLines', { returnObjects: true });
    return Array.isArray(raw) && raw.length > 0 ? raw : ['> interface ready.'];
  }, [t]);

  useEffect(() => {
    if (reducedMotion) {
      setAct(3);
      return undefined;
    }

    setAct(0);
    setBootIndex(0);

    const stepMs = 360;
    const timers = [
      ...bootLines.slice(1).map((_, idx) =>
        setTimeout(() => setBootIndex(idx + 1), (idx + 1) * stepMs),
      ),
      setTimeout(() => setAct(1), 160),
      setTimeout(() => setAct(2), 540),
      setTimeout(() => setAct(3), 1250),
    ];

    return () => timers.forEach(clearTimeout);
  }, [sequenceKey, reducedMotion, bootLines]);

  const finishIntro = useCallback((path) => {
    markIntroSeen();
    setIsExiting(true);
    clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(
      () => navigate(localizePath(path, locale)),
      reducedMotion ? 0 : 480,
    );
  }, [navigate, locale, reducedMotion]);

  const handleSkip = useCallback(() => {
    markIntroSeen();
    navigate(localizePath('/', locale));
  }, [navigate, locale]);

  const handleReplay = useCallback(() => {
    clearTimeout(exitTimer.current);
    setIsExiting(false);
    setSequenceKey((k) => k + 1);
  }, []);

  const fastForward = useCallback(() => {
    setBootIndex(bootLines.length - 1);
    setAct(3);
  }, [bootLines.length]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (isExiting) return;
      if (e.target instanceof HTMLElement && e.target.closest('button, a, input, textarea, select')) return;
      if (e.key === 'Enter') finishIntro('/projects');
      else if (e.key === 'Escape') handleSkip();
      else if (e.key === 'r' || e.key === 'R') handleReplay();
      else if (e.key === ' ' && act < 3) {
        e.preventDefault();
        fastForward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishIntro, handleSkip, handleReplay, fastForward, isExiting, act]);

  const handlePointerMove = useCallback((e) => {
    if (reducedMotion || isCompact || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const px = `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`;
    const py = `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`;

    if (pointerRaf.current != null) cancelAnimationFrame(pointerRaf.current);
    pointerRaf.current = requestAnimationFrame(() => {
      const node = stageRef.current;
      if (!node) return;
      node.style.setProperty('--mx', nx.toFixed(3));
      node.style.setProperty('--my', ny.toFixed(3));
      node.style.setProperty('--px', px);
      node.style.setProperty('--py', py);
    });
  }, [reducedMotion, isCompact]);

  const handleStageClick = useCallback((e) => {
    if (act >= 3) return;
    if (e.target instanceof Element && e.target.closest('button, a')) return;
    fastForward();
  }, [act, fastForward]);

  const progressPct = act >= 3 ? 100 : act === 2 ? 78 : act === 1 ? 45 : 18;
  const telemetryLabel = act >= 3
    ? t('introCinematic.kicker')
    : bootLines[Math.min(bootIndex, bootLines.length - 1)];

  return (
    <section
      ref={stageRef}
      data-contrast-surface="dark"
      onPointerMove={handlePointerMove}
      onClick={handleStageClick}
      style={{
        '--cinema-accent': palette.rgb,
        '--cinema-accent-bright': palette.bright,
        '--cinema-title-grad': palette.titleGrad,
      }}
      className={`cinema-stage ${reducedMotion ? 'cinema-still' : ''} flex items-center justify-center overflow-hidden`}
    >
      <SEO titleKey="seo.introTitle" descriptionKey="seo.introDesc" />

      <div className="cinema-ambient" aria-hidden="true">
        <div className="cinema-keylight" />
        <StarfieldCanvas rgb={palette.rgb} reducedMotion={reducedMotion} isCompact={isCompact} />
        <div className="cinema-floor-glow" />
        <div className="cinema-vignette" />
      </div>

      <div className="cinema-hud">
        <div className="cinema-hud-tag">
          <span className="cinema-hud-dot" aria-hidden="true" />
          <span>PM</span>
          <span className="opacity-60">{t('introCinematic.kicker')}</span>
        </div>

        <button type="button" onClick={handleSkip} className="cinema-skip-btn">
          {t('introCinematic.skip')}
        </button>
      </div>

      <div className={`cinema-frame-wrap ${isExiting ? 'is-exiting' : ''}`}>
        <div key={sequenceKey} className="cinema-panel">
          <div className="cinema-progress-track" aria-hidden="true">
            <div className="cinema-progress-fill" style={{ width: `${progressPct}%`, opacity: act >= 3 ? 0.55 : 1 }} />
          </div>

          <div className="cinema-telemetry" aria-live="polite">
            <span className="cinema-hud-dot" aria-hidden="true" />
            <span className="cinema-telemetry-text">{telemetryLabel}</span>
          </div>

          <div className={`cinema-emblem-row ${act >= 1 ? 'is-visible' : ''}`} aria-hidden="true">
            <div className="cinema-node">
              <Code size={22} />
            </div>
            <div className="cinema-beam" />
            <div className="cinema-node-core">
              <span className="cinema-node-ring" />
              <BrainCircuit size={32} />
            </div>
            <div className="cinema-beam" />
            <div className="cinema-node">
              <Palette size={22} />
            </div>
          </div>

          <h1 aria-label={`${t('introCinematic.title1')} ${t('introCinematic.title2')}`} className="cinema-title">
            <span aria-hidden="true" className={`cinema-title-line ${act >= 2 ? 'is-visible' : ''}`}>
              {t('introCinematic.title1')}
            </span>
            <span aria-hidden="true" className={`cinema-title-line cinema-title-accent ${act >= 2 ? 'is-visible' : ''}`}>
              {t('introCinematic.title2')}
            </span>
          </h1>

          <p className={`cinema-subtitle ${act >= 3 ? 'is-visible' : ''}`}>
            {t('introCinematic.subtitle')}
          </p>

          <div className={`cinema-actions ${act >= 3 ? 'is-visible' : ''}`}>
            <RippleButton
              onClick={() => finishIntro('/projects')}
              className="px-7 py-3 text-base font-bold min-w-[170px]"
              style={{ boxShadow: `0 8px 28px rgba(${palette.rgb}, 0.28)` }}
              theme={theme}
            >
              <span className="inline-flex items-center gap-2">
                {t('introCinematic.ctaProjects')}
                <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </RippleButton>

            <button
              type="button"
              onClick={() => finishIntro('/contact')}
              className="cinema-secondary-btn min-w-[160px]"
            >
              {t('introCinematic.ctaContact')}
            </button>

            <button
              type="button"
              onClick={handleReplay}
              className="cinema-ghost-btn"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t('introCinematic.replay')}
            </button>
          </div>

          {!reducedMotion && (
            <p className={`cinema-hints ${act >= 3 ? 'is-visible' : ''}`}>
              {t('introCinematic.keyboardHints')}
            </p>
          )}
        </div>
      </div>

      {isExiting && <div className="cinema-exit-flash" aria-hidden="true" />}
    </section>
  );
};

export default IntroCinematic;
