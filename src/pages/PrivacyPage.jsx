import React, { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { getLocaleFromPath } from '../utils/i18nRouting.js';
import { TRACKER_INVENTORY } from '../utils/trackerInventory.js';
import {
  getConsentState,
  getServerConsentState,
  openPreferences,
  subscribeConsent,
  withdrawConsent,
} from '../utils/consentManager.js';

const notice = {
  en: {
    title: 'Privacy policy',
    updated: 'Updated December 1, 2026',
    intro: 'Data controller: Parjad Minooei (Toronto, Ontario, Canada — independent operator of parjadm.ca). This notice explains what personal and technical information is processed when you browse this portfolio, submit forms, or use browser tools, along with legal bases, exact retention periods, deletion mechanisms, third-party processors, and cross-border transfers. Non-essential browser storage, analytics telemetry, and third-party embeds remain blocked until you explicitly grant consent.',
    sections: [
      ['Data controller, lawful bases & Global Privacy Control (GPC)', [
        'For processing on parjadm.ca, Parjad Minooei acts as data controller in Toronto, Ontario, Canada (reach me via the privacy request link on /contact; verifiable privacy requests are answered within 30 days under Canada’s federal PIPEDA, applicable provincial privacy laws including Quebec Law 25 where applicable, GDPR/UK GDPR, and applicable US state privacy laws). Processing relies strictly on explicit opt-in consent for optional Preferences, Analytics, and Marketing features, user request / pre-contractual communication for contact inquiries and app submissions, and strict necessity / security legitimate interest for hosting reliability and abuse prevention.',
        'When you first visit, all optional categories (Preferences, Analytics and Marketing) are denied by default. The essential parjadm_consent record saves your choice in local storage. If your browser sends a Global Privacy Control (GPC) signal, non-essential storage remains off unless you explicitly opt in. I do not sell or share personal information for cross-context behavioral advertising.',
        'Google Consent Mode v2 is initialized before page scripts run with all optional advertising, analytics, and personalization signals set to denied (ad_storage, ad_user_data, ad_personalization, analytics_storage, functionality_storage and personalization_storage, plus url_passthrough disabled and ads_data_redaction enabled), while essential security_storage remains granted for authentication, fraud prevention, and abuse protection.',
      ]],
      ['Visits, performance and diagnostic logs (caps & retention)', [
        'Vercel hosts the site and receives connection information such as your IP address in standard edge logs. Only after you opt in to Analytics consent does the portfolio store a random pseudonymous visitorId in local storage and send page visits (/api/metrics/visit) or Web Vitals measurements (/api/metrics/vitals). AccessLog records (path, method, browser/OS family, user-agent, timestamp, visitorId) are capped at 5 MB / 1,000 entries and WebVital records at 5 MB / 2,000 entries via circular MongoDB capped collections; aggregate daily/path counters remain non-identifying unless purged on request.',
        'If a runtime error occurs, the site can send diagnostic error logs (message, stack trace, source, URL path and browser user-agent) to maintain site reliability. Query strings, fragments, Bearer tokens, JWTs and email addresses are scrubbed before storage. ClientError is capped at 5 MB / 500 entries, and aggregate spike alerts may notify the operator via email or configured webhook.',
      ]],
      ['Messages, community submissions & retention periods', [
        'Contact form (/api/contact): transmits your name, email address, subject and message through the configured SMTP mail provider (e.g., Gmail SMTP) to respond to your inquiry, and stores a copy in MongoDB when database storage is active with an automatic 180-day TTL (expiresAt) omitting your IP address (legacy historical records predating TTL retain defaults until removed upon request). Hourly rate-limiting uses a one-way SHA-256 hash of your IP address.',
        'Desktop App Store (/api/apps/submit): collects app title, description, HTTPS URL, optional icon URL, author name, optional email address, and submission IP (submittedIp) strictly for moderation review and spam prevention. Approved listings display the app metadata and author name publicly until removed by the owner or upon deletion request.',
        'Administrator authentication (/admin): protected by a strict 30-minute HttpOnly SameSite=Strict cookie (__Host-parjadm-admin / parjadm-admin) and an AuditLog capped at 2 MB / 1,000 entries.',
      ]],
      ['AI tools, Python sandbox & retention guarantees', [
        'Chat, project questions, job fit checks and mock interviews may send your text, recent exchanges and relevant public portfolio details to Google Gemini. A debrief uses up to 20 completed exchanges. For a blog explanation, the server sends published article text. FAQ and static replies need no Gemini request.',
        'The site counts requests by hashing the feature, IP address and UTC date together. It records aggregate counts by feature, source and public page category. The site does not store chat or interview transcripts in user profiles or share personalized replies through its cache. It may reuse public article explanations until they expire or the article or cache changes.',
        'Avoid sharing sensitive information. The portfolio does not use private contact submissions to train AI models. Dictation and playback use browser speech services. Depending on your browser, dictation may send audio to a remote speech service.',
        'Algorithm Memorizer runs Python locally via WebAssembly (Pyodide). Cross-session attempt saving uses an HttpOnly progress cookie (__Host-parjadm-progress / parjadm-progress, 180-day server TTL) paired with attempt records under your pseudonymous ID and only activates when Preferences consent is granted. Withdrawing Preferences consent immediately deletes that server session and clears the HTTP cookie.',
      ]],
      ['Storage, permissions, CDN assets & external services', [
        'Withdrawing or withholding Preferences consent keeps theme, language, cursor and Desktop OS work in memory for the current view without writing localStorage or sessionStorage keys. Webfonts are self-hosted (@fontsource-variable/outfit), so opening pages does not connect to Google Fonts servers.',
        'Browser hardware and location permissions (camera, microphone and geolocation) are restricted to first-party origin only and activate strictly after explicit interaction: camera on /projects/cameraFx or Desktop OS Camera, microphone on chatbot voice input, and geolocation only when clicking to share coordinates rounded to two decimal places in Desktop OS Weather (after its initial default forecast load). Camera FX (/projects/cameraFx) downloads @mediapipe/tasks-vision runtime files from jsDelivr and hand-tracking weights from Google Cloud Storage (storage.googleapis.com) while processing frames locally on your device.',
        'Portfolio project thumbnails and blog cover images load from Cloudinary CDN (res.cloudinary.com) with referrerPolicy="no-referrer" so external image requests do not receive your page URL, and HTTP headers default to Referrer-Policy: no-referrer outside editorial comment/ad routes. Authenticated administrator uploads use api.cloudinary.com. On /stats, public open-source profile cards load your browser image request from GitHub avatars (avatars.githubusercontent.com). YouTube embeds and thumbnails in Desktop OS (youtube-nocookie.com / img.youtube.com, operated by Google LLC / Alphabet Inc.), editorial AdSense units (when enabled), and Google AdSense/Funding Choices storage (such as google_auto_fc_cmp_setting) remain blocked and purged until you grant Marketing consent. Blog comments (giscus) load only on explicit click.',
      ]],
      ['Google services, certified CMP readiness & international transfers', [
        'Depending on which features you use or consent to, connections or user-submitted prompts may involve Google LLC (Alphabet Inc.) services: server-side Google Gemini API (on explicit AI prompt submission), Google AdSense ownership meta verification (passive HTML meta tag only by default) and consent-gated ad scripts / Google Privacy & Messaging CMP when monetization is enabled, YouTube embeds (after Marketing consent), and MediaPipe model downloads (when starting hand tracking in Camera FX). Outside European consent-message regions, this site keeps first-party privacy controls active and fails closed until consent is granted.',
        'These third-party providers—as well as Vercel hosting, Cloudinary media delivery, MongoDB Atlas database infrastructure, SMTP mail delivery, Slack webhook error alerts (if configured), jsDelivr, GitHub, Dev.to, Hacker News and Open-Meteo / Nominatim weather APIs—may process IP addresses, request metadata or submitted inputs outside Ontario and Canada, including in the United States or other jurisdictions where they operate under contractual and technical safeguards (TLS encryption, origin scoping, and referrer minimization).',
      ]],
    ],
    controlsTitle: 'Your consent settings',
    controlsStatus: 'Current status',
    documentedLabel: 'Tracked mechanisms documented',
    manageBtn: 'Manage cookie & privacy preferences',
    withdrawBtn: 'Withdraw non-essential consent',
    decidedText: 'Saved choice',
    undecidedText: 'No optional tracking allowed (default denied)',
    onLabel: 'ON',
    offLabel: 'OFF',
    catNames: { necessary: 'necessary', preferences: 'preferences', analytics: 'analytics', marketing: 'marketing' },
    methodNames: { accept_all: 'accept all', reject_all: 'reject all', custom: 'custom', withdrawn: 'withdrawn' },
    adsTitle: 'Advertising & site verification',
    ads: 'The site uses a static meta tag (google-adsense-account) for AdSense ownership verification without loading pagead2.googlesyndication.com/pagead/js/adsbygoogle.js or any Alphabet ad scripts before consent. Advertising is disabled in default builds. If monetization is enabled in the future and you grant Marketing consent, Google AdSense may serve ads and set cookies or identifiers per Google’s policies (EEA, UK and Switzerland delivery pairs with a Google-certified IAB TCF v2.4 CMP while non-European visitors retain first-party consent controls). You can withdraw Marketing consent at any time.',
    google: 'How Google uses data from partner sites',
    googlePrivacy: 'Google Privacy Policy',
    settings: 'Google ad personalization settings',
    rights: 'Your choices, data subject rights & deletion requests',
    choices: 'You can change or withdraw your consent at any time using the buttons above or Privacy & Cookie Settings in the footer, which immediately purges disabled local/session storage keys and clears the Algorithm Memorizer progress cookie. Depending on your jurisdiction (including Canada’s PIPEDA, applicable provincial laws such as Quebec Law 25 where applicable, GDPR/UK GDPR, and US state laws), you may request confirmation, access, correction, portability, or deletion of personal data such as contact messages, community App Store submissions, or linked practice attempts via the contact form below (requests are addressed within 30 days).',
    contact: 'Contact Parjad about privacy',
    terms: 'Terms of service',
  },
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Mise à jour le 1er décembre 2026',
    intro: 'Responsable du traitement : Parjad Minooei (Toronto, Ontario, Canada — exploitant indépendant de parjadm.ca). Cette politique explique quelles données personnelles et techniques sont traitées lors de la navigation, des envois de formulaires ou de l’utilisation des outils, ainsi que les bases légales, durées de conservation, modalités de suppression et transferts internationaux. Le stockage non essentiel, la télémétrie analytique et les intégrations tierces demeurent bloqués jusqu’à votre consentement explicite.',
    sections: [
      ['Responsable du traitement, bases légales et Global Privacy Control (GPC)', [
        'Pour l’ensemble des traitements sur parjadm.ca, Parjad Minooei agit comme responsable du traitement à Toronto, Ontario, Canada (joignable via le formulaire /fr/contact ; toute demande vérifiable est traitée dans un délai de 30 jours conformément à la LPRPDE fédérale du Canada, aux lois provinciales applicables dont la Loi 25 du Québec le cas échéant, au RGPD et aux lois américaines applicables). Les traitements reposent sur votre consentement explicite pour les catégories Préférences, Analytique et Marketing, sur votre demande pour le formulaire de contact et la boutique d’applications, et sur l’intérêt légitime strict de sécurité et fiabilité.',
        'Lors de votre première visite, toutes les catégories optionnelles (Préférences, Analytique et Marketing) sont refusées par défaut. L’enregistrement essentiel parjadm_consent conserve votre choix localement. Si votre navigateur envoie un signal GPC, le suivi non essentiel reste désactivé sauf choix explicite. Aucune donnée personnelle n’est vendue ni partagée pour de la publicité comportementale multi-sites.',
        'Google Consent Mode v2 est initialisé avant tout script avec toutes les catégories optionnelles à denied (ad_storage, ad_user_data, ad_personalization, analytics_storage, functionality_storage et personalization_storage, avec url_passthrough désactivé et ads_data_redaction activé), tandis que security_storage reste activé (granted) uniquement pour les fonctions de sécurité essentielles.',
      ]],
      ['Visites, performance et journaux techniques (limites et conservation)', [
        'Vercel héberge le site et reçoit des données de connexion comme votre adresse IP dans les journaux réseau. Ce n’est qu’après votre consentement Analytique que le site crée un identifiant aléatoire pseudonyme visitorId et transmet les visites (/api/metrics/visit) ou Web Vitals (/api/metrics/vitals). Les journaux AccessLog (chemin, méthode, navigateur/OS, agent utilisateur, horodatage, visitorId) sont plafonnés à 5 Mo / 1 000 documents et WebVital à 5 Mo / 2 000 documents ; les compteurs agrégés quotidiens demeurent non nominatifs sauf suppression sur demande.',
        'En cas d’erreur d’exécution, le site peut transmettre un journal technique (message, trace, source, chemin de page et navigateur). Le site retire les paramètres d’URL, fragments, jetons JWT/Bearer et courriels avant stockage. La collection ClientError est plafonnée à 5 Mo / 500 entrées et peut déclencher une alerte agrégée par courriel ou webhook.',
      ]],
      ['Messages, propositions d’applications et durées de conservation', [
        'Formulaire de contact (/api/contact) : transmet votre nom, courriel, objet et message via le fournisseur SMTP configuré afin de vous répondre, et conserve une copie lorsque la base MongoDB est active avec une expiration automatique de 180 jours (expiresAt) sans adresse IP (d’anciens dossiers antérieurs à cette règle demeurent selon leur état initial jusqu’à suppression sur demande). La limitation horaire utilise un hachage unidirectionnel SHA-256 de votre adresse IP.',
        'Boutique du bureau virtuel (/api/apps/submit) : recueille le titre, la description, l’URL HTTPS, l’icône optionnelle, le nom d’auteur, le courriel optionnel et l’adresse IP de soumission (submittedIp) aux seules fins de modération et prévention des abus. Les fiches approuvées restent publiques jusqu’au retrait par le propriétaire ou sur demande.',
        'Administration (/admin) : protégée par un témoin HttpOnly SameSite=Strict de 30 minutes (__Host-parjadm-admin / parjadm-admin) et un journal AuditLog plafonné à 2 Mo / 1 000 entrées.',
      ]],
      ['Outils d’IA, bac à sable Python et garanties', [
        'La discussion, les questions sur les projets, l’analyse des offres et l’entrevue simulée peuvent envoyer à Google Gemini votre texte, les échanges récents et les renseignements publics pertinents du portfolio. Le bilan porte sur un maximum de 20 échanges terminés. Pour expliquer un article, le serveur transmet du texte publié. Les réponses statiques et celles de la FAQ ne nécessitent aucun appel à Gemini.',
        'Le site compte les requêtes au moyen d’un hachage de la fonctionnalité, de l’adresse IP et de la date UTC. Il conserve des statistiques agrégées par fonctionnalité, source et catégorie de page publique. Le site ne conserve pas les discussions et les entrevues dans les profils et ne partage pas les réponses personnalisées par le cache. Il peut réutiliser les explications d’articles publics jusqu’à leur expiration, à une modification de l’article ou à la réinitialisation du cache.',
        'Évitez de transmettre des renseignements sensibles. Le portfolio n’utilise pas vos messages privés pour entraîner des modèles d’IA. La dictée et la lecture vocale utilisent les services du navigateur. Selon le navigateur, la dictée peut envoyer le son à un service distant de reconnaissance vocale.',
        'Algorithm Memorizer exécute Python localement via WebAssembly (Pyodide). La sauvegarde entre sessions utilise un témoin HttpOnly (__Host-parjadm-progress / parjadm-progress, durée serveur 180 jours) lié aux tentatives pseudonymes uniquement lorsque le consentement Préférences est accordé. Le retrait supprime immédiatement cette session serveur et efface le témoin.',
      ]],
      ['Stockage, autorisations, CDN et services externes', [
        'Si le consentement Préférences est refusé ou retiré, la langue, le thème, le curseur et le bureau virtuel fonctionnent en mémoire sans écrire dans localStorage ni sessionStorage. Les polices sont auto-hébergées (@fontsource-variable/outfit) sans requête vers Google Fonts.',
        'Les autorisations matérielles et de localisation (caméra, microphone et géolocalisation) sont limitées à l’origine principale et déclenchées uniquement sur action explicite : caméra dans /projects/cameraFx ou le bureau virtuel, microphone pour la dictée vocale, et géolocalisation uniquement sur clic météo locale (coordonnées arrondies à deux décimales, après la prévision initiale par défaut). Camera FX (/projects/cameraFx) télécharge @mediapipe/tasks-vision via jsDelivr et le modèle depuis Google Cloud Storage (storage.googleapis.com) tout en traitant les images localement.',
        'Les miniatures et couvertures du blogue proviennent du CDN Cloudinary (res.cloudinary.com) avec referrerPolicy="no-referrer" afin de ne pas transmettre l’URL de page, et les en-têtes appliquent Referrer-Policy: no-referrer hors des pages éditoriales avec commentaires ou annonces. Sur /fr/stats, les avatars publics chargent depuis avatars.githubusercontent.com. Les lecteurs YouTube (youtube-nocookie.com / img.youtube.com, Google LLC / Alphabet Inc.), les annonces éditoriales et les clés locales Google (comme google_auto_fc_cmp_setting) demeurent bloqués et purgés sans consentement Marketing. Les commentaires (giscus) ne se chargent qu’après un clic explicite.',
      ]],
      ['Services Google, CMP certifiée et transferts internationaux', [
        'Selon les fonctionnalités utilisées ou vos consentements, certains traitements peuvent faire appel aux services de Google LLC (Alphabet Inc.) : l’API Google Gemini côté serveur lors de requêtes d’IA, la balise méta passive de vérification AdSense (sans script publicitaire par défaut) et la diffusion d’annonces / Google Privacy & Messaging si activés, les lecteurs YouTube (après consentement Marketing) et le téléchargement de modèles MediaPipe au démarrage du suivi des mains dans Camera FX. À l’extérieur des régions couvertes par les messages européens de Google, le site maintient ses contrôles internes actifs et bloqués par défaut.',
        'Ces fournisseurs tiers — ainsi que Vercel, Cloudinary, MongoDB Atlas, la messagerie SMTP, les alertes webhook Slack (si configurées), jsDelivr, GitHub, Dev.to, Hacker News et Open-Meteo / Nominatim — peuvent traiter des adresses IP, métadonnées ou requêtes à l’extérieur de l’Ontario et du Canada, notamment aux États-Unis ou ailleurs, sous garanties techniques de chiffrement TLS et minimisation des référents.',
      ]],
    ],
    controlsTitle: 'Vos paramètres de consentement',
    controlsStatus: 'État actuel',
    documentedLabel: 'Mécanismes documentés',
    manageBtn: 'Gérer les préférences de témoins et de confidentialité',
    withdrawBtn: 'Retirer le consentement non essentiel',
    decidedText: 'Choix enregistré',
    undecidedText: 'Aucun suivi optionnel autorisé (refus par défaut)',
    onLabel: 'Activé',
    offLabel: 'Désactivé',
    catNames: { necessary: 'nécessaire', preferences: 'préférences', analytics: 'analytique', marketing: 'marketing' },
    methodNames: { accept_all: 'tout accepter', reject_all: 'tout refuser', custom: 'personnalisé', withdrawn: 'retiré' },
    adsTitle: 'Publicité et vérification du site',
    ads: 'Le site utilise une balise méta statique (google-adsense-account) pour vérifier la propriété AdSense sans charger pagead2.googlesyndication.com/pagead/js/adsbygoogle.js ni aucun script publicitaire d’Alphabet avant consentement. La publicité est désactivée par défaut. Si elle est activée ultérieurement avec votre consentement Marketing, Google AdSense pourra diffuser des annonces selon les règles de Google (une diffusion dans l’EEE, au Royaume-Uni ou en Suisse s’appuie sur une CMP certifiée par Google conforme au cadre IAB TCF v2.4, tandis que les visiteurs hors Europe conservent nos contrôles internes). Vous pouvez retirer ce consentement à tout moment.',
    google: 'Utilisation des données de sites partenaires par Google',
    googlePrivacy: 'Politique de confidentialité de Google',
    settings: 'Paramètres de personnalisation des annonces Google',
    rights: 'Vos choix, vos droits et demandes de suppression',
    choices: 'Vous pouvez modifier ou retirer votre consentement à tout moment via les boutons ci-dessus ou le lien Paramètres de confidentialité dans le pied de page, ce qui purge immédiatement les stockages désactivés et efface le témoin d’Algorithm Memorizer. Selon votre juridiction (LPRPDE fédérale du Canada, lois provinciales applicables dont la Loi 25 du Québec le cas échéant, RGPD et lois américaines), vous pouvez demander l’accès, la rectification, la portabilité ou la suppression de vos messages, fiches d’applications ou tentatives liées via le formulaire de contact ci-dessous (réponse sous 30 jours).',
    contact: 'Contacter Parjad au sujet de la confidentialité',
    terms: 'Conditions d’utilisation',
  },
};

