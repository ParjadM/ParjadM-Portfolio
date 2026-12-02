import React, { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Cpu,
  Gauge,
  Accessibility,
  FileCheck2,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { getLocaleFromPath } from '../utils/i18nRouting.js';
import { openPreferences } from '../utils/consentManager.js';
import { AssessmentCard } from '../components/trust/AssessmentCard.jsx';
import { ScoreGauge } from '../components/trust/ScoreGauge.jsx';
import { ScoreBar } from '../components/trust/ScoreBar.jsx';
import { StatusBadge } from '../components/trust/StatusBadge.jsx';
import { ImprovementTimeline } from '../components/trust/ImprovementTimeline.jsx';
import trustData from '../data/trustAssessments.json';

const COPY = {
  en: {
    kicker: 'Security, Privacy & Quality Engineering',
    title: 'Trust Centre',
    subtitle:
      'Verified privacy protections, hardened web security, live performance audits, and automated testing evidence for parjadm.ca.',
    lastVerified: 'Last verified live',
    prodVersion: 'Verified baseline',
    managePrefs: 'Privacy & cookie preferences',
    privacyPolicy: 'Privacy policy',
    termsService: 'Terms of service',
    qaLabLink: 'Open QA Engineering Lab',
    contactSecurity: 'Report a security or privacy issue',
    sectionsNav: [
      ['#overview', 'Overview'],
      ['#privacy', 'Privacy'],
      ['#cybersecurity', 'Security'],
      ['#engineering', 'Testing & QA'],
      ['#performance-a11y', 'Perf & A11y'],
      ['#timeline', 'Timeline'],
      ['#evidence', 'Evidence'],
    ],
    overviewTitle: '1. Executive Overview',
    overviewSubtitle: 'Clear posture summary across live production checks and automated test suites.',
    privacyTitle: '2. Privacy & Data Protection',
    privacySubtitle:
      'Strict opt-in consent, Google Consent Mode v2 denied defaults (with essential security_storage preserved), Global Privacy Control support, and clear separation between verified live checks and gated third-party tools.',
    filterLabels: { all: 'All Scanners', verified: 'Verified Live', manual_verification_required: 'Manual Gate' },
    consentBoxTitle: 'Privacy Architecture in Practice',
    consentBoxPoints: [
      'Opt-In Choice Design: First-visit banner offering explicit Reject All, Accept All, and Customize buttons with all optional categories off by default and one-click withdrawal.',
      'Pre-Consent Isolation: Zero analytics beacons, zero advertising scripts, zero cookies, and zero non-essential localStorage keys written prior to opt-in.',
      'Data Minimization & Jurisdiction: Operated from Toronto, Ontario, Canada under PIPEDA and applicable regional privacy laws, with bounded retention and no-referrer defaults.',
      'AdSense & TCF v2.4 Readiness: Ads remain off by default; consent adapter validates IAB TCF v2.4 signals cleanly while preserving first-party consent controls outside European message regions.',
    ],
    securityTitle: '3. Cybersecurity Controls',
    securitySubtitle:
      'Verified transport cryptography, hardened HTTP security headers, OWASP-aligned application defenses, and dependency hygiene documented responsibly.',
    qaTitle: '4. Engineering & Automated Testing',
    qaSubtitle:
      'Automated test suites, lint enforcement, and build budget checks executed before release (distinct from external production scanners above).',
    internalBadge: 'Automated Suite Verification',
    perfTitle: '5. Performance & Accessibility',
    perfSubtitle:
      'Live Chromium Lighthouse audits on desktop and mobile profiles, live axe-core WCAG 2.2 AA rule checks, and transparent WAVE proxy reporting.',
    mobileLabel: 'Lighthouse Mobile (390×844)',
    desktopLabel: 'Lighthouse Desktop (1350×940)',
    a11yNoteTitle: 'Automated Accessibility Scores vs. Full WCAG Conformance',
    a11yNoteBody:
      'A 100 Lighthouse Accessibility score and 0 automated axe-core WCAG 2.2 AA rule violations confirm clean programmatic structure and color contrast on tested views, but do not establish full WCAG conformance without comprehensive manual assistive-technology testing. Similarly, automated security and privacy checks do not constitute legal certification or guarantee absolute immunity.',
    timelineTitle: '6. Continuous Improvement History',
    timelineSubtitle: 'Measurable progression from baseline audit findings to verified production controls.',
    evidenceTitle: '7. Evidence, Methodology & Exceptions',
    evidenceSubtitle: 'Transparent reporting of external scan commits, tested routes, and documented exceptions.',
    testedRoutesTitle: 'Representative Routes Verified',
    exceptionsTitle: 'Documented Exceptions & Operational Holds',
    remediationNote: 'External Scans vs. Historical & Automated Records',
    remediationDesc:
      'Fresh live production checks were executed on https://www.parjadm.ca at commit 1c7da03 (December 2, 2026 UTC). Historical Dec 1 scan records retain their exact dates and baseline commit 4e4f034. Subsequent copy and accuracy updates to this page preserve all runtime code, CSP, headers, and consent behavior unchanged.',
  },
  fr: {
    kicker: 'Sécurité, confidentialité et qualité logicielle',
    title: 'Centre de confiance',
    subtitle:
      'Protections de confidentialité vérifiées, sécurité Web durcie, audits de performance en ligne et preuves de tests automatisés pour parjadm.ca.',
    lastVerified: 'Dernière vérification en ligne',
    prodVersion: 'Base vérifiée',
    managePrefs: 'Préférences et témoins',
    privacyPolicy: 'Politique de confidentialité',
    termsService: 'Conditions d’utilisation',
    qaLabLink: 'Ouvrir le labo QA',
    contactSecurity: 'Signaler un enjeu de sécurité ou confidentialité',
    sectionsNav: [
      ['#overview', 'Aperçu'],
      ['#privacy', 'Confidentialité'],
      ['#cybersecurity', 'Sécurité'],
      ['#engineering', 'Tests & QA'],
      ['#performance-a11y', 'Perf & A11y'],
      ['#timeline', 'Chronologie'],
      ['#evidence', 'Preuves'],
    ],
    overviewTitle: '1. Aperçu exécutif',
    overviewSubtitle: 'Synthèse claire des contrôles en production et des suites de tests automatisés.',
    privacyTitle: '2. Confidentialité et protection des données',
    privacySubtitle:
      'Consentement préalable strict, Consent Mode v2 refusé par défaut (avec security_storage essentiel actif), respect du signal GPC et distinction claire entre outils vérifiés en ligne et outils verrouillés.',
    filterLabels: { all: 'Tous les outils', verified: 'Vérifié en ligne', manual_verification_required: 'Vérification manuelle' },
    consentBoxTitle: 'Architecture de confidentialité en pratique',
    consentBoxPoints: [
      'Choix explicite : Bandeau de première visite avec boutons Tout refuser, Tout accepter et Personnaliser, catégories optionnelles désactivées par défaut et retrait en un clic.',
      'Isolation pré-consentement : Zéro télémétrie, zéro script publicitaire, zéro témoin et zéro écriture non essentielle dans localStorage avant votre choix.',
      'Minimisation des données : Exploité depuis Toronto, Ontario, Canada sous la LPRPDE et lois applicables, avec rétention bornée et Referrer-Policy stricte.',
      'Compatibilité AdSense & TCF v2.4 : Publicité désactivée par défaut; adaptateur validant TCF v2.4 tout en conservant les contrôles internes hors Europe.',
    ],
    securityTitle: '3. Contrôles de cybersécurité',
    securitySubtitle:
      'Transport chiffré vérifié, en-têtes HTTP durcis, défenses applicatives alignées OWASP et gestion des dépendances présentés de façon responsable.',
    qaTitle: '4. Ingénierie et tests automatisés',
    qaSubtitle:
      'Suites de tests automatisés, contrôle lint et budget PWA exécutés avant déploiement (distincts des analyseurs externes ci-dessus).',
    internalBadge: 'Vérification par suite automatisée',
    perfTitle: '5. Performance et accessibilité',
    perfSubtitle:
      'Audits Lighthouse réels sur mobile et ordinateur, règles axe-core WCAG 2.2 AA vérifiées en production et état transparent du proxy WAVE.',
    mobileLabel: 'Lighthouse Mobile (390×844)',
    desktopLabel: 'Lighthouse Bureau (1350×940)',
    a11yNoteTitle: 'Scores automatisés vs conformité WCAG complète',
    a11yNoteBody:
      'Un score d’accessibilité Lighthouse de 100 et 0 violation automatisée axe-core WCAG 2.2 AA confirment la structure programmatique et le contraste sur les vues testées, sans remplacer une évaluation humaine complète par lecteurs d’écran. De même, aucun score automatisé ne constitue une certification juridique.',
    timelineTitle: '6. Historique d’amélioration continue',
    timelineSubtitle: 'Progression chiffrée depuis l’audit initial jusqu’aux contrôles actuels en production.',
    evidenceTitle: '7. Preuves, méthodologie et exceptions',
    evidenceSubtitle: 'Transparence sur les versions évaluées, les pages vérifiées et les exceptions documentées.',
    testedRoutesTitle: 'Pages représentatives vérifiées',
    exceptionsTitle: 'Exceptions documentées et points en attente',
    remediationNote: 'Analyses externes vs historiques et tests internes',
    remediationDesc:
      'Les vérifications en ligne reflètent https://www.parjadm.ca au commit 1c7da03 (2 décembre 2026 UTC). Les résultats historiques du 1er déc. conservent leurs dates exactes et leur commit d’origine 4e4f034. Les ajustements textuels ultérieurs n’altèrent ni le code d’exécution, ni les en-têtes, ni le consentement.',
  },
};

const TESTED_ROUTES = [
  '/',
  '/fr',
  '/privacy',
  '/fr/privacy',
  '/terms',
  '/fr/terms',
  '/trust',
  '/fr/trust',
  '/projects',
  '/blog',
  '/contact',
  '/guides/browser-labs',
  '/stats',
  '/os',
  '/algorithm-memorizer',
];

function formatShortDate(iso, locale) {
  try {
    return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const SURFACE_STYLE = { backgroundColor: 'var(--contrast-surface)', borderColor: 'var(--surface-border)' };
const SECTION_CLASS = 'space-y-6';

export function TrustPage() {
  const { pathname } = useLocation();
  const locale = getLocaleFromPath(pathname);
  const copy = COPY[locale];
  const [privacyFilter, setPrivacyFilter] = useState('all');

  const assessmentsByCategory = useMemo(() => {
    const all = trustData.assessments || [];
    return {
      privacy: all.filter((a) => a.category === 'privacy'),
      cybersecurity: all.filter((a) => a.category === 'cybersecurity'),
      performance: all.filter((a) => a.category === 'performance'),
      accessibility: all.filter((a) => a.category === 'accessibility'),
    };
  }, []);

  const visiblePrivacy = useMemo(() => {
    if (privacyFilter === 'all') return assessmentsByCategory.privacy;
    return assessmentsByCategory.privacy.filter((a) => a.verificationStatus === privacyFilter);
  }, [assessmentsByCategory.privacy, privacyFilter]);

  const m = trustData.engineeringMetrics;
  const { mobile, desktop } = trustData.lighthouseAndVitals;

  const overviewCards = [
    {
      id: 'privacy',
      icon: Lock,
      title: locale === 'fr' ? 'Confidentialité' : 'Privacy',
      score: 0,
      max: 0,
      displayLabel: '0',
      subtitle: locale === 'fr' ? '0 traceur · 0 témoin' : '0 Trackers · 0 Cookies',
      status: 'verified',
      detail: locale === 'fr'
        ? 'Aucun script publicitaire ni témoin non essentiel chargé avant votre accord.'
        : 'No advertising scripts or non-essential cookies loaded before opt-in.',
    },
    {
      id: 'security',
      icon: ShieldCheck,
      title: locale === 'fr' ? 'Cybersécurité' : 'Cybersecurity',
      score: 100,
      max: 100,
      displayLabel: 'A+',
      subtitle: locale === 'fr' ? 'Note Observatory 115/100' : '115/100 Observatory',
      status: 'verified',
      detail: locale === 'fr'
        ? 'Chiffrement TLS 1.3 et en-têtes HTTP durcis sur l’ensemble des visites.'
        : 'Top-tier TLS 1.3 encryption and hardened browser security headers.',
    },
    {
      id: 'qa',
      icon: Cpu,
      title: locale === 'fr' ? 'Tests automatisés' : 'Automated QA',
      score: m.totalTestsPassed,
      max: m.totalTestsPassed,
      displayLabel: `${m.totalTestsPassed}`,
      subtitle: locale === 'fr' ? '100 % tests réussis' : '100% Tests Passing',
      status: 'local_post_fix',
      detail: locale === 'fr'
        ? `${m.unitTestsPassed} unitaires · ${m.serverTestsPassed} API · ${m.e2eTestsPassed} E2E · 0 avert. lint`
        : `${m.unitTestsPassed} unit · ${m.serverTestsPassed} API · ${m.e2eTestsPassed} E2E · 0 lint warn`,
    },
    {
      id: 'a11y',
      icon: Accessibility,
      title: locale === 'fr' ? 'Accessibilité' : 'Accessibility',
      score: mobile.accessibility,
      max: 100,
      displayLabel: `${mobile.accessibility}`,
      subtitle: locale === 'fr' ? 'Contrôles automatisés' : 'Automated Checks',
      status: 'verified',
      detail: locale === 'fr'
        ? 'Score Lighthouse 100 et 0 violation axe-core en ligne (audit manuel requis).'
        : 'Live Lighthouse 100 & 0 axe-core violations (not full manual conformance).',
    },
    {
      id: 'perf',
      icon: Gauge,
      title: locale === 'fr' ? 'Vitesse et UX' : 'Speed & UX',
      score: desktop.performance,
      max: 100,
      displayLabel: `${desktop.performance}`,
      subtitle: locale === 'fr' ? `Bureau ${desktop.performance} · Mobile ${mobile.performance}` : `Desktop ${desktop.performance} · Mobile ${mobile.performance}`,
      status: 'verified',
      detail: locale === 'fr'
        ? `Chargement bureau ${desktop.lcp}, CLS ${desktop.cls}, SEO ${mobile.seo}/100.`
        : `Fast ${desktop.lcp} desktop paint, zero CLS, and ${mobile.seo}/100 SEO.`,
    },
  ];

  return (
    <div className="container mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      <SEO titleKey="seo.trustTitle" descriptionKey="seo.trustDesc" />

      {/* Hero Header */}
      <header style={SURFACE_STYLE} className="rounded-3xl border p-6 sm:p-10 shadow-xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.kicker}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-300">
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">
              <strong className="text-white">{copy.lastVerified}:</strong>{' '}
              <time dateTime={trustData.meta.lastVerifiedDate}>
                {formatShortDate(trustData.meta.lastVerifiedDate, locale)} UTC
              </time>
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">
              <strong className="text-white">{copy.prodVersion}:</strong>{' '}
              <code>{trustData.meta.productionCommit}</code>
            </span>
          </div>
        </div>

        <div className="space-y-3 max-w-4xl">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
            {copy.title}
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-gray-300">
            {copy.subtitle}
          </p>
        </div>

        {trustData.meta.localPendingDeployment && (
          <div
            role="note"
            className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-gray-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <p className="leading-relaxed">
              {trustData.meta.deploymentNote[locale]}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            data-testid="trust-open-preferences"
            onClick={openPreferences}
            className="theme-action inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{copy.managePrefs}</span>
          </button>
          <LocalizedLink
            to="/privacy"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            {copy.privacyPolicy}
          </LocalizedLink>
          <LocalizedLink
            to="/terms"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            {copy.termsService}
          </LocalizedLink>
          <LocalizedLink
            to="/contact"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            {copy.contactSecurity}
          </LocalizedLink>
        </div>

        <nav aria-label={locale === 'fr' ? 'Sections du Centre de confiance' : 'Trust Centre sections'} className="border-t border-white/10 pt-4">
          <ul className="flex flex-wrap gap-2">
            {copy.sectionsNav.map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-block rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-gray-200 hover:bg-white/10 transition-colors"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* Section 1 — Executive Overview */}
      <section id="overview" aria-labelledby="overview-heading" className={SECTION_CLASS}>
        <div className="space-y-1.5">
          <h2 id="overview-heading" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.overviewTitle}
          </h2>
          <p className="text-sm sm:text-base text-gray-300">{copy.overviewSubtitle}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {overviewCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                style={SURFACE_STYLE}
                className="flex flex-col justify-between rounded-2xl border p-5 shadow-lg space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-emerald-300 shrink-0">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <StatusBadge status={card.status} locale={locale} />
                </div>
                <div className="flex items-center gap-3">
                  <ScoreGauge
                    score={card.score}
                    maxScore={card.max}
                    displayLabel={card.displayLabel}
                    showSubGrade={false}
                    size={68}
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-white">{card.title}</h3>
                    <p className="text-xs font-medium text-gray-300">{card.subtitle}</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-gray-300">{card.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2 — Privacy & Data Protection */}
      <section id="privacy" aria-labelledby="privacy-heading" className={SECTION_CLASS}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl space-y-1.5">
            <h2 id="privacy-heading" className="text-2xl sm:text-3xl font-bold text-white">
              {copy.privacyTitle}
            </h2>
            <p className="text-sm sm:text-base text-gray-300">{copy.privacySubtitle}</p>
          </div>
          <div role="group" aria-label={locale === 'fr' ? 'Filtrer les analyses de confidentialité' : 'Filter privacy assessments'} className="flex flex-wrap gap-2">
            {['all', 'verified', 'manual_verification_required'].map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={privacyFilter === key}
                onClick={() => setPrivacyFilter(key)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  privacyFilter === key
                    ? 'theme-action border-emerald-500 bg-emerald-700 text-white'
                    : 'border-white/15 bg-white/5 text-gray-200 hover:bg-white/10'
                }`}
              >
                {copy.filterLabels[key]}
              </button>
            ))}
          </div>
        </div>

        <div style={SURFACE_STYLE} className="rounded-2xl border p-6 shadow-lg space-y-4">
          <h3 className="text-lg font-bold text-white">{copy.consentBoxTitle}</h3>
          <ul className="grid gap-3 md:grid-cols-2 text-sm text-gray-300">
            {copy.consentBoxPoints.map((pt) => (
              <li key={pt} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span className="leading-relaxed">{pt}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4 border-t border-white/10 pt-3 text-xs font-semibold">
            <button type="button" onClick={openPreferences} className="underline underline-offset-4" style={{ color: 'var(--contrast-accent)' }}>
              {copy.managePrefs}
            </button>
            <LocalizedLink to="/privacy" className="underline underline-offset-4" style={{ color: 'var(--contrast-accent)' }}>
              {copy.privacyPolicy}
            </LocalizedLink>
            <LocalizedLink to="/terms" className="underline underline-offset-4" style={{ color: 'var(--contrast-accent)' }}>
              {copy.termsService}
            </LocalizedLink>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visiblePrivacy.map((item) => (
            <AssessmentCard key={item.id} item={item} locale={locale} />
          ))}
        </div>
      </section>

      {/* Section 3 — Cybersecurity */}
      <section id="cybersecurity" aria-labelledby="security-heading" className={SECTION_CLASS}>
        <div className="max-w-3xl space-y-1.5">
          <h2 id="security-heading" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.securityTitle}
          </h2>
          <p className="text-sm sm:text-base text-gray-300">{copy.securitySubtitle}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {assessmentsByCategory.cybersecurity.map((item) => (
            <AssessmentCard key={item.id} item={item} locale={locale} />
          ))}
        </div>

        <div className="pt-2 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-300">
            {locale === 'fr' ? 'Contrôles d’architecture et de politique appliqués' : 'Enforced Architecture & Policy Controls'}
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {trustData.cybersecurityControls.map((ctrl) => (
              <div key={ctrl.id} style={SURFACE_STYLE} className="rounded-2xl border p-5 shadow-lg space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-base font-bold text-white">{ctrl.title[locale]}</h4>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 shrink-0">
                    {typeof ctrl.grade === 'object' ? ctrl.grade[locale] || ctrl.grade.en : ctrl.grade}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-gray-300">{ctrl.summary[locale]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4 — Software Engineering & QA Excellence */}
      <section id="engineering" aria-labelledby="qa-heading" className={SECTION_CLASS}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl space-y-1.5">
            <div className="mb-1">
              <StatusBadge status="local_post_fix" customLabel={copy.internalBadge} locale={locale} />
            </div>
            <h2 id="qa-heading" className="text-2xl sm:text-3xl font-bold text-white">
              {copy.qaTitle}
            </h2>
            <p className="text-sm sm:text-base text-gray-300">{copy.qaSubtitle}</p>
          </div>
          <LocalizedLink
            to="/projects/qaLab"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            {copy.qaLabLink}
          </LocalizedLink>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [
              locale === 'fr' ? 'Tests unitaires (Vitest)' : 'Unit Tests (Vitest)',
              `${m.unitTestsPassed}`,
              locale === 'fr' ? `${m.unitTestFiles} fichiers · 0 échec` : `${m.unitTestFiles} files · 0 failed`,
            ],
            [
              locale === 'fr' ? 'Tests serveur (API)' : 'Server API Tests',
              `${m.serverTestsPassed}`,
              locale === 'fr' ? '0 échec · 0 ignoré' : '0 failed · 0 skipped',
            ],
            [
              locale === 'fr' ? 'Tests E2E Playwright' : 'Playwright E2E Tests',
              `${m.e2eTestsPassed}`,
              locale === 'fr' ? 'Chromium · 0 échec' : 'Chromium · 0 failed',
            ],
            [
              locale === 'fr' ? 'Qualité statique & i18n' : 'ESLint & i18n Parity',
              locale === 'fr' ? `${m.eslintWarnings} avert.` : `${m.eslintWarnings} warn`,
              locale === 'fr' ? `${m.i18nKeysMatched} clés EN/FR vérifiées` : `${m.i18nKeysMatched} EN/FR keys matched`,
            ],
          ].map(([title, value, sub]) => (
            <div key={title} style={SURFACE_STYLE} className="rounded-2xl border p-5 shadow-lg space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-300">{title}</p>
              <p className="text-3xl font-bold text-white">{value}</p>
              <p className="text-xs text-gray-300">{sub}</p>
            </div>
          ))}
        </div>

        <div style={SURFACE_STYLE} className="rounded-2xl border p-6 shadow-lg grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <ScoreBar
              label={locale === 'fr' ? 'Taux de réussite des tests automatisés' : 'Automated Test Pass Rate'}
              value={m.totalTestsPassed}
              max={m.totalTestsPassed}
              displayValue={`${m.totalTestsPassed} / ${m.totalTestsPassed} (100%)`}
            />
            <ScoreBar
              label={locale === 'fr' ? 'Budget précache PWA (limite 700 Kio)' : 'PWA Shell Precache Budget (700 KiB Limit)'}
              value={m.pwaPrecacheKiB}
              max={m.pwaBudgetKiB}
              displayValue={locale === 'fr' ? `~${m.pwaPrecacheKiB} / ${m.pwaBudgetKiB} Kio` : `~${m.pwaPrecacheKiB} / ${m.pwaBudgetKiB} KiB`}
            />
          </div>
          <div className="space-y-3 text-sm text-gray-300">
            <p>
              <strong className="text-white">{locale === 'fr' ? 'Build de production SSR :' : 'Production SSR Build:'}</strong>{' '}
              {m.prerenderedPages} {locale === 'fr' ? 'pages pré-rendues' : 'localized prerendered pages'} ·{' '}
              {m.htmlVerificationChecks} {locale === 'fr' ? 'vérifications HTML publiques réussies' : 'public HTML integrity checks passed'}.
            </p>
            <p>
              <strong className="text-white">{locale === 'fr' ? 'Mise en page responsive :' : 'Responsive Design Verification:'}</strong>{' '}
              {locale === 'fr' ? 'Zéro débordement horizontal ni chevauchement bandeau/chat sur' : 'Zero horizontal overflow or banner/launcher overlap verified across'}{' '}
              <code>{m.viewportsVerified.join(', ')}</code>.
            </p>
          </div>
        </div>
      </section>

      {/* Section 5 — Performance & Accessibility */}
      <section id="performance-a11y" aria-labelledby="perf-heading" className={SECTION_CLASS}>
        <div className="max-w-3xl space-y-1.5">
          <h2 id="perf-heading" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.perfTitle}
          </h2>
          <p className="text-sm sm:text-base text-gray-300">{copy.perfSubtitle}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {[[copy.mobileLabel, mobile], [copy.desktopLabel, desktop]].map(([heading, stats]) => (
            <div key={heading} style={SURFACE_STYLE} className="rounded-2xl border p-6 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white">{heading}</h3>
                <StatusBadge status="verified" locale={locale} />
              </div>
              <div className="grid gap-3">
                <ScoreBar label="Performance" value={stats.performance} />
                <ScoreBar label={locale === 'fr' ? 'Accessibilité' : 'Accessibility'} value={stats.accessibility} />
                <ScoreBar label={locale === 'fr' ? 'Bonnes pratiques' : 'Best Practices'} value={stats.bestPractices} />
                <ScoreBar label="SEO" value={stats.seo} />
              </div>
              <div className="grid grid-cols-5 gap-2 border-t border-white/10 pt-3 text-center text-xs">
                {[
                  ['FCP', stats.fcp],
                  ['LCP', stats.lcp],
                  ['TBT', stats.tbt],
                  ['CLS', stats.cls],
                  ['SI', stats.si],
                ].map(([metric, val]) => (
                  <div key={metric} className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                    <div className="font-semibold text-gray-300">{metric}</div>
                    <div className="mt-0.5 font-bold text-white">{val}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {assessmentsByCategory.accessibility.map((item) => (
            <AssessmentCard key={item.id} item={item} locale={locale} />
          ))}
        </div>

        <div style={SURFACE_STYLE} className="rounded-2xl border p-5 shadow-lg text-sm text-gray-300 leading-relaxed">
          <p className="mb-1 font-bold text-white">{copy.a11yNoteTitle}</p>
          <p>{copy.a11yNoteBody}</p>
        </div>
      </section>

      {/* Section 6 — Continuous Improvement History */}
      <section id="timeline" aria-labelledby="timeline-heading" className={SECTION_CLASS}>
        <div className="max-w-3xl space-y-1.5">
          <h2 id="timeline-heading" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.timelineTitle}
          </h2>
          <p className="text-sm sm:text-base text-gray-300">{copy.timelineSubtitle}</p>
        </div>

        <ImprovementTimeline milestones={trustData.improvementTimeline} locale={locale} />
      </section>

      {/* Section 7 — Evidence, Methodology & Exceptions */}
      <section id="evidence" aria-labelledby="evidence-heading" className={SECTION_CLASS}>
        <div className="max-w-3xl space-y-1.5">
          <h2 id="evidence-heading" className="text-2xl sm:text-3xl font-bold text-white">
            {copy.evidenceTitle}
          </h2>
          <p className="text-sm sm:text-base text-gray-300">{copy.evidenceSubtitle}</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div style={SURFACE_STYLE} className="rounded-2xl border p-6 shadow-lg space-y-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-emerald-300" aria-hidden="true" />
              <h3 className="text-lg font-bold text-white">{copy.remediationNote}</h3>
            </div>
            <p className="text-sm leading-relaxed text-gray-300">{copy.remediationDesc}</p>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-300">
                {copy.testedRoutesTitle}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TESTED_ROUTES.map((routePath) => (
                  <code
                    key={routePath}
                    className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-gray-200"
                  >
                    {routePath}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div style={SURFACE_STYLE} className="rounded-2xl border p-6 shadow-lg space-y-3">
            <h3 className="text-lg font-bold text-white">{copy.exceptionsTitle}</h3>
            <div className="space-y-2.5">
              {trustData.documentedExceptions.map((exc) => (
                <details key={exc.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-white">
                    <span>{exc.title[locale]}</span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-gray-300 shrink-0">
                      {exc.status[locale]}
                    </span>
                  </summary>
                  <p className="mt-2.5 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-gray-300">
                    {exc.summary[locale]}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
