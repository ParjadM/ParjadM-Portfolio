import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, Wrench, History, HelpCircle } from 'lucide-react';

const STATUS_STYLES = {
  verified: {
    icon: CheckCircle2,
    classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    labels: { en: 'Verified Live', fr: 'Vérifié en ligne' },
  },
  provisional: {
    icon: Clock,
    classes: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
    labels: { en: 'Provisional', fr: 'Provisoire' },
  },
  historical: {
    icon: History,
    classes: 'border-white/20 bg-white/5 text-gray-300',
    labels: { en: 'Historical', fr: 'Historique' },
  },
  inconclusive: {
    icon: HelpCircle,
    classes: 'border-white/25 bg-white/10 text-gray-200',
    labels: { en: 'Inconclusive', fr: 'Non concluant' },
  },
  manual_verification_required: {
    icon: AlertTriangle,
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    labels: { en: 'Manual Verification Required', fr: 'Vérification manuelle requise' },
  },
  local_post_fix: {
    icon: Wrench,
    classes: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
    labels: { en: 'Verified Locally', fr: 'Vérifié localement' },
  },
};

/** Displays the verification status of an external or internal trust assessment. */
export function StatusBadge({ status = 'verified', locale = 'en', customLabel }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.verified;
  const Icon = cfg.icon;
  const text = customLabel || cfg.labels[locale] || cfg.labels.en;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
