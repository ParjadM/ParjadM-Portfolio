import React from 'react';
import { useLocation } from 'react-router-dom';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { getLocaleFromPath } from '../utils/i18nRouting.js';

const content = {
  en: {
    title: 'Terms of service',
    updated: 'Effective December 1, 2026',
    intro:
      'These Terms of Service govern your access to and use of parjadm.ca, operated by Parjad Minooei (Toronto, Ontario, Canada). By accessing this portfolio or using its interactive browser tools, you agree to these terms and to our Privacy Policy.',
    sections: [
      [
        '1. Scope & Permitted Use',
        [
          'This website showcases software engineering work, technical articles, and interactive browser demonstrations provided for informational, educational, and portfolio evaluation purposes. You may browse pages, run local browser tools, and contact me regarding engineering opportunities or collaborations.',
        ],
      ],
      [
        '2. Acceptable Conduct & Fair-Use Limits',
        [
          'You agree not to misuse APIs or interactive forms, including attempting automated scraping, denial-of-service traffic, unauthorized administrative access, bypassing daily AI/submission rate limits, or submitting unlawful, abusive, infringing, or deceptive material via the contact form or Desktop OS App Store.',
          'App Store submissions are reviewed prior to publication. By submitting an app listing, you confirm you have the right to link it and grant a non-exclusive license to display your app title, description, icon, URL, and author attribution in Desktop OS. Approved or pending listings may be moderated or removed at any time.',
        ],
      ],
      [
        '3. Client-Side Tools, AI Outputs & External Links',
        [
          'Interactive tools such as Algorithm Memorizer (Pyodide WebAssembly), LQFT Benchmark, and Camera FX (MediaPipe) run locally inside your browser and depend on your device capabilities and explicit browser permissions. Desktop OS Weather loads a default forecast on open and only requests browser geolocation when you click to share rounded local coordinates.',
          'AI chat responses, article explanations, job-fit evaluations, and mock interview feedback are automated outputs generated via Google Gemini for educational convenience only and do not constitute professional, legal, or employment guarantees. External websites linked from articles, projects, Tech Hub, or Desktop OS are operated independently by third parties under their own terms and privacy practices.',
        ],
      ],
      [
        '4. Intellectual Property',
        [
          'Unless explicitly stated otherwise or governed by an open-source license on a linked repository, site copy, design layouts, original branding, and articles are the intellectual property of Parjad Minooei.',
        ],
      ],
      [
        '5. Disclaimers, Availability & Governing Law',
        [
          'This portfolio and its experimental tools are provided “as is” without warranties of uninterrupted availability, fitness for a particular purpose, or error-free operation. Features may be updated, rate-limited, or discontinued without prior notice.',
          'These terms are governed by the laws applicable in the Province of Ontario and the federal laws of Canada, without prejudice to mandatory consumer or privacy protections in your jurisdiction.',
        ],
      ],
    ],
    linksHeading: 'Related policies & contact',
    privacyLink: 'Read the Privacy Policy',
    contactLink: 'Contact Parjad Minooei',
  },
  fr: {
    title: 'Conditions d’utilisation',
    updated: 'En vigueur le 1er décembre 2026',
    intro:
      'Les présentes conditions d’utilisation régissent l’accès au site parjadm.ca, exploité par Parjad Minooei (Toronto, Ontario, Canada). En naviguant sur ce portfolio ou en utilisant ses outils interactifs, vous acceptez ces conditions ainsi que notre politique de confidentialité.',
    sections: [
      [
        '1. Portée et utilisation autorisée',
        [
          'Ce site présente des projets de génie logiciel, des articles techniques et des démonstrations interactives dans le navigateur à des fins d’information, d’apprentissage et d’évaluation professionnelle.',
        ],
      ],
      [
        '2. Conduite acceptable et limites d’utilisation',
        [
          'Vous vous engagez à ne pas abuser des interfaces de programmation ni des formulaires (extraction automatisée abusive, surcharge de requêtes, tentative d’accès administrateur non autorisé, contournement des quotas quotidiens ou envoi de contenu illicite ou trompeur via le formulaire de contact ou la boutique du bureau virtuel).',
          'Les propositions d’applications dans le bureau virtuel sont soumises à modération avant publication. En soumettant une fiche, vous confirmez disposer des droits requis et accordez une autorisation non exclusive d’afficher le titre, la description, l’icône, l’URL et le nom d’auteur.',
        ],
      ],
      [
        '3. Outils locaux, réponses d’IA et liens externes',
        [
          'Des outils comme Algorithm Memorizer (Pyodide WebAssembly), LQFT Benchmark et Camera FX (MediaPipe) s’exécutent localement dans votre navigateur selon vos autorisations explicites. L’application météo du bureau virtuel affiche d’abord une prévision par défaut et ne demande votre géolocalisation qu’après un clic explicite.',
          'Les réponses du clavardage IA, résumés d’articles, analyses d’adéquation et entrevues simulées sont générés via Google Gemini à titre indicatif uniquement et ne constituent aucune garantie professionnelle ou juridique. Les sites tiers liés depuis le site demeurent régis par leurs propres conditions et politiques.',
        ],
      ],
      [
        '4. Propriété intellectuelle',
        [
          'Sauf mention contraire ou licence libre propre à un dépôt lié, les textes, mises en page, visuels et articles originaux appartiennent à Parjad Minooei.',
        ],
      ],
      [
        '5. Exonération de garantie et droit applicable',
        [
          'Ce portfolio et ses démonstrations expérimentales sont fournis « tels quels », sans garantie de disponibilité continue ni d’absence d’erreurs, et peuvent être modifiés ou limités à tout moment.',
          'Ces conditions sont régies par les lois applicables en Ontario et les lois fédérales du Canada, sous réserve des dispositions impératives de protection des consommateurs ou des renseignements personnels de votre juridiction.',
        ],
      ],
    ],
    linksHeading: 'Politiques connexes et contact',
    privacyLink: 'Consulter la politique de confidentialité',
    contactLink: 'Contacter Parjad Minooei',
  },
};

export function TermsPage() {
  const locale = getLocaleFromPath(useLocation().pathname);
  const copy = content[locale];
  const linkClass = 'font-medium underline underline-offset-4 hover:opacity-80';

  return (
    <article className="article-page mx-auto max-w-3xl px-5 pt-12 pb-32 md:pb-24 sm:px-8">
      <SEO titleKey="seo.termsTitle" descriptionKey="seo.termsDesc" />
      <header className="mb-10">
        <h1 className="mb-3 text-4xl font-bold text-white">{copy.title}</h1>
        <p className="text-sm text-gray-400">
          <time dateTime="2026-12-01">{copy.updated}</time>
        </p>
        <p className="mt-5 text-lg leading-relaxed text-gray-300">{copy.intro}</p>
      </header>

      {copy.sections.map(([heading, paragraphs]) => (
        <section key={heading} className="mb-8">
          <h2 className="mb-3 text-2xl font-semibold text-white">{heading}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="mb-3 leading-relaxed text-gray-300">
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <section className="mt-10 border-t border-white/10 pt-6">
        <h2 className="mb-3 text-xl font-semibold text-white">{copy.linksHeading}</h2>
        <div className="flex flex-wrap gap-6">
          <LocalizedLink className={linkClass} to="/privacy">
            {copy.privacyLink}
          </LocalizedLink>
          <LocalizedLink className={linkClass} to="/contact">
            {copy.contactLink}
          </LocalizedLink>
        </div>
      </section>
    </article>
  );
}
