import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GlassCard } from './ui/GlassCard.jsx';
import { BrainCircuit } from './ui/Icons.jsx';
import { getAccent } from '../utils/themeTokens.js';

export const ComplexityAnalyzer = ({ theme = 'emerald' }) => {
    const { t, i18n } = useTranslation();
    const [analysis, setAnalysis] = useState(null);
    const [failed, setFailed] = useState(false);
    const [copyStatus, setCopyStatus] = useState('');
    const copyTimer = useRef(null);
    const accent = getAccent(theme);

    useEffect(() => {
        const controller = new AbortController();
        async function fetchComplexity() {
            try {
                const response = await fetch('/complexity.json', { signal: controller.signal });
                if (!response.ok) throw new Error();
                const report = await response.json();
                const fields = ['timeWithoutConstant', 'memoryWithoutConstant', 'explanation', 'explanationFr'];
                if (!fields.every(key => typeof report?.[key] === 'string' && report[key].trim())) {
                    throw new Error();
                }
                if (!controller.signal.aborted) setAnalysis(report);
            } catch {
                if (!controller.signal.aborted) setFailed(true);
            }
        }
        fetchComplexity();
        return () => {
            controller.abort();
            clearTimeout(copyTimer.current);
        };
    }, []);

    const metrics = analysis ? [
        [t('tools.complexity.time'), analysis.timeWithoutConstant],
        [t('tools.complexity.space'), analysis.memoryWithoutConstant],
    ] : [];
    const handleCopy = async () => {
        const text = [t('tools.complexity.title'), ...metrics.map(([label, value]) => `${label} — ${value}`)].join('\n');
        try {
            await navigator.clipboard.writeText(text);
            setCopyStatus('copied');
        } catch {
            setCopyStatus('failed');
        }
        clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopyStatus(''), 3000);
    };

    return (
        <GlassCard className="p-4 sm:p-8 relative overflow-hidden" theme={theme}>
            <div className="flex items-center gap-3 mb-6">
                <div className={`p-3 rounded-xl bg-gradient-to-r ${accent.gradient} text-white shadow-lg`}>
                    <BrainCircuit size={24} />
                </div>
                <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-white">{t('tools.complexity.title')}</h3>
                    <p className="text-sm text-gray-300">{t('tools.complexity.subtitle')}</p>
                </div>
            </div>
            <div className={`w-full rounded-xl border p-4 md:p-8 text-center ${accent.bgSoft}`}>
                {failed ? (
                    <p role="alert">{t('tools.complexity.error')}</p>
                ) : !analysis ? (
                    <p role="status">{t('tools.complexity.loading')}</p>
                ) : (
                    <>
                        <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto mb-6">
                            {metrics.map(([label, value]) => (
                                <div key={label} className="p-4 bg-black/40 rounded-xl border border-white/5">
                                    <dt className="text-xs text-gray-300 uppercase tracking-wider mb-2">{label}</dt>
                                    <dd className={`text-2xl sm:text-3xl font-black break-words ${accent.text}`}>{value}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="text-base text-gray-300 max-w-2xl mx-auto leading-relaxed">
                            {i18n.language?.startsWith('fr') ? analysis.explanationFr : analysis.explanation}
                        </p>
                        <button type="button" onClick={handleCopy} className="mt-4 px-4 py-3 rounded-lg text-sm font-semibold bg-white/10 hover:bg-white/20">
                            {copyStatus === 'copied' ? t('tools.complexity.copied') : t('tools.complexity.copy')}
                        </button>
                        {copyStatus === 'failed' && <p role="status" className="text-sm mt-2">{t('tools.complexity.copyFailed')}</p>}
                    </>
                )}
            </div>
        </GlassCard>
    );
};
