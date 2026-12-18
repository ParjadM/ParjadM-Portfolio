# Parjad Minooei — Portfolio

Interactive full-stack portfolio at [parjadm.ca](https://parjadm.ca): React SPA, Express API, MongoDB, bilingual EN/FR routing, PWA, and a playful in-browser Desktop OS.

## Features

- **Bilingual site** — English and French (`/fr/*`) with hreflang, RSS, and dynamic sitemap
- **Desktop OS & CLI** — Window manager, apps, terminal, session persistence, Alt+Tab switcher
- **Blog** — Markdown posts, reading time, related posts, table of contents, per-post OG images, optional Giscus comments
- **AI tools** — Portfolio chat, project questions, blog summaries, job fit checks, mock interviews and debriefs
- **Stats** — GitHub and LeetCode activity and a saved estimate of the cost of ranking LQFT results. The optional `node scripts/analyze-project.js` command sends a description of the ranking algorithm to Gemini to refresh the English and French explanations.
- **Admin dashboard** — Blog/projects CRUD, analytics, Core Web Vitals, client error monitoring
- **PWA** — Service worker, install prompt, offline banner
- **Security** — CSP headers, rate limiting, honeypots, client error reporting

## Tech stack

| Layer | Stack |
|-------|--------|
| Frontend | React 18, Vite, Tailwind, Framer Motion, react-i18next, react-helmet-async |
| Backend | Node.js, Express, Mongoose, JWT admin auth, Nodemailer |
| Deploy | Vercel (static + serverless API) |
| CI | ESLint, Vitest, Playwright smoke tests, Lighthouse CI |

## Scripts

```bash
npm run dev              # Vite (5173) + API (5175)
npm run build            # Production build → dist/
npm run preview          # Serve dist/ locally
npm run lint             # ESLint (blocking in CI)
npm run test:unit        # Vitest unit tests
npm run test:i18n        # EN/FR translation key parity
npm run test:smoke       # Playwright smoke tests (needs build first)
npm run test:lighthouse  # Lighthouse CI performance budget
npm run generate:assets  # WebP, PWA icons, OG image, blur placeholders
```

## Environment variables

### Server (`server/.env` or Vercel project settings)

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | MongoDB connection string. The API requires MongoDB to reserve quota before calling Gemini. |
| `GEMINI_API_KEY` | Server-only key for generated replies. Keep this out of `VITE_*` variables. |
| `AI_GEMINI_MODEL` | Optional model override. See `server/src/config/ai.js` for defaults. |
| `AI_DAILY_CALL_LIMIT`, `AI_CONCURRENT_CALLS` | Shared daily attempts and concurrent calls. Failed provider attempts consume quota. |
| `AI_CACHE_TTL_PUBLIC_SUMMARY` | Lifetime in seconds for public blog summaries. Set to 0 to disable reuse. |
| `AI_STREAMING_ENABLED` | Set to `false` to return JSON from the streaming chat endpoint. |
| `JWT_SECRET` | Admin auth |
| `SMTP_USER`, `SMTP_PASS` | Contact form email |
| `TO_EMAIL` | Contact form recipient |
| `ERROR_ALERT_WEBHOOK` | Slack webhook URL for client error spikes |
| `ERROR_ALERT_EMAIL` | Email for error alerts (falls back to `TO_EMAIL`) |
| `ERROR_ALERT_THRESHOLD` | Errors in window before alert (default `5`) |
| `ERROR_ALERT_WINDOW_MINUTES` | Alert window (default `15`) |

FAQ replies, static topics and built-in project overviews work without a Gemini key. The shared cache only holds public blog explanations, separated by article revision, style and language. The admin cache reset invalidates these explanations. Enter only public facts in the chat and interview knowledge editors.

Run `npm run test:server` and `npm run test:unit` to exercise AI flows with local fixtures.

### Frontend (Vercel / `.env`)

| Variable | Purpose |
|----------|---------|
| `VITE_GISCUS_REPO` | GitHub repo for blog comments (`owner/name`) |
| `VITE_GISCUS_REPO_ID` | Giscus repo ID |
| `VITE_GISCUS_CATEGORY_ID` | Giscus discussion category ID |

### AdSense preparation

Ad serving and Auto ads default to off. `index.html` includes the site-ownership AdSense tag (`ca-pub-5089808267007371`) in the global `<head>` preceded by Google Consent Mode v2 `'denied'` defaults and `pauseAdRequests = 1`, with matching script directives in `vercel.json`. Manual ad units and `dist/ads.txt` remain disabled unless explicitly configured.

1. For `ads.txt` seller verification, if your AdSense account provides a direct-seller line, set the build variable `VITE_ADSENSE_PUBLISHER_ID` to its `pub-` identifier. Run `npm run build` and compare `dist/ads.txt` with the account line. The asset is independent of ad serving. After deployment, check that the canonical site's `/ads.txt` returns HTTP 200 as plain text. [Google's ads.txt guide](https://support.google.com/adsense/answer/12171612?hl=en)
2. Before serving ads, confirm the original text, assets, licences and any public comments on each proposed page. The two candidates are the end of the bilingual browser-lab guide and the end of a reviewed English article before comments. The article requires its exact published ID in `VITE_ADSENSE_ARTICLE_IDS` (comma-separated). All portfolio pages, live tools, feeds, directories and framed views are excluded. Leave Auto ads off in the account. [Google's placement guidance](https://support.google.com/adsense/answer/1346295?hl=en)
3. Configure Google's **Privacy & Messaging** CMP (compatible with Google's IAB TCF v2.4 requirements — protocol API v2, `tcfPolicyVersion >= 5`, mandatory `disclosedVendors` with Google Vendor ID `755` — via `window.__tcfapi`, plus US state messaging):
   - **Privacy Policy URLs:** `https://www.parjadm.ca/privacy` (English) and `https://www.parjadm.ca/fr/privacy` (French)
   - **Terms of Service URLs:** `https://www.parjadm.ca/terms` (English) and `https://www.parjadm.ca/fr/terms` (French)
   - **Public Consent Logo URL (`600×120` px, `< 150 KB`):** `https://www.parjadm.ca/privacy-logo.png` (square fallback: `https://www.parjadm.ca/icons/icon-192.png`)
   - Set `VITE_ADSENSE_CMP_MODE=google-privacy-messaging` alongside `VITE_ADSENSE_ENABLED=true` so [consentManager.js](src/utils/consentManager.js) and `installGooglePrivacyMessagingProvider` in [advertisingConsent.js](src/utils/advertisingConsent.js) suppress duplicate banners **only** while an active EEA/UK/CH TCF flow owns the UI, recover automatically via bounded initialization timeout if the external CMP script stalls or is blocked (zero consent deadlock), and preserve full first-party consent controls (`ConsentBanner` / `ConsentPreferencesModal` / Footer settings) for visitors outside European consent-message regions. In AdSense **Privacy & messaging → European regulations → Settings**, leave **"Allow Google to maximize message coverage"** disabled if running an external third-party CMP, or enable Google's native European + US State messages exclusively when `VITE_ADSENSE_CMP_MODE=google-privacy-messaging` is active. [Google's CMP requirements](https://support.google.com/adsense/answer/13554116?hl=en) · [EU user consent policy](https://www.google.com/about/company/user-consent-policy/) · [Privacy disclosures](https://support.google.com/adsense/answer/1348695?hl=en)
4. When using another certified CMP instead of Google Privacy & Messaging, supply its synchronous `canRequestAds()`, `subscribe(listener)`, and `openChoices()` adapters via `installAdvertisingConsentProvider` in `src/utils/advertisingConsent.js`. Both modes treat missing or pending decisions as `'blocked'`, synchronize Consent Mode (`gtag('consent', 'update', ...)`), keep `adsbygoogle.pauseAdRequests = 1` until cleared, and wire the footer advertising privacy link cleanly. [Google's US privacy messaging guidance](https://support.google.com/adsense/answer/15096521?hl=en)
5. `vercel.json` enforces tight explicit CSP allowlists (`connect-src`, `frame-src`, `media-src`, `font-src`, `style-src-elem 'self' https://giscus.app`, and `style-src-attr 'unsafe-inline'`) while permitting the AdSense runtime and Consent Mode inline hash (`sha256-...`). Static SRI (`integrity="..."`) is intentionally omitted on `adsbygoogle.js` because Google updates ad scripts dynamically without version-pinned immutable hashes; integrity relies on HTTPS transport, CSP host allowlists, `crossOrigin="anonymous"`, and consent gating. Before activating manual ad delivery, test live ad-creative CSP behavior (moving to a per-response strict nonce CSP if dynamic creatives require it) and verify navigation into and out of eligible documents, mobile layout, refusal and withdrawal using intercepted requests or the CMP's preview tools. [AdSense CSP integration](https://support.google.com/adsense/answer/16283098?hl=en)
6. Once the account, consent configuration, CSP and placements are ready for an approved launch, configure the real responsive display unit's numeric slot in `VITE_ADSENSE_EDITORIAL_SLOT`. Only an explicit `VITE_ADSENSE_ENABLED=true` build can serve the unit. Clear the flag and rebuild to disable it. [Google's ad unit code instructions](https://support.google.com/adsense/answer/9274019?hl=en)

## Local development

1. Clone and install:
   ```bash
   git clone https://github.com/ParjadM/ParjadM-Portfolio.git
   cd ParjadM-Portfolio
   npm install
   cd server && npm install && cd ..
   ```

2. Create `server/.env` with MongoDB URI, JWT secret, and SMTP credentials.

3. Generate optimized assets (optional but recommended):
   ```bash
   npm run generate:assets
   ```

4. Start dev servers:
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173).

## Deployment

Push to `main` — GitHub Actions runs lint, i18n check, unit tests, build, smoke tests, and Lighthouse CI. Vercel deploys `dist/` and the serverless API at `/api/*`.

Apex HSTS & canonical redirect setup on Vercel:
- Assign `parjadm.ca` to the Vercel production deployment **without** enabling a Vercel Dashboard domain redirect, so `vercel.json`'s host-matched `308` redirect (`parjadm.ca` -> `https://www.parjadm.ca/$1`) executes with `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (avoiding the Dashboard edge `307` that strips `includeSubDomains`).
- **Do not submit `parjadm.ca` to [hstspreload.org](https://hstspreload.org/) without separate explicit owner approval**, and only after verifying all subdomain DNS records and `308` apex HSTS headers in production.

Dynamic routes served by the API:
- `/sitemap.xml` — static pages + published blog posts
- `/feed.xml` — RSS feed
- `/api/og/:id` — per-post Open Graph images

## Contact

[parjadm.ca/contact](https://parjadm.ca/contact) · [LinkedIn](https://www.linkedin.com/in/parjadminooei)

© 2026 Parjad Minooei
