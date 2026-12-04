import React from 'react';
import { useLocation } from 'react-router-dom';
import { Accessibility, ChevronDown, Lock, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { AssessmentCard } from '../components/trust/AssessmentCard.jsx';
import { ImprovementTimeline } from '../components/trust/ImprovementTimeline.jsx';
import { getLocaleFromPath } from '../utils/i18nRouting.js';
import { openPreferences } from '../utils/consentManager.js';
import { getAccent } from '../utils/themeTokens.js';
import trustData from '../data/trustAssessments.json';
import './TrustPage.css';

const COPY = {
  en: {
    title: 'Trust Centre',
    intro: 'How this portfolio handles your data, protects the site, and makes it easier to use.',
    choices: 'Your privacy choices',
    choicesBody: 'Choose whether to allow optional analytics, preferences, or marketing. You can change your choices anytime.',
    manage: 'Manage cookie settings',
    privacy: 'Privacy',
    privacyBody: 'Optional tracking stays off until you allow it. The privacy policy explains what information is collected and how long it is kept.',
    privacyLink: 'Read the privacy policy',
    security: 'Security',
    securityBody: 'HTTPS encrypts your connection. Browser protections and software checks help reduce common security risks.',
    securityLink: 'Report a security concern',
    accessibility: 'Accessibility',
    accessibilityBody: 'The site supports keyboard navigation, visible focus, and a high-contrast theme. If a page is hard to use, share the page and what happened.',
    accessibilityLink: 'Report an accessibility barrier',
    evidence: 'Audit results',
    evidenceIntro: 'See what was tested, when it was checked, and where verification is still needed. A full accessibility assessment also requires manual testing.',
    auditDate: 'Published live audit',
    privacyReports: 'Privacy checks',
    securityReports: 'Security checks',
    accessibilityReports: 'Accessibility and performance checks',
    engineering: 'Automated software tests',
    engineeringBody: 'These are the test counts recorded for the published audit.',
    unit: 'Unit tests',
    api: 'API tests',
    browser: 'Browser tests',
    qaLab: 'Explore the QA Engineering Lab',
    history: 'Audit history and known limits',
    limits: 'Known limits',
  },
  fr: {
    title: 'Centre de confiance',
    intro: 'Découvrez comment ce portfolio traite vos données, protège le site et en facilite l’utilisation.',
    choices: 'Vos choix de confidentialité',
    choicesBody: 'Autorisez les statistiques, les préférences ou le marketing selon vos choix. Vous pouvez les modifier en tout temps.',
    manage: 'Gérer les paramètres des témoins',
    privacy: 'Confidentialité',
    privacyBody: 'Le suivi facultatif reste désactivé jusqu’à votre accord. La politique explique quelles données sont recueillies et combien de temps elles sont conservées.',
    privacyLink: 'Lire la politique de confidentialité',
    security: 'Sécurité',
    securityBody: 'HTTPS chiffre votre connexion. Les protections du navigateur et les vérifications logicielles aident à réduire les risques courants.',
    securityLink: 'Signaler un problème de sécurité',
    accessibility: 'Accessibilité',
    accessibilityBody: 'Le site offre la navigation au clavier, un indicateur de focus visible et un thème à contraste élevé. Si une page est difficile à utiliser, indiquez la page et le problème rencontré.',
    accessibilityLink: 'Signaler un obstacle à l’accessibilité',
    evidence: 'Résultats des audits',
    evidenceIntro: 'Consultez les vérifications effectuées, leurs dates et les points qui restent à confirmer. Une évaluation complète de l’accessibilité exige aussi des tests manuels.',
    auditDate: 'Audit publié du site en ligne',
    privacyReports: 'Vérifications de confidentialité',
    securityReports: 'Vérifications de sécurité',
    accessibilityReports: 'Vérifications de l’accessibilité et de la performance',
    engineering: 'Tests logiciels automatisés',
    engineeringBody: 'Voici les nombres de tests consignés dans l’audit publié.',
    unit: 'Tests unitaires',
    api: 'Tests d’API',
    browser: 'Tests dans le navigateur',
    qaLab: 'Découvrir le labo d’ingénierie qualité',
    history: 'Historique et limites des audits',
    limits: 'Limites connues',
  },
};

const TOPICS = [
  { id: 'privacy', key: 'privacy', Icon: Lock, to: '/privacy' },
  { id: 'cybersecurity', key: 'security', Icon: ShieldCheck, to: '/contact' },
  { id: 'performance-a11y', key: 'accessibility', Icon: Accessibility, to: '/contact' },
];

const REPORT_GROUPS = [
  { key: 'privacyReports', categories: ['privacy'] },
  { key: 'securityReports', categories: ['cybersecurity'] },
  { key: 'accessibilityReports', categories: ['accessibility', 'performance'] },
];

function ReportSection({ id, title, children }) {
  return (
    <details id={id} className="trust-disclosure">
      <summary>
        <span>{title}</span>
        <ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div className="trust-disclosure-body">{children}</div>
    </details>
  );
}

export function TrustPage({ theme }) {
  const { pathname } = useLocation();
  const locale = getLocaleFromPath(pathname);
  const copy = COPY[locale];
  const date = trustData.meta.lastVerifiedDate;
  const auditDate = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-CA' : 'en-CA', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(date));
  const { unitTestsPassed, serverTestsPassed, e2eTestsPassed } = trustData.engineeringMetrics;

  return (
    <div className="trust-page">
      <SEO titleKey="seo.trustTitle" descriptionKey="seo.trustDesc" />

      <header id="overview" className="trust-hero">
        <div className="trust-hero-intro">
          <h1>{copy.title}</h1>
          <p>{copy.intro}</p>
          <a href="#evidence" className="trust-text-link">{copy.evidence}</a>
        </div>
        <section className="trust-choices" aria-labelledby="trust-choices-heading">
          <SlidersHorizontal className="trust-icon" size={23} aria-hidden="true" />
          <h2 id="trust-choices-heading">{copy.choices}</h2>
          <p>{copy.choicesBody}</p>
          <button type="button" className={`trust-choice-button ${getAccent(theme).btnPrimary}`} data-testid="trust-open-preferences" onClick={openPreferences}>
            {copy.manage}
          </button>
        </section>
      </header>

      <div className="trust-topics">
        {TOPICS.map(({ id, key, Icon, to }) => (
          <section key={id} id={id} className="trust-topic" aria-labelledby={`${id}-heading`}>
            <Icon className="trust-icon" size={24} aria-hidden="true" />
            <h2 id={`${id}-heading`}>{copy[key]}</h2>
            <p>{copy[`${key}Body`]}</p>
            <LocalizedLink to={to} className="trust-text-link">{copy[`${key}Link`]}</LocalizedLink>
          </section>
        ))}
      </div>

      <section id="evidence" tabIndex={-1} className="trust-evidence" aria-labelledby="trust-evidence-heading">
        <div className="trust-evidence-intro">
          <h2 id="trust-evidence-heading">{copy.evidence}</h2>
          <p>{copy.evidenceIntro}</p>
          <p className="trust-audit-date">{copy.auditDate} · <time dateTime={date}>{auditDate}</time> UTC</p>
        </div>
        {REPORT_GROUPS.map(({ key, categories }) => (
          <ReportSection key={key} title={copy[key]}>
            <div className="trust-report-grid">
              {trustData.assessments.filter(item => categories.includes(item.category)).map(item => (
                <AssessmentCard key={item.id} item={item} locale={locale} />
              ))}
            </div>
          </ReportSection>
        ))}
        <ReportSection id="engineering" title={copy.engineering}>
          <p>{copy.engineeringBody}</p>
          <dl className="trust-test-counts">
            {[[copy.unit, unitTestsPassed], [copy.api, serverTestsPassed], [copy.browser, e2eTestsPassed]].map(([label, count]) => (
              <div key={label}><dt>{label}</dt><dd>{count}</dd></div>
            ))}
          </dl>
          <LocalizedLink to="/projects/qaLab" className="trust-text-link">{copy.qaLab}</LocalizedLink>
        </ReportSection>
        <ReportSection id="timeline" title={copy.history}>
          <ImprovementTimeline milestones={trustData.improvementTimeline} locale={locale} />
          <h3>{copy.limits}</h3>
          <dl className="trust-limits">
            {trustData.documentedExceptions.map(item => (
              <div key={item.id}>
                <dt>{item.title[locale]}</dt>
                <dd>{item.summary[locale]}</dd>
              </div>
            ))}
          </dl>
        </ReportSection>
      </section>
    </div>
  );
}
