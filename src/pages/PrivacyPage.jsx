import React from 'react';
import { useLocation } from 'react-router-dom';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { getLocaleFromPath } from '../utils/i18nRouting.js';

const notice = {
  en: {
    title: 'Privacy policy',
    updated: 'Updated November 24, 2026',
    intro: 'I’m Parjad Minooei. This notice explains what happens to information when you visit my portfolio, contact me or use the software on this site.',
    sections: [
      ['Visits, performance and errors', [
        'Vercel hosts the site and receives connection information such as your IP address. The portfolio stores a random visitor ID in your browser’s local storage. My server uses the ID, page path, time and browser information to count visits and returning browsers, break down traffic by browser and operating system, and show aggregate site statistics. A visitor count represents browsers, and one person can have more than one ID.',
        'The site sends page speed and responsiveness measurements with the page path and visitor ID when available. If a browser error occurs, it can send the error message, stack, source, page URL and browser information. Samples may go to my configured error-alert service or email. The database limits the size of the access, performance and error logs. Aggregate counts and visitor IDs are stored separately.',
      ]],
      ['Messages and community submissions', [
        'The contact form sends your name, email address, subject and message through my mail provider so I can respond. When the database is available it also stores a copy with your IP address. The site uses IP addresses or browser IDs to limit repeated requests.',
        'In the desktop App Store you can submit an app name, description, URL, optional icon URL, author name and optional email address. Your IP address is recorded for moderation. Approved listings display the app details and author name publicly. The optional email address and submission IP are kept in the moderation record.',
      ]],
      ['AI tools and code practice', [
        'The chat, project questions, article explanations, job-fit checker and mock interview use a common answering service. A request can send your text, recent conversation, page context, interview transcript or pasted job description to my server and to Google Gemini. The server can reuse cached answers and record usage counts, page paths and a normalized excerpt of up to 60 characters from a request. Please leave private details out of prompts. Voice input uses your browser’s speech service, which may process audio remotely.',
        'Algorithm Memorizer runs Python in your browser. To show your progress it sends an attempt’s exercise, difficulty, timing, result and test details, including short outputs or errors, with a browser ID. The server stores a hash of this ID alongside the results. Clearing site data breaks the connection between this browser and its previous results.',
      ]],
      ['Storage, permissions and external services', [
        'Local storage remembers settings such as language, theme and cursor. The simulated desktop can also keep notes, files, photos and window settings in this browser. Session storage and the service worker help the interface resume and cache pages and assets. Camera FX processes frames on your device. Camera features and voice input require browser permission.',
        'The weather app can show a default forecast. If you choose local weather it sends coordinates to Open-Meteo for the forecast and OpenStreetMap’s Nominatim for a place name. You can revoke location, microphone or camera access in your browser’s site settings.',
        'Opening features may connect your browser to external services, including YouTube for video, DEV and Hacker News for news, and jsDelivr and Google for software and model files. Embedded sites and externally hosted images receive normal connection information and may use their own storage. When comments are enabled, giscus loads GitHub Discussions. If you post a comment, it appears under your GitHub account.',
      ]],
    ],
    adsTitle: 'Planned advertising',
    ads: 'The site has advertising disabled. If I introduce AdSense, Google and its advertising partners may use cookies, web beacons, IP addresses and other identifiers to serve and measure ads, prevent abuse and, with the relevant choices, personalize ads based on previous visits here or to other websites. Before serving ads I will identify participating vendors and provide applicable consent and withdrawal controls. Google also lets you manage ad personalization directly.',
    google: 'How Google uses data from partner sites',
    settings: 'Google ad personalization settings',
    rights: 'Your choices and privacy requests',
    choices: 'You can clear local storage and cached site data in your browser. This resets local preferences and saved desktop work. Server records, such as a contact message, are separate. To ask about access, correction, retention or deletion, use my contact form and identify the feature or message involved. For a public comment you can also use your GitHub account to manage it.',
    contact: 'Contact Parjad about privacy',
  },
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Mise à jour le 24 novembre 2026',
    intro: 'Je m’appelle Parjad Minooei. Cette politique explique comment j’utilise les renseignements recueillis lorsque vous visitez mon portfolio, m’écrivez ou utilisez les logiciels du site.',
    sections: [
      ['Visites, performance et erreurs', [
        'Vercel héberge le site et reçoit des renseignements de connexion, dont votre adresse IP. Le portfolio enregistre un identifiant aléatoire dans le stockage local de votre navigateur. Mon serveur utilise cet identifiant, le chemin de la page, l’heure et les renseignements sur le navigateur pour compter les visites et les retours, répartir le trafic par navigateur et système d’exploitation, et présenter des statistiques agrégées. Une personne utilisant plusieurs navigateurs peut être comptée plusieurs fois.',
        'Le site transmet des mesures de vitesse et de réactivité avec le chemin de la page et, si disponible, l’identifiant du navigateur. En cas d’erreur, il peut envoyer le message d’erreur, la trace d’exécution, la source, l’URL et les renseignements sur le navigateur. Mon service d’alerte ou ma messagerie peuvent recevoir des échantillons. La base de données limite la taille des journaux d’accès, de performance et d’erreurs. Les totaux et les identifiants sont conservés séparément.',
      ]],
      ['Messages et propositions d’applications', [
        'Le formulaire de contact transmet votre nom, votre courriel, l’objet et le message à mon service de messagerie pour que je puisse vous répondre. Lorsque la base de données est disponible, elle conserve aussi une copie avec votre adresse IP. Le site utilise l’adresse IP ou un identifiant du navigateur pour limiter les requêtes répétées.',
        'Dans la boutique du bureau virtuel, vous pouvez proposer un nom d’application, une description, une URL, une URL d’icône facultative, un nom d’auteur et un courriel facultatif. Votre adresse IP est consignée à des fins de modération. Une fiche approuvée affiche publiquement les détails de l’application et le nom d’auteur. Le courriel facultatif et l’adresse IP demeurent dans le dossier de modération.',
      ]],
      ['Outils d’IA et exercices de programmation', [
        'Le clavardage, les questions sur les projets, les explications d’articles, la comparaison avec une offre d’emploi et la simulation d’entrevue utilisent le même service. Une demande peut transmettre à mon serveur et à Google Gemini votre texte, des échanges récents, le contexte de la page, une transcription d’entrevue ou l’offre d’emploi collée. Le serveur peut réutiliser des réponses en cache et consigner le nombre de demandes, les pages et un extrait normalisé de la demande allant jusqu’à 60 caractères. Évitez de saisir des renseignements confidentiels. La saisie vocale utilise le service de reconnaissance de votre navigateur, qui peut traiter le son à distance.',
        'Algorithm Memorizer exécute Python dans votre navigateur. Pour suivre votre progression, il envoie l’exercice, sa difficulté, le temps, le résultat et des détails de test, dont de courts extraits de sortie ou d’erreur, avec un identifiant du navigateur. Le serveur conserve une empreinte de cet identifiant avec les résultats. Effacer les données du site rompt le lien entre ce navigateur et vos anciens résultats.',
      ]],
      ['Stockage, autorisations et services externes', [
        'Le stockage local mémorise entre autres la langue, le thème et le curseur. Le bureau virtuel peut aussi conserver des notes, des fichiers, des photos et la disposition des fenêtres dans ce navigateur. Le stockage de session et le service worker permettent de reprendre l’interface et de mettre en cache des pages et des ressources. Camera FX traite les images sur votre appareil. L’accès à la caméra et la saisie vocale nécessitent l’autorisation du navigateur.',
        'L’application météo peut afficher des prévisions par défaut. Si vous choisissez la météo locale, elle communique vos coordonnées à Open-Meteo pour les prévisions et à Nominatim d’OpenStreetMap pour le nom du lieu. Vous pouvez retirer les autorisations de localisation, de microphone ou de caméra dans les paramètres du navigateur.',
        'Certaines fonctionnalités établissent une connexion avec des services externes, notamment YouTube pour la vidéo, DEV et Hacker News pour les nouvelles, et jsDelivr et Google pour des fichiers logiciels et des modèles. Les sites intégrés et les hébergeurs d’images reçoivent les renseignements de connexion habituels et peuvent utiliser leur propre stockage. Lorsque les commentaires sont activés, giscus charge les discussions GitHub. Vos commentaires publics sont associés à votre compte GitHub.',
      ]],
    ],
    adsTitle: 'Publicité envisagée',
    ads: 'La publicité est désactivée. Si j’intègre AdSense, Google et ses partenaires publicitaires pourront utiliser des témoins, des pixels, des adresses IP et d’autres identifiants pour diffuser et mesurer des annonces, prévenir les abus et, selon vos choix, personnaliser la publicité en fonction de visites antérieures sur ce site ou ailleurs sur le Web. Avant de diffuser des annonces, j’indiquerai les fournisseurs participants et ajouterai les mécanismes de consentement et de retrait applicables. Google permet aussi de gérer la personnalisation des annonces.',
    google: 'Utilisation des données de sites partenaires par Google',
    settings: 'Paramètres de personnalisation des annonces Google',
    rights: 'Vos choix et vos demandes',
    choices: 'Vous pouvez effacer les données locales et le cache dans votre navigateur. Cela réinitialise les préférences et les éléments enregistrés sur le bureau virtuel. Les dossiers du serveur, tels que les messages du formulaire, sont conservés séparément. Pour poser une question sur l’accès, la rectification, la conservation ou la suppression, utilisez mon formulaire de contact et précisez le message ou la fonctionnalité en cause. Vous pouvez aussi gérer vos commentaires publics depuis votre compte GitHub.',
    contact: 'Contacter Parjad au sujet de la confidentialité',
  },
};

export function PrivacyPage() {
  const locale = getLocaleFromPath(useLocation().pathname);
  const copy = notice[locale];
  const linkClass = 'font-medium underline underline-offset-4';
  return (
    <article className="article-page mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SEO titleKey="seo.privacyTitle" descriptionKey="seo.privacyDesc" />
      <header className="mb-10">
        <h1 className="mb-3 text-4xl font-bold text-white">{copy.title}</h1>
        <p className="text-sm text-gray-400"><time dateTime="2026-11-24">{copy.updated}</time></p>
        <p className="mt-5 text-lg leading-relaxed text-gray-300">{copy.intro}</p>
      </header>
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