export function PrivacyPage() {
  const locale = getLocaleFromPath(useLocation().pathname);
  const copy = notice[locale];
  const consentState = useSyncExternalStore(subscribeConsent, getConsentState, getServerConsentState);
  const hasOptionalGranted = Boolean(
    consentState.categories?.preferences ||
      consentState.categories?.analytics ||
      consentState.categories?.marketing,
  );
  const linkClass = 'font-medium underline underline-offset-4';
  return (
    <article className="article-page mx-auto max-w-3xl px-5 pt-12 pb-32 md:pb-24 sm:px-8">
      <SEO titleKey="seo.privacyTitle" descriptionKey="seo.privacyDesc" />
      <header className="mb-10">
        <h1 className="mb-3 text-4xl font-bold text-white">{copy.title}</h1>
        <p className="text-sm text-gray-400"><time dateTime="2026-12-01">{copy.updated}</time></p>
        <p className="mt-5 text-lg leading-relaxed text-gray-300">{copy.intro}</p>
      </header>

      <section
        data-testid="privacy-controls-card"
        className="mb-10 rounded-2xl border border-white/15 bg-white/[0.04] p-5"
      >
        <h2 className="text-xl font-semibold text-white">{copy.controlsTitle}</h2>
        <p className="mt-1.5 text-sm text-gray-300">
          {copy.controlsStatus}:{' '}
          <strong className="text-white">
            {consentState.decided
              ? `${copy.decidedText} (${copy.methodNames[consentState.method] || consentState.method || copy.methodNames.custom})`
              : copy.undecidedText}
          </strong>
          {' · '}
          {Object.entries(consentState.categories)
            .map(([k, v]) => `${copy.catNames[k] || k}: ${v ? copy.onLabel : copy.offLabel}`)
            .join(', ')}
        </p>
        <p className="mt-1 text-xs text-gray-400">
          {copy.documentedLabel}: {TRACKER_INVENTORY.length}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            data-testid="privacy-open-preferences"
            onClick={openPreferences}
            className="theme-action min-h-11 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {copy.manageBtn}
          </button>
          {(consentState.decided || hasOptionalGranted) && (
            <button
              type="button"
              data-testid="privacy-withdraw-consent"
              onClick={withdrawConsent}
              className="theme-action min-h-11 rounded-xl border border-rose-500/50 bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800"
            >
              {copy.withdrawBtn}
            </button>
          )}
        </div>
      </section>

      {copy.sections.map(([title, paragraphs]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 text-2xl font-semibold text-white">{title}</h2>
          {paragraphs.map((body) => <p key={body} className="mb-3 leading-relaxed text-gray-300">{body}</p>)}
        </section>
      ))}
      <section className="mb-8">
        <h2 className="mb-3 text-2xl font-semibold text-white">{copy.adsTitle}</h2>
        <p className="mb-3 leading-relaxed text-gray-300">{copy.ads}</p>
        <ul className="space-y-2">
          <li><a className={linkClass} href={`https://policies.google.com/technologies/partner-sites?hl=${locale}`}>{copy.google}</a></li>
          <li><a className={linkClass} href={`https://policies.google.com/privacy?hl=${locale}`}>{copy.googlePrivacy}</a></li>
          <li><a className={linkClass} href="https://myadcenter.google.com/">{copy.settings}</a></li>
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-semibold text-white">{copy.rights}</h2>
        <p className="mb-3 leading-relaxed text-gray-300">{copy.choices}</p>
        <div className="flex flex-wrap gap-6">
          <LocalizedLink className={linkClass} to="/contact">{copy.contact}</LocalizedLink>
          <LocalizedLink className={linkClass} to="/terms">{copy.terms}</LocalizedLink>
        </div>
      </section>
    </article>
  );
}
