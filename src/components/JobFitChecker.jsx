import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GlassCard } from './ui/GlassCard.jsx';
import { BrainCircuit } from './ui/Icons.jsx';
import { getAccent } from '../utils/themeTokens.js';
import { isTextList, postAiJson } from '../utils/aiRequest.js';

function isJobFitResult(data) {
  return Number.isInteger(data?.matchScore) && data.matchScore >= 0 && data.matchScore <= 100
    && (data.summary == null || typeof data.summary === 'string')
    && ['matchingSkills', 'relevantProjects', 'gaps', 'talkingPoints'].every(key =>
      data[key] == null || isTextList(data[key])
    );
}

export function JobFitChecker({ theme = 'green' }) {
  const { t, i18n } = useTranslation();
  const descriptionId = useId();
  const [jobDescription, setJobDescription] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  const accentTokens = getAccent(theme);
  const accent = accentTokens.text;
  const muted = 'text-white/75';
  const subtle = 'text-white/60';
  const btnClass = accentTokens.gradientBtn;

  const handleAnalyze = async (e) => {
    e.preventDefault();
    const description = jobDescription.trim();
    if (description.length < 40 || requestRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const { res, data } = await postAiJson('/api/ai/job-fit', {
        jobDescription: description, locale: i18n.resolvedLanguage,
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (res.status === 400 && Number.isInteger(data?.maxChars)) {
        setError(t('about.jobFit.tooLong', { max: data.maxChars }));
      } else if (res.status === 429) {
        setError(t('chatbot.busy'));
      } else if (res.status === 413) {
        setError(t('chatbot.tooLong'));
      } else if (!res.ok || !isJobFitResult(data)) {
        setError(t('about.jobFit.failed'));
      } else {
        setResult(data);
      }
    } catch {
      if (!controller.signal.aborted) setError(t('about.jobFit.failed'));
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return (
    <GlassCard className="p-8" theme={theme}>
      <div className="flex items-center gap-3 mb-6">
        <div className={`p-3 rounded-xl ${btnClass} text-white shadow-lg`}>
          <BrainCircuit size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">{t('about.jobFit.title')}</h2>
          <p className={`text-sm ${muted}`}>{t('about.jobFit.description')}</p>
        </div>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-4">
        <label htmlFor={descriptionId} className="block font-medium text-white">{t('about.jobFit.label')}</label>
        <p id={`${descriptionId}-hint`} className={`text-sm ${muted}`}>{t('about.jobFit.hint')}</p>
        <textarea
          id={descriptionId}
          aria-describedby={`${descriptionId}-hint`}
          readOnly={loading}
          required
          value={jobDescription}
          onChange={(e) => {
            setJobDescription(e.target.value);
            setResult(null);
            setError('');
          }}
          placeholder={t('about.jobFit.placeholder')}
          rows={6}
          className="w-full bg-black/20 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/45 focus:border-white/40 focus:bg-black/25 resize-y"
        />
        <button
          type="submit"
          disabled={loading || jobDescription.trim().length < 40}
          className={`px-5 py-2.5 rounded-xl text-white font-semibold text-sm disabled:opacity-50 transition-all hover:scale-[1.02] active:scale-95 ${btnClass}`}
        >
          {loading ? t('about.jobFit.loading') : t('about.jobFit.submit')}
        </button>
        <p className={`text-xs ${subtle}`}>{t('about.jobFit.limits')}</p>
      </form>

      <p className="sr-only" role="status">
        {loading && t('about.jobFit.loading')}
        {result && t('about.jobFit.completed', { score: result.matchScore })}
      </p>
      {error && (
        <div role="alert" className="mt-4 text-red-300 text-sm bg-red-900/20 border border-red-500/30 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-5 border-t border-white/10 pt-6 [overflow-wrap:anywhere]">
          <div className="flex items-end gap-3">
            <div className={`text-5xl font-black ${accent}`}>{result.matchScore}%</div>
            <div className={`${muted} text-sm pb-1`}>{t('about.jobFit.score')}</div>
          </div>
          {result.summary && <p className="text-white/90 leading-relaxed">{result.summary}</p>}

          {result.matchingSkills?.length > 0 && (
            <div>
              <h3 className="text-white font-semibold mb-2">{t('about.jobFit.skills')}</h3>
              <div className="flex flex-wrap gap-2">
                {[...new Set(result.matchingSkills)].map((skill) => (
                  <span key={skill} className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200">{skill}</span>
                ))}
              </div>
            </div>
          )}

          {result.relevantProjects?.length > 0 && (
            <div>
              <h3 className="text-white font-semibold mb-2">{t('about.jobFit.projects')}</h3>
              <ul className="list-disc list-inside text-white/85 text-sm space-y-1">
                {[...new Set(result.relevantProjects)].map((project) => <li key={project}>{project}</li>)}
              </ul>
            </div>
          )}

          {result.gaps?.length > 0 && (
            <div>
              <h3 className="text-white font-semibold mb-2">{t('about.jobFit.gaps')}</h3>
              <ul className="list-disc list-inside text-white/75 text-sm space-y-1">
                {[...new Set(result.gaps)].map((gap) => <li key={gap}>{gap}</li>)}
              </ul>
            </div>
          )}

          {result.talkingPoints?.length > 0 && (
            <div>
              <h3 className="text-white font-semibold mb-2">{t('about.jobFit.points')}</h3>
              <ul className="list-disc list-inside text-white/85 text-sm space-y-1">
                {[...new Set(result.talkingPoints)].map((point) => <li key={point}>{point}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </GlassCard>
  );
}
