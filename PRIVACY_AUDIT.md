# Privacy, Cybersecurity, Performance & Trust Audit Report — `parjadm.ca`

> **Notice on Deployment State, HSTS Preload Hold & Legal / Accessibility Disclaimers**
> - **Deployment Hold:** All post-audit remediations, accessibility fixes, `/terms` legal additions, and the **Enterprise Trust Centre** (`/trust`, `/fr/trust`) are **local (unpushed and undeployed)** pending explicit owner approval. Live production at `https://www.parjadm.ca/` currently runs commit `b276db9` (built upon hardening base `4e4f034`), while local post-fix validations reflect the current workspace build (`local_post_fix`).
> - **HSTS Preload Hold:** Although `vercel.json` formats a preload-eligible HSTS header (`max-age=63072000; includeSubDomains; preload`), `parjadm.ca` has **not** been submitted to `hstspreload.org` and must **not** be submitted without separate explicit owner approval after verifying all subdomains.
> - **Not Legal Certification:** Automated privacy scanners (`Blacklight`, `Webbkoll`, `SitePrivacyScore`, `Cookiebot`, `Piwik PRO`, `Noru`) measure technical indicators at a point in time. They do **not** constitute legal advice, regulatory certification, or a guarantee of legal compliance under Canada's federal **PIPEDA**, applicable Canadian provincial laws (including Quebec Law 25 where applicable), GDPR / UK GDPR, ePrivacy, or US state privacy laws.
> - **Not Full Manual WCAG Conformance:** Automated tools (`Lighthouse`, `WAVE`, `axe-core`) detect programmatic accessibility defects efficiently, but do **not** establish complete manual WCAG 2.2 AA conformance without assistive-technology human testing.

---

## 1. Executive Summary & Fresh Independent Assessment Results

All live external measurements below were captured directly on **`https://www.parjadm.ca/`** (`b276db9`, Dec 2, 2026 UTC) without circumventing CAPTCHAs, email gates, bot challenges, or API quotas.

