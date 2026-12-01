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
    intro: 'I’m Parjad Minooei. This notice explains what happens to information when you visit my portfolio, contact me or use the software on this site. Non-essential browser storage, analytics telemetry and third-party embeds remain blocked until you explicitly grant consent.',
    sections: [
      ['Consent categories & Global Privacy Control (GPC)', [
        'When you first visit, all optional categories (Preferences, Analytics and Marketing) are denied by default. The essential parjadm_consent record saves your choice in local storage. If your browser sends a Global Privacy Control (GPC) signal, non-essential storage remains off unless you explicitly opt in.',
        'Google Consent Mode v2 is initialized in denied mode before page scripts run (ad_storage, ad_user_data, ad_personalization, analytics_storage, functionality_storage and personalization_storage set to denied, with url_passthrough disabled).',
      ]],
      ['Visits, performance and errors', [
        'Vercel hosts the site and receives connection information such as your IP address. Only after you opt in to Analytics consent does the portfolio store a random visitorId in local storage and send page visits (/api/metrics/visit) or Web Vitals measurements (/api/metrics/vitals) to count aggregate visits and browser statistics.',
        'If a runtime error occurs, the site can send diagnostic error logs (message, stack trace, source, page path and browser info) to maintain site reliability. The site removes query strings, fragments and common credential patterns before storage. Alerts can send aggregate error counts. The database caps retained log sizes, and aggregate counters are stored separately from visitor IDs.',
      ]],
      ['Messages and community submissions', [
        'The contact form sends your name, email address, subject and message through my mail provider so I can respond. The database can store a copy of new messages for 180 days, and new copies omit the IP address. Older records may contain an IP address. The site uses IP addresses to limit repeated requests.',
        'In the desktop App Store you can submit an app name, description, URL, optional icon URL, author name and optional email address. Approved listings display the app details and author name publicly.',
      ]],
      ['AI tools and code practice', [
        'The chat, project questions, article explanations, job-fit checker and mock interview forward your prompt and public page context to Google Gemini. The site uses pseudonymous daily request counts to limit abuse. It can reuse cached public article summaries and keep aggregate feature and page statistics. Avoid entering sensitive personal data in prompts. Voice input uses your browser’s speech recognition API.',
        'Algorithm Memorizer runs Python locally via WebAssembly (Pyodide). Cross-session attempt saving uses an HttpOnly progress cookie (__Host-parjadm-progress / parjadm-progress, 180 days) and only activates when Preferences consent is granted. Withdrawing Preferences consent deletes that server session and clears the cookie.',
      ]],
      ['Storage, permissions, MediaPipe and external services', [
        'Withdrawing or withholding Preferences consent keeps theme, language, cursor and Desktop OS work in memory for the current view without writing localStorage or sessionStorage keys. Webfonts are self-hosted, so opening pages does not connect to external Google Fonts servers.',
        'Browser hardware and location permissions (camera, microphone and geolocation) are restricted to first-party origin only and activate strictly after explicit interaction: camera on /camera-fx or Desktop OS Camera, microphone on chatbot voice input, and geolocation only when requesting local weather in Desktop OS. Camera FX (/camera-fx) downloads @mediapipe/tasks-vision runtime files from jsDelivr and hand-tracking weights from Google Cloud Storage (storage.googleapis.com) while processing frames locally on your device.',
        'Project thumbnails and blog cover images load from Cloudinary CDN (res.cloudinary.com) with no-referrer attributes so external image requests do not receive your page referrer, and site headers default to Referrer-Policy: no-referrer outside editorial comment/ad pages. Authenticated administrator uploads use api.cloudinary.com. YouTube embeds and thumbnails in Desktop OS (youtube-nocookie.com / img.youtube.com, operated by Google LLC / Alphabet Inc.), editorial AdSense units (when enabled) and Google AdSense/Funding Choices storage (such as google_auto_fc_cmp_setting) remain blocked and purged until you grant Marketing consent. Blog comments (giscus) load only on explicit click.',
      ]],
      ['Google services & international data transfers', [
        'Depending on which features you use or consent to, connections or user-submitted prompts may involve Google LLC (Alphabet Inc.) services: server-side Google Gemini API (on explicit AI prompt submission), Google AdSense ownership meta verification (passive HTML meta tag only by default) and consent-gated ad scripts when enabled, YouTube embeds (after Marketing consent), and MediaPipe model downloads (when opening Camera FX).',
        'These third-party providers—as well as Vercel hosting, Cloudinary media delivery, MongoDB database infrastructure, mail delivery, jsDelivr, GitHub and weather APIs—may process IP addresses, request metadata or submitted inputs outside Quebec and Canada, including in the United States or other jurisdictions where they operate.',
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
    ads: 'The site uses a static meta tag (google-adsense-account) for AdSense ownership verification without loading pagead2.googlesyndication.com/pagead/js/adsbygoogle.js or any Alphabet ad scripts before consent. Advertising is disabled in default builds. If monetization is enabled in the future and you grant Marketing consent, Google AdSense may serve ads and set cookies or identifiers per Google’s policies (and EEA, UK and Switzerland delivery requires pairing with a Google-certified IAB TCF CMP). You can withdraw Marketing consent at any time.',
    google: 'How Google uses data from partner sites',
    googlePrivacy: 'Google Privacy Policy',
    settings: 'Google ad personalization settings',
    rights: 'Your choices and privacy requests',
    choices: 'You can change or withdraw your consent at any time using the button above or the Privacy & Cookie Settings link in the footer, which immediately purges disabled storage keys and clears the Algorithm Memorizer progress cookie. To request access, correction or deletion of contact messages or server records, use the contact form.',
    contact: 'Contact Parjad about privacy',
  },
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Mise à jour le 1er décembre 2026',
    intro: 'Je m’appelle Parjad Minooei. Cette politique explique comment les données sont traitées lorsque vous visitez mon portfolio, m’écrivez ou utilisez les outils du site. Le stockage non essentiel, la télémétrie analytique et les intégrations tierces demeurent bloqués jusqu’à votre consentement explicite.',
    sections: [
      ['Catégories de consentement et Global Privacy Control (GPC)', [
        'Lors de votre première visite, toutes les catégories optionnelles (Préférences, Analytique et Marketing) sont refusées par défaut. L’enregistrement essentiel parjadm_consent conserve votre choix localement. Si votre navigateur envoie un signal GPC, le suivi non essentiel reste désactivé sauf choix explicite.',
        'Google Consent Mode v2 est initialisé en mode refusé avant tout script (ad_storage, ad_user_data, ad_personalization, analytics_storage, functionality_storage et personalization_storage à denied, avec url_passthrough désactivé).',
      ]],
      ['Visites, performance et erreurs', [
        'Vercel héberge le site et reçoit des données de connexion comme votre adresse IP. Ce n’est qu’après votre consentement Analytique que le site crée un identifiant aléatoire visitorId et transmet les visites (/api/metrics/visit) ou Web Vitals (/api/metrics/vitals).',
        'En cas d’erreur d’exécution, le site peut transmettre un journal technique (message, trace, source, chemin de la page et navigateur). Le site retire les paramètres, les fragments d’URL et les identifiants d’accès courants avant de conserver ces rapports. Les alertes peuvent transmettre le nombre total d’erreurs. La base de données limite la taille des journaux conservés.',
      ]],
      ['Messages et propositions d’applications', [
        'Le formulaire de contact transmet votre nom, votre courriel, l’objet et le message à mon fournisseur de messagerie pour que je puisse vous répondre. La base de données peut conserver une copie des nouveaux messages pendant 180 jours. Cette copie ne contient pas l’adresse IP. Les anciens dossiers peuvent contenir une adresse IP. Le site utilise les adresses IP pour limiter les requêtes répétées.',
        'Dans la boutique du bureau virtuel, une proposition approuvée affiche publiquement les détails de l’application et le nom d’auteur.',
      ]],
      ['Outils d’IA et exercices de programmation', [
        'Les outils d’IA envoient votre requête et le contexte public de la page à mon serveur et à Google Gemini. Le site compte les requêtes par jour à l’aide d’identifiants pseudonymes pour prévenir les abus. Il peut réutiliser des résumés d’articles publics et conserver des statistiques agrégées sur les fonctions et les pages. Évitez d’y saisir des renseignements personnels sensibles.',
        'Algorithm Memorizer exécute Python localement via WebAssembly (Pyodide). La sauvegarde entre sessions utilise un témoin HttpOnly (__Host-parjadm-progress / parjadm-progress, 180 jours) uniquement lorsque le consentement Préférences est accordé. Le retrait du consentement supprime la session et efface ce témoin.',
      ]],
      ['Stockage, autorisations, MediaPipe et services externes', [
        'Si le consentement Préférences est refusé ou retiré, la langue, le thème, le curseur et le bureau virtuel fonctionnent en mémoire sans écrire dans localStorage ni sessionStorage. Les polices sont auto-hébergées sans requête vers Google Fonts.',
        'Les autorisations matérielles et de localisation (caméra, microphone et géolocalisation) sont limitées à l’origine principale et déclenchées uniquement sur action explicite : caméra dans /camera-fx ou le bureau virtuel, microphone pour la dictée vocale du clavardage, et géolocalisation uniquement sur clic météo locale. Camera FX (/camera-fx) télécharge @mediapipe/tasks-vision via jsDelivr et le modèle depuis Google Cloud Storage (storage.googleapis.com) tout en traitant les images localement.',
        'Les miniatures de projets et images de couverture du blogue proviennent du CDN Cloudinary (res.cloudinary.com) avec l’attribut no-referrer afin de ne pas transmettre l’URL de page, et les en-têtes du site appliquent Referrer-Policy: no-referrer hors des pages éditoriales avec commentaires ou annonces. Les téléversements d’administration utilisent api.cloudinary.com. Les lecteurs YouTube (youtube-nocookie.com / img.youtube.com, Google LLC / Alphabet Inc.), les annonces éditoriales et les clés locales Google (comme google_auto_fc_cmp_setting) demeurent bloqués et purgés sans consentement Marketing. Les commentaires (giscus) ne se chargent qu’après un clic explicite.',
      ]],
      ['Services Google et transferts internationaux de données', [
        'Selon les fonctionnalités utilisées ou vos consentements, certains traitements peuvent faire appel aux services de Google LLC (Alphabet Inc.) : l’API Google Gemini côté serveur lors de requêtes d’IA, la balise méta passive de vérification AdSense (sans script publicitaire par défaut) et la diffusion d’annonces après consentement si activée, les lecteurs YouTube (après consentement Marketing) et le téléchargement de modèles MediaPipe sur Camera FX.',
        'Ces fournisseurs tiers — ainsi que Vercel, Cloudinary, MongoDB, le service de messagerie, jsDelivr, GitHub et les services météo — peuvent traiter des adresses IP, métadonnées techniques ou requêtes soumises à l’extérieur du Québec et du Canada, notamment aux États-Unis ou dans d’autres juridictions où ils exercent leurs activités.',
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
    ads: 'Le site utilise une balise méta statique (google-adsense-account) pour vérifier la propriété AdSense sans charger pagead2.googlesyndication.com/pagead/js/adsbygoogle.js ni aucun script publicitaire d’Alphabet avant consentement. La publicité est désactivée par défaut. Si elle est activée ultérieurement avec votre consentement Marketing, Google AdSense pourra diffuser des annonces selon les règles de Google (et une diffusion dans l’EEE, au Royaume-Uni ou en Suisse exige une CMP certifiée par Google conforme au cadre IAB TCF). Vous pouvez retirer ce consentement à tout moment.',
    google: 'Utilisation des données de sites partenaires par Google',
    googlePrivacy: 'Politique de confidentialité de Google',
    settings: 'Paramètres de personnalisation des annonces Google',
    rights: 'Vos choix et vos demandes',
    choices: 'Vous pouvez modifier ou retirer votre consentement à tout moment via les boutons ci-dessus ou le lien Paramètres de confidentialité dans le pied de page, ce qui purge immédiatement les stockages désactivés et efface le témoin d’Algorithm Memorizer. Utilisez le formulaire de contact pour toute demande d’accès ou de suppression.',
    contact: 'Contacter Parjad au sujet de la confidentialité',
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
    <article className="article-page mx-auto max-w-3xl px-5 py-12 sm:px-8">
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
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            {copy.manageBtn}
          </button>
          {(consentState.decided || hasOptionalGranted) && (
            <button
              type="button"
              data-testid="privacy-withdraw-consent"
              onClick={withdrawConsent}
              className="rounded-xl border border-rose-500/50 bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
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
        <LocalizedLink className={linkClass} to="/contact">{copy.contact}</LocalizedLink>
      </section>
    </article>
  );
}
