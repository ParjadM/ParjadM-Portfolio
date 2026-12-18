import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, Zap, GraduationCap } from 'lucide-react';
import { requestBlogExplanation } from '../utils/blogExplanation.js';
import { getAccent } from '../utils/themeTokens.js';

export function BlogAiExplain({ postId, theme = 'green' }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const [summaries, setSummaries] = useState({});
  const [loadingMode, setLoadingMode] = useState(null);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const requestRef = useRef(null);
  useEffect(() => {
    setSummaries({}); setError(''); setRetrying(false); setLoadingMode(null);
    return () => { requestRef.current?.abort(); requestRef.current = null; };
  }, [postId, locale]);

  const accentTokens = getAccent(theme);
  const accent = accentTokens.text300;
  const accentBg = accentTokens.gradientBg;
  const border = accentTokens.border;
  const btnActive = accentTokens.btnActive;
  const btnIdle = accentTokens.btnIdle;
  const resultPanel = accentTokens.resultPanel;

  const fetchExplain = async (mode) => {
    if (requestRef.current) return;
    if (summaries[mode]) {
      setSummaries(prev => ({ ...prev, [mode]: { ...prev[mode], expanded: !prev[mode].expanded } }));
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingMode(mode);
    setError('');
    setRetrying(false);
    try {
      const data = await requestBlogExplanation({ postId, mode, locale, signal: controller.signal, onRetry: () => setRetrying(true) });
      if (controller.signal.aborted) return;
      setSummaries(prev => ({ ...prev, [mode]: { text: data.reply, expanded: true } }));
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err.status === 429) setError(t('chatbot.busy'));
      else setError(t(err.code === 'DATABASE_UNAVAILABLE' ? 'blog.aiExplain.unavailable' : 'blog.aiExplain.error'));
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoadingMode(null);
        setRetrying(false);
      }
    }
  };

  const actionButton = (mode, Icon) => (
    <button
      type="button"
      onClick={() => fetchExplain(mode)}
      aria-disabled={!!loadingMode}
      aria-expanded={!!summaries[mode]?.expanded}
      className={`group flex flex-1 min-w-[min(100%,14rem)] items-start gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-300 aria-disabled:opacity-50 aria-disabled:cursor-wait ${
        summaries[mode]?.expanded ? btnActive : btnIdle
      }`}
    >
      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${accentBg} ${accent}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-white leading-snug">
          {loadingMode === mode ? t(`blog.aiExplain.loading.${mode}`) : t(`blog.aiExplain.${mode}Title`)}
        </span>
        <span className="mt-0.5 block text-xs text-white/60 leading-relaxed">{t(`blog.aiExplain.${mode}Hint`)}</span>
      </span>
    </button>
  );

  return (
    <div className={`mb-8 overflow-hidden rounded-2xl border ${border} bg-gradient-to-br from-white/[0.06] to-white/[0.02] backdrop-blur-sm`}>
      <div className="border-b border-white/10 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${accentBg} ${accent}`}>
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-white">{t('blog.aiExplain.title')}</h2>
            <p className="text-sm text-white/65">{t('blog.aiExplain.subtitle')}</p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {actionButton('tldr', Zap)}
          {actionButton('junior', GraduationCap)}
        </div>

        <p role="status" className={retrying ? 'text-sm text-gray-300' : 'sr-only'}>
          {retrying ? t('blog.aiExplain.retrying') : loadingMode && t(`blog.aiExplain.loading.${loadingMode}`)}
        </p>
        {error && (
          <p className="text-sm text-red-200 bg-red-950/30 border border-red-400/25 rounded-xl px-4 py-3" role="alert">
            {error}
          </p>
        )}

        <div aria-live="polite" className="space-y-4 break-words empty:hidden">
          {['tldr', 'junior'].map(mode => summaries[mode]?.expanded && (
            <div key={mode} className={`rounded-xl border px-4 py-4 ${resultPanel}`}>
              <p className={`text-xs font-semibold uppercase tracking-wider ${accent} mb-2`}>
                {t(`blog.aiExplain.${mode}ResultLabel`)}
              </p>
              <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap">{summaries[mode].text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