| Domain | Assessment Source | Verified Date (UTC) | Live Production (`b276db9` / `4e4f034`) | Local Post-Fix Workspace State (`local_post_fix`) |
| :--- | :--- | :--- | :--- | :--- |
| **Privacy** | **Blacklight** (`themarkup.org/blacklight?url=parjadm.ca&force=true&device=mobile&location=us-oh`) | Dec 2, 2026 (`00:32:00Z`) | **0 ad trackers, 0 third-party cookies**, 0 canvas fingerprinting, session recording, keylogging, or social pixels *(down from 1 Alphabet tracker in pre-hardening baseline)* | Verified **0** pre-consent ad/analytics requests across all tested routes |
| **Privacy** | **Webbkoll** (`webbkoll.5july.net/en/results?url=http%3A%2F%2Fwww.parjadm.ca`) | Dec 2, 2026 (`00:34:21Z`) | HTTPS enabled (`Yes`), **0 cookies**, `localStorage` unused pre-consent, `Referrer-Policy: no-referrer`, Good CSP, **2 third-party requests** (`res.cloudinary.com` only, reduced from 4); apex `parjadm.ca` `307` lacked `includeSubDomains` | Preserved locally; `vercel.json` `308` apex redirect ready (requires Vercel Dashboard domain toggle during deploy) |
| **Privacy** | **SitePrivacyScore** | Dec 2, 2026 (`00:33Z`) | Fresh rescan hit `BOT_CHECK_DETECTED` (**Manual Verification Required**). Prior Dec 1 (`23:56Z` / `4e4f034`, `report-1796169394829-www-parjadm-ca`): **75 / 100 (Grade C)** | Built `/terms` & `/fr/terms`, semantic `#cookie-consent-banner`, and preserved `security_storage: 'granted'` without gaming heuristics |
| **Privacy** | **Cookiebot** (`scan_id=111497d3-0f6a-4432-ba41-f632b6931139`) | Dec 2, 2026 (`00:34Z`) | Fresh scan submitted; full report gated behind email (**Manual Verification Required**). Prior verified progression: **High Risk → Low Risk** | Preserved zero pre-consent cookies, storage, and unclassified trackers |
| **Privacy** | **Piwik PRO Cookie Scanner** (`piwik.pro/cookie-scanner/`) | Dec 2, 2026 (`00:35Z`) | Gated behind email + Google reCAPTCHA (**Manual Verification Required**; legacy `/free-cookie-scanner/` returned `404`). Prior verified score: **32 / 32 (Grade A)** | Preserved |
| **Privacy** | **Noru Privacy Auditor** (`noru.tech/tools/privacy-auditor`) | Dec 2, 2026 (`00:37Z`) | Initial scan finished; full report gated behind work email (**Manual Verification Required**). Prior score: **100 / 100 (Provisional Grade A)** (notice clarity note) | Remediated notice clarity locally (`/privacy`, `/fr/privacy`, `/terms`, `/fr/terms`, Toronto ON + PIPEDA disclosures) |
| **Security** | **Mozilla HTTP Observatory v2** (`developer.mozilla.org/en-US/observatory/analyze?host=www.parjadm.ca`) | Dec 2, 2026 (`00:31:13Z`) | **Grade A+ · Score 115 / 100**, `12/12` checks passed, `0` failed | Preserved (`vercel.json` CSP hash synced to `sha256-wJK7pAHAR2P9Ch0lSKyZ8nQXsvDRCtRTYe2c2tQBhEc=`) |
| **Security** | **SecurityHeaders** (`securityheaders.com/?q=https%3A%2F%2Fwww.parjadm.ca&followRedirects=on`) | Dec 2, 2026 (`00:31:32Z`) | **Grade A+** · All `6/6` tracked security headers active (`CSP`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`) | Preserved across 17 E2E CSP-checked routes including `/trust` and `/fr/trust` |
| **Security** | **Qualys SSL Labs v3 + TLS 1.3** (`ssllabs.com/ssltest/analyze.html?d=www.parjadm.ca`) | Dec 2, 2026 (`00:31:13Z`) | **Grade A+ / A** (`hasWarnings: false`), `TLSv1.3` (`TLS_AES_128_GCM_SHA256`), Let's Encrypt `YR2` (`Nov 3, 2026 – Feb 1, 2027`) | Edge TLS configuration unchanged |
| **Security** | **Dependency Vulnerability Audit** (`npm audit`) | Dec 2, 2026 (`00:56:55Z`) | Production runtime (`--omit=dev`) root `0` & server `0` (`0` high/critical; `6` moderate dev advisories at baseline) | Reduced via safe `npm audit fix` (`6 → 4` moderate offline build-time dev advisories; `0` prod, `0` server) |
| **Security** | **OWASP Top 10 & API Review** (`server/src/`) | Dec 2, 2026 | Verified first-party Origin/CORS validation, request bounds, automated token/email log redaction, strict HTTPS session cookies, MFA support, and rate limiting | Verified with `67/67` passing server security & route tests |
| **Perf** | **Google Lighthouse CLI (Live Mobile & Desktop)** *(PSI API hit `HTTP 429` Quota Exceeded)* | Dec 2, 2026 (`00:33:18Z` / `00:33:26Z`) | **Mobile:** Perf `98`, A11y `100`, BP `92`, SEO `100` (`FCP 1.7 s`, `LCP 2.0 s`, `TBT 100 ms`, `CLS 0`, `SI 1.7 s`)<br>**Desktop:** Perf `91`, A11y `100`, BP `96`, SEO `100` (`FCP 1.2 s`, `LCP 1.6 s`, `TBT 30 ms`, `CLS 0.006`, `SI 1.2 s`) | Trust Centre lazy-loaded (`React.lazy`) + compressed PWA PNG icons keeping shell precache at `651.61 KiB` (`667,252 B`, `49,548 B` headroom under `700 KiB`) |
| **A11y** | **WebAIM WAVE** (`wave.webaim.org/report#/https://www.parjadm.ca`) | Dec 2, 2026 (`00:32Z`) | **Inconclusive** — WAVE proxy rendered fallback 404 route instead of live homepage content (excluded from verified achievements) | Marked `inconclusive` until cleanly re-tested on live routes |
| **A11y** | **axe-core WCAG 2.2 AA** | Dec 2, 2026 (`00:33:38Z` live → `local_post_fix`) | Live `b276db9` showed `2` `label-content-name-mismatch` nodes (`LanguageSwitcher`) + `1` button contrast failure (`3.43:1` on `/privacy`) | **0 WCAG 2.2 AA violations** across `/`, `/trust`, `/fr/trust`, `/privacy`, `/terms` and all 5 themes (`System Default`, `High Contrast Light`, `Crimson / Rose`, `Ocean Blue`, `Terminal Hacker`) |

---

## 2. Before-and-After Remediation Progression

| Domain | Original Pre-Hardening State | Deployed Hardened State (`4e4f034` / `b276db9`) | Final Remediated State (Current Local Build) |
| :--- | :--- | :--- | :--- |
| **Pre-consent AdSense scripts** | `adsbygoogle.js` + `show_ads_impl.js` loaded in `<head>` on every page (`1` Alphabet ad tracker in Blacklight) | Replaced with passive `<meta name="google-adsense-account" content="ca-pub-5089808267007371" />` (`0` pre-consent ad scripts) | Same zero-tracker baseline + `google_auto_fc_cmp_setting` / `google_ama_config` / `google_adsense_settings` / `google_experiment_mod*` auto-purge |
| **Google Consent Mode v2** | Partial / paired with immediate `adsbygoogle.js` load | 6 denied defaults + `security_storage: 'granted'` | All 6 optional storage categories strictly `'denied'` (`ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`, `functionality_storage`, `personalization_storage`) + **`security_storage: 'granted'` preserved** + `url_passthrough: false`, `ads_data_redaction: true`, `pauseAdRequests = 1` |
| **IAB TCF v2.4 & CMP Continuity** | Custom banner only (no `__tcfapi` bridge) | Basic fail-closed `advertisingConsent.js` adapter | **IAB TCF v2.4** compatible parser (`tcfPolicyVersion >= 5`, mandatory `disclosedVendors`, Google Vendor `755`, Purposes `1, 2, 7, 9, 10`, `publisherRestrictions`), bounded init timeout (`initTimeoutMs = 1500`) preventing initialization deadlocks, and automatic non-EEA fallback retaining first-party `ConsentBanner` / `ConsentPreferencesModal` controls |
| **Browser storage & telemetry before consent** | `visitorId`, `verifiedVisitors`, `i18nextLng`, `os_*`, `os_booted`, `google_auto_fc_cmp_setting` + duplicate beacons | **0** `localStorage`, **0** `sessionStorage`, **0** cookies, **0** pre-consent beacons | **0** `localStorage`, **0** `sessionStorage`, **0** cookies, **0** pre-consent beacons; deduplicated `1x` visit post-Analytics consent |
| **Privacy Notice & Terms of Service** | Minimal disclosures; no global Terms of Service route | Added Google/Cloudinary disclosures & `14` inventory entries in `trackerInventory.js` | Published bilingual `/terms` & `/fr/terms` linked globally in `Footer` & `ConsentBanner`; factually verified EN/FR `PrivacyPage` under **Toronto, Ontario, Canada** (**PIPEDA**, provincial laws where applicable, GDPR/UK GDPR, US state laws), exact MongoDB TTL/caps, accurate un-salted SHA-256 rate-limit disclosure, deletion flow, and `pb-32 md:pb-24` clearance |
| **Mobile Layout & Public Logo** | Floating mobile chat launcher overlapped banner below `640px`; no AdSense Privacy & Messaging banner logo | `0` desktop/tablet overlap; `390x844` chat overlap remained | Stacked `.site-shell .consent-banner-panel` at `--compact-prompt-bottom` (`src/index.css`), eliminating mobile (`390x844`) & tablet (`796x734`) chat/dock overlap (`0` overlap verified); generated `public/privacy-logo.png` (`600x120`, `16,094` bytes) |
| **Accessibility (WCAG 2.2 AA)** | Live `b276db9` had `LanguageSwitcher` WCAG 2.5.3 `label-content-name-mismatch` + `/privacy` `bg-emerald-600` (`3.43:1`) contrast failure | Present in `b276db9` | Fixed `LanguageSwitcher.jsx` accessible name (`EN — English` / `FR — Français`), upgraded `/privacy` primary CTA contrast (`>= 5.48:1`), avoided `.glass-card` light-mode child opacity trap via explicit `--contrast-surface` tokens; **0 axe-core WCAG 2.2 AA violations** across all 5 themes |
| **Public Trust Centre & CI Audit** | Audit notes in repo markdown only | Internal markdown only | Built bilingual `/trust` & `/fr/trust` Trust Centre (`src/pages/TrustPage.jsx`, `src/data/trustAssessments.json`, `src/components/trust/*`), CLI auditor (`npm run audit:trust`), SSR prerendering (`/trust`, `/terms`), and manual-only GitHub Actions workflow (`.github/workflows/trust-audit.yml`) |

---

## 3. Confirmed Findings, Accessibility Fixes & Remediations

1. **Data Controller Location, Canadian Law References & Factual Notice Audit (`PrivacyPage.jsx`, `TermsPage.jsx`):**
   - Updated EN & FR notices and Terms of Service to reflect **Parjad Minooei (Toronto, Ontario, Canada)**, governing law in the **Province of Ontario and federal laws of Canada**, Canada's federal **PIPEDA** alongside applicable provincial statutes (including Quebec Law 25 where applicable), GDPR / UK GDPR, and US state privacy laws, with transfers disclosed as **outside Ontario and Canada**.
   - Verified technical disclosures directly against source handlers: `SHA-256` hashing without salt (`contact.js`, `ai/limits.js`), `expiresAt`/`removeAt` cache expiry (`ai/cache.js`), aggregate ID-free analytics counters (`ai/analytics.js`), default New York forecast prior to explicit 2-decimal geolocation (`WeatherApp.jsx`), and browser speech APIs (`Chatbot.jsx`).
2. **Google IAB TCF v2.4 Compatibility & Deadlock Guard (`advertisingConsent.js`, `consentManager.js`):**
   - Enforces `cmpStatus !== 'error'`, `tcfPolicyVersion >= 5`, mandatory `disclosedVendors` including Google Vendor `755`, `publisherRestrictions`, Purposes `1, 2, 7, 9, 10`, bounded `initTimeoutMs = 1500` startup guard (`googlefc.callbackQueue` + polling), and clean `eea_active` / `non_applicable` / `unavailable` transitions so Canadian/non-EEA visitors never lose first-party privacy controls and Marketing stays fail-closed (`pauseAdRequests = 1`).
3. **Essential Security Storage Preserved (`index.html`, `vercel.json`, `consentManager.js`):**
   - All 6 optional storage keys default strictly to `'denied'` while `security_storage: 'granted'` stays active with exact inline script SHA-256 digest `'sha256-wJK7pAHAR2P9Ch0lSKyZ8nQXsvDRCtRTYe2c2tQBhEc='`.
4. **WCAG 2.2 AA & Theme Contrast Remediations (`LanguageSwitcher.jsx`, `PrivacyPage.jsx`, `TrustPage.jsx`):**
   - Updated `LanguageSwitcher.jsx` `aria-label` to `` `${language.toUpperCase()} — ${t(...)}` `` (`EN — English` / `FR — Français`) to satisfy WCAG 2.5.3 Label in Name without breaking test locators.
   - Upgraded `/privacy` primary button in `PrivacyPage.jsx` from `bg-emerald-600` (`3.43:1`) to `theme-action ... bg-emerald-700 hover:bg-emerald-800` (`>= 5.48:1`).
   - Styled Trust Centre surfaces with `--contrast-surface`, `--surface-border`, and `--contrast-accent` (rather than `.glass-card`, which triggers `.site-shell.light-mode .glass-card > div:not(:last-child) { opacity: 0; }` in `src/theme-contrast.css`), verified visually and programmatically across all 5 themes (`System Default`, `High Contrast Light`, `Crimson / Rose`, `Ocean Blue`, `Terminal Hacker`).
5. **Enterprise Trust Centre Architecture & Maintenance Workflow:**
   - **Data Source (`src/data/trustAssessments.json`):** Version-controlled assessment catalog recording `assessmentDate`, `testedUrl`, `productionCommit`, `score`/`metricDisplay`/`grade`, `evidenceLink`, `assessmentScope`, `verificationStatus` (`verified` | `local_post_fix` | `manual_verification_required` | `inconclusive` | `provisional` | `historical`), optional `secondaryStatuses`, `knownLimitations`, `highlights`, `historicalResults`, `engineeringMetrics`, `lighthouseAndVitals`, `cybersecurityControls`, `improvementTimeline`, and `documentedExceptions`.
   - **UI (`src/pages/TrustPage.jsx`, `src/components/trust/*`):** Lazy-loaded via `React.lazy`, SSR-prerendered cleanly (`scripts/render-home.jsx`), and accessible at `/trust` (EN) and `/fr/trust` (FR) from header navigation, mobile menu, sitemap, and global footer; expands PWA precache headroom cleanly via compressed PWA icons (`~652 / 700 KiB`, `49,548 B` headroom).
   - **Automated Audit CLI & CI (`.github/workflows/trust-audit.yml`, `scripts/audit-trust.mjs`):** Run `npm run audit:trust` locally (or `npm run audit:trust -- --live` to verify live HTTP/Observatory posture and AdSense CSP sync). GitHub Actions workflow uses manual `workflow_dispatch` triggers only until scheduled execution is separately approved.

---

## 4. False Positives, Inconclusive Results & Verified Evidence

1. **Blacklight `1 Alphabet Inc. advertising tracker` (Resolved Historical Finding):** Prior stale snapshot reflected pre-`4e4f034` code; fresh Dec 2, 2026 (`00:32:00Z`, `force=true`) scan confirmed **0 ad trackers, 0 third-party cookies, 0 fingerprinting/session recording/keylogging/pixels**.
2. **SitePrivacyScore `Analytics detected: Google gtag` & `Consent defaults set to Granted`:** Zero Google Analytics/Tag Manager scripts load; heuristic matched the inline Consent Mode v2 default-denied stub and `security_storage: 'granted'`. `security_storage: 'granted'` is preserved as essential defense-in-depth.
3. **SitePrivacyScore `no recognizable consent control found`:** Prerendered static HTML omits unhydrated state (`bannerOpen: false`), whereas hydrated browser sessions render `#cookie-consent-banner` immediately with balanced `Reject all`, `Accept all`, and `Customize preferences`.
4. **Webbkoll `Two third-party requests` (`res.cloudinary.com`):** Stateless project thumbnail PNGs requested with `referrerPolicy="no-referrer"`, zero cookies, zero storage keys, disclosed in `PrivacyPage.jsx` and `trackerInventory.js`.
5. **WAVE Proxy `404` Fallback Render (Marked Inconclusive):** WebAIM WAVE's server proxy rendered a fallback 404 route rather than the live homepage body, so raw WAVE proxy numbers are **excluded from verified achievements** and flagged **Inconclusive** until re-tested cleanly post-deploy. Direct Chromium Lighthouse (`100` Accessibility) and local `axe-core` WCAG 2.2 AA (`0` violations) provide verified automated coverage in the meantime.

---

## 5. Google AdSense & Privacy & Messaging Readiness

- **Public Consent Logo (`600x120` PNG, `16,094` bytes `< 150 KB`):** `https://www.parjadm.ca/privacy-logo.png` *(square `192x192` fallback: `https://www.parjadm.ca/icons/icon-192.png`)*
- **English / French Privacy Policy URLs:** `https://www.parjadm.ca/privacy` · `https://www.parjadm.ca/fr/privacy`
- **English / French Terms of Service URLs:** `https://www.parjadm.ca/terms` · `https://www.parjadm.ca/fr/terms`
- **Public Trust Centre URLs (post-deploy):** `https://www.parjadm.ca/trust` · `https://www.parjadm.ca/fr/trust`
- **Root AdSense Verification Tag:** `<meta name="google-adsense-account" content="ca-pub-5089808267007371" />` (`0` pre-consent script requests; monetization remains disabled unless `VITE_ADSENSE_ENABLED=true`).

---

## 6. Final Local Verification & Regression Results

All automated checks below ran cleanly against the finished source, build, test, and Trust Centre changes (`0` failures, `0` skipped, `0` flaky retries):

| Check Command / Scope | Result | Exact Observed Output |
| :--- | :--- | :--- |
| `npm run test:i18n` | **PASS** | `i18n OK: 557 keys matched in en and fr.` |
| `npx eslint src api scripts e2e server public --ext js,jsx --report-unused-disable-directives --max-warnings 0` | **PASS** | `0` errors, `0` warnings across all source, API, script, E2E, server, and public JS/JSX files. |
| `npm run test:unit` (Vitest) | **PASS** | `37 passed (37)` test files, `152 passed (152)` tests (`9.05s`) — covering `TrustPage.test.jsx`, `ConsentBanner.test.jsx`, `consentManager.test.js`, `advertising.test.js` (IAB TCF v2.4, deadlock fallback, `security_storage: 'granted'` + 6 `'denied'` defaults), and core UI/utility modules. |
| `npm run test:server` | **PASS** | `# tests 67`, `# suites 1`, `# pass 67`, `# fail 0`, `# cancelled 0`, `# skipped 0` (`1795.51 ms`, isolated DB suite). |
| `npm run build` | **PASS** | Workbox `precache 13 entries (618.25 KiB)`, `Rendered 44 localized pages.` (including SSR `/trust` and `/terms`), `PWA precache check OK (~652 KiB, no forbidden chunks)`, `Public HTML check passed for 52 localized pages and article states.` |
| `npm run audit:trust -- --live` | **PASS** | Validated `14` assessment entries, inline script CSP hash `'sha256-wJK7pAHAR2P9Ch0lSKyZ8nQXsvDRCtRTYe2c2tQBhEc='`, `privacy-logo.png` (`16,094` bytes), `rootProdVulnerabilities: 0`, `serverProdVulnerabilities: 0`, and live TLS `TLSv1.3` + `CSP`/`HSTS`/`Referrer-Policy: no-referrer` on `https://www.parjadm.ca/`. |
| `npm run test:smoke` | **PASS** | `10 / 10` checks passed across `/`, `/fr`, `/projects`, `/fr/projects`, `/projects/cameraFx`, `/projects/qaLab`, `/contact`, `/blog`, mobile menu open/close, and tablet cursor themes drawer. |
| `.\node_modules\.bin\playwright.cmd test --workers=2 --reporter=list` | **PASS** | `37 passed` / `0` failed / `0` skipped across all `10` Playwright Chromium E2E spec files (`availability`, `blog-navigation`, `blog-summary`, `chat-accessibility`, `critical-paths`, `desktop-embed`, `privacy-consent`, `project-guide`, `security-smoke`, `trust-centre`). |
| 5-Theme Visual, Keyboard & Precache Audit (`verify_trust_visuals_and_budget.mjs`) | **PASS** | `0` horizontal overflow and single-row nav fit on `tablet_768`, `desktop_1024`, `desktop_1280` (`/trust` & `/fr/trust`); `0` `axe-core` violations across all 5 themes (`emerald-dark`, `emerald-light` / `High Contrast Light`, `crimson-dark` / `Crimson / Rose`, `ocean-dark` / `Ocean Blue`, `terminal` / `Terminal Hacker`); raw `check-pwa-precache.mjs` shell total `667,252 B` (`651.61 KiB`, `49,548 B` margin under `716,800 B`). |

---

## 7. Remaining Risks, Justified Exceptions & Manual Verification Checklist

1. **Pending Owner Deployment Approval & Vercel Apex Setting:** All new remediations and the Trust Centre remain unpushed/undeployed until approved. During deployment, disable Vercel's Project Domain apex redirect override on `parjadm.ca` so `vercel.json`'s `308` redirect (including HSTS `includeSubDomains`) takes effect cleanly; **do not submit `parjadm.ca` to `hstspreload.org` without separate explicit owner approval**.
2. **Email / CAPTCHA / Bot-Gated External Scanners (Manual Owner Follow-Up After Deploy):** Complete **SitePrivacyScore** (past anti-bot challenge), **Cookiebot** (`scan_id=111497d3-0f6a-4432-ba41-f632b6931139`, email retrieval), **Piwik PRO** (`piwik.pro/cookie-scanner/`, email + reCAPTCHA), **Noru Privacy Auditor** (work email report unlock), **WebAIM WAVE** live landing route re-test, and **Google PageSpeed Insights** once public quota resets.
3. **AdSense Dynamic SRI Exception:** Unversioned runtime AdSense scripts cannot be pinned with static SRI hashes without breaking Google updates; mitigated via TLS 1.3, host allowlists, `crossOrigin="anonymous"`, and consent gating.
4. **`style-src-attr 'unsafe-inline'`, `img-src https:`, & Editorial `Referrer-Policy`:** `style-src-elem` strictly forbids inline `<style>` tags (`0` detected); `style-src-attr` supports dynamic React element styling, `img-src https:` pairs with `referrerPolicy="no-referrer"` + `nosniff`, and blog/guide routes use `strict-origin-when-cross-origin` for Giscus/AdSense while global default stays `no-referrer`.
5. **Scoped Hardware Permissions & Feature CDNs:** `Permissions-Policy` restricts `camera=(self)`, `microphone=(self)`, `geolocation=(self)` (invoked solely on explicit user interaction in interactive apps) and blocks `payment`, `usb`, `browsing-topics`, `display-capture`, `bluetooth`, `hid`, `serial`. Optional tool CDNs (`Pyodide`/`MediaPipe`) remain explicitly disclosed in `PrivacyPage.jsx`.
6. **PWA Precache Headroom (`49,548 B` / `~48.4 KiB` remaining):** Raw critical shell precache stands at `667,252 B` (`651.61 KiB`) under the `716,800 B` (`700 KiB`) budget (Workbox precache `618.25 KiB`); monitor with `npm run build` (`check-pwa-precache.mjs`) before adding unlazy dependencies to shared entry chunks.
