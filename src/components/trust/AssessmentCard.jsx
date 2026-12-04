import React from 'react';
import { ExternalLink, ChevronDown } from 'lucide-react';
import { StatusBadge } from './StatusBadge.jsx';

function formatDate(iso, locale) {
  try {
    return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      timeZoneName: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const DATE_LABELS = {
  verified: { en: 'Verified live:', fr: 'Vérifié en ligne :' },
  local_post_fix: { en: 'Verified locally:', fr: 'Vérifié localement :' },
  manual_verification_required: { en: 'Last attempted:', fr: 'Dernière tentative :' },
  inconclusive: { en: 'Attempted:', fr: 'Tentative :' },
  historical: { en: 'Recorded:', fr: 'Enregistré :' },
  provisional: { en: 'Recorded:', fr: 'Enregistré :' },
};

function pickLocalized(value, locale) {
  if (!value || typeof value !== 'object') return value;
  return value[locale] || value.en;
}

/** Shows a dated assessment and the details needed to interpret its result. */
export function AssessmentCard({ item, locale = 'en', accentHex = 'var(--contrast-accent)' }) {
  const score = item.maxScore > 0 && typeof item.score === 'number' ? `${item.score}/${item.maxScore}` : null;
  const grade = pickLocalized(item.grade, locale);
  const result = pickLocalized(item.metricDisplay, locale) || score || grade;
  const highlights = item.highlights?.[locale] || item.highlights?.en || [];
  const scope = item.assessmentScope?.[locale] || item.assessmentScope?.en;
  const limitations = item.knownLimitations?.[locale] || item.knownLimitations?.en;
  const commitText = pickLocalized(item.productionCommit, locale);
  const detailsLabel = locale === 'fr' ? 'Détails techniques et historique' : 'Technical details & history';
  const viewReportLabel = locale === 'fr' ? 'Rapport externe' : 'External report';
  const dateLabel = DATE_LABELS[item.verificationStatus]?.[locale] || DATE_LABELS.verified[locale];

  return (
    <article
      style={{ backgroundColor: 'var(--contrast-surface-elevated)', borderColor: 'var(--surface-border)' }}
      className="flex min-w-0 flex-col justify-between rounded-xl border p-4"
      data-testid={`assessment-card-${item.id}`}
    >
      <div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-white leading-snug">{item.provider}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={item.verificationStatus} locale={locale} />
            {(item.secondaryStatuses || []).map((tag) => (
              <StatusBadge key={`${item.id}-${tag}`} status={tag} locale={locale} />
            ))}
          </div>
          {result && <div className="text-sm font-semibold text-white">{result}</div>}
        </div>

        <ul className="mt-4 space-y-2 text-sm text-gray-300">
          {highlights.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: accentHex }} aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 border-t border-white/10 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
          <span>
            <strong className="text-gray-300">{dateLabel}</strong>{' '}
            <time dateTime={item.assessmentDate}>{formatDate(item.assessmentDate, locale)}</time>
          </span>
          {item.evidenceLink && (
            <a
              href={item.evidenceLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${viewReportLabel} · ${item.provider}`}
              className="inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4"
              style={{ color: 'var(--contrast-accent)' }}
            >
              <span>{viewReportLabel}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <details className="group rounded-lg border border-white/10 bg-white/[0.03] px-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-gray-200">
            <span>{detailsLabel}</span>
            <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-2.5 border-t border-white/10 py-2.5 leading-relaxed text-gray-300">
            <p>
              <strong className="text-white">{locale === 'fr' ? 'Cible :' : 'Target:'}</strong>{' '}
              <code>{item.testedUrl}</code> ·{' '}
              <strong className="text-white">{locale === 'fr' ? 'Version :' : 'Commit:'}</strong>{' '}
              <code>{commitText}</code>
            </p>
            {scope && (
              <p>
                <strong className="text-white">{locale === 'fr' ? 'Portée :' : 'Scope:'}</strong> {scope}
              </p>
            )}
            {limitations && (
              <p>
                <strong className="text-white">{locale === 'fr' ? 'Limites :' : 'Limitations:'}</strong> {limitations}
              </p>
            )}
            {Array.isArray(item.historicalResults) && item.historicalResults.length > 0 && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="mb-1.5 font-semibold text-white">
                  {locale === 'fr' ? 'Historique antérieur :' : 'Historical Comparison:'}
                </p>
                {item.historicalResults.map((hist) => (
                  <p key={`${item.id}-${hist.date}`}>
                    <strong>{pickLocalized(hist.label, locale)}</strong> ({pickLocalized(hist.grade, locale)} ·{' '}
                    {pickLocalized(hist.score, locale)}): {pickLocalized(hist.summary, locale)}
                  </p>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>
    </article>
  );
}
