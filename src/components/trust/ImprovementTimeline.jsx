import React from 'react';
import { ArrowRight } from 'lucide-react';

/** Displays chronological security, privacy, QA, and accessibility remediation milestones. */
export function ImprovementTimeline({ milestones = [], locale = 'en', accentHex = 'var(--contrast-accent)' }) {
  const labels = locale === 'fr'
    ? { before: 'Avant', action: 'Action technique', after: 'Après mesure' }
    : { before: 'Before', action: 'Engineering Action', after: 'Measured After' };

  return (
    <ol className="relative space-y-6 border-l-2 border-white/15 pl-5 sm:pl-7">
      {milestones.map((item) => (
        <li key={`${item.date}-${item.stage}`} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[27px] sm:-left-[35px] top-1.5 h-3.5 w-3.5 rounded-full border-2"
            style={{
              backgroundColor: 'var(--contrast-surface)',
              borderColor: accentHex,
            }}
          />
          <div
            style={{ backgroundColor: 'var(--contrast-surface)', borderColor: 'var(--surface-border)' }}
            className="rounded-2xl border p-5 sm:p-6 shadow-lg"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-semibold text-white">
                {typeof item.stage === 'object' ? item.stage?.[locale] || item.stage?.en : item.stage}
              </span>
              <time dateTime={item.date} className="font-medium text-gray-300">
                {item.date}
              </time>
            </div>
            <h3 className="mt-2.5 text-lg font-bold text-white">
              {item.title?.[locale] || item.title?.en}
            </h3>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-rose-300">
                  {labels.before}
                </p>
                <p className="text-gray-300 leading-relaxed">
                  {item.before?.[locale] || item.before?.en}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-sm">
                <p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  <span>{labels.action}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </p>
                <p className="text-gray-300 leading-relaxed">
                  {item.action?.[locale] || item.action?.en}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  {labels.after}
                </p>
                <p className="text-gray-200 leading-relaxed">
                  {item.after?.[locale] || item.after?.en}
                </p>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
