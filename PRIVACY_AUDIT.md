# Privacy, Cybersecurity, Performance & Trust Audit Report — `parjadm.ca`

> **Notice on Production State, HSTS Preload Hold & Legal / Accessibility Disclaimers**
> - **Production Deployment Verified:** Live production on **`https://www.parjadm.ca/`** deployed commit **`1c7da03`** (built on hardening base `4e4f034`) and was verified post-deployment across HTTP headers, external scanners, Lighthouse, live `axe-core` WCAG 2.2 AA rules, consent flows, SEO metadata, and `/sitemap.xml`. Subsequent Trust Centre copy/accuracy updates alter presentation text and metadata only without changing runtime security, CSP, consent, or routing logic.
> - **HSTS Preload Hold:** Although `vercel.json` formats a preload-eligible HSTS header (`max-age=63072000; includeSubDomains; preload` active on `www.parjadm.ca`), `parjadm.ca` has **not** been submitted to `hstspreload.org` and must **not** be submitted without separate explicit owner approval after verifying all subdomains and disabling any Vercel Dashboard apex override.
> - **Not Legal Certification:** Automated privacy scanners (`Blacklight`, `Webbkoll`, `SitePrivacyScore`, `Cookiebot`, `Piwik PRO`, `Noru`) measure technical indicators at a point in time. They do **not** constitute legal advice, regulatory certification, or a guarantee of legal compliance under Canada's federal **PIPEDA**, applicable Canadian provincial laws (including Quebec Law 25 where applicable), GDPR / UK GDPR, ePrivacy, or US state privacy laws.
> - **Not Full Manual WCAG Conformance:** Automated tools (`Lighthouse`, `axe-core`, `WAVE`) catch programmatic accessibility and color contrast defects efficiently, but do **not** establish complete WCAG 2.2 AA conformance without manual assistive-technology evaluation.

---

## 1. Executive Summary & Fresh Live Post-Deployment Results

| Domain | Assessment Source | Verified Date (UTC) | Evaluated Build | Result & Status |
| :--- | :--- | :--- | :--- | :--- |
| **Privacy** | [Blacklight (`force=true`)](https://themarkup.org/blacklight?url=parjadm.ca&force=true&device=mobile&location=us-oh) | Dec 2, 2026 (`01:18:00Z`) | Live `1c7da03` | **Verified Live:** `0` ad trackers, `0` third-party cookies, `0` fingerprinting, session recording, keylogging, or social pixels |
| **Privacy** | [Webbkoll](https://webbkoll.5july.net/en/results?url=http%3A%2F%2Fwww.parjadm.ca) | Dec 2, 2026 (`01:19:54Z`) | Live `1c7da03` | **Verified Live:** HTTPS `Yes`, `0` cookies, `localStorage` unused pre-consent, `Referrer-Policy: no-referrer`, Good CSP (`default-src 'self'`), `2` third-party requests (`res.cloudinary.com` only, reduced from `4`); apex `parjadm.ca` `307` still omits `includeSubDomains` |
| **Privacy** | SitePrivacyScore | Dec 2, 2026 (`00:33Z`) *(Dec 1 `23:56Z` prior)* | Attempted `b276db9` · Prior `4e4f034` | **Manual Verification Required · Historical:** Dec 2 automated rescan hit anti-bot verification (`BOT_CHECK_DETECTED`); historical Dec 1 `4e4f034` score was `75/100 Grade C` (prior to live `/terms` rollout) |
| **Privacy** | [Cookiebot](https://www.cookiebot.com/en/compliance-test/) | Dec 2, 2026 (`00:34Z`) *(Dec 1 prior)* | Attempted `b276db9` · Prior `4e4f034` | **Manual Verification Required · Historical:** Dec 2 scan submitted (report gated behind email); historical Dec 1 `4e4f034` progression `High Risk → Low Risk` |
| **Privacy** | Piwik PRO Cookie Scanner | Dec 2, 2026 (`00:35Z`) *(Dec 1 `18:00Z` prior)* | Attempted `b276db9` · Prior `4e4f034` | **Manual Verification Required · Historical:** Dec 2 attempt halted at email + Google reCAPTCHA; historical Dec 1 `4e4f034` score `32/32 (Grade A)` |
| **Privacy** | [Noru Privacy Auditor](https://noru.tech/tools/privacy-auditor) | Dec 2, 2026 (`00:37Z`) *(Dec 1 `18:00Z` prior)* | Attempted `b276db9` · Prior `4e4f034` | **Manual Verification Required · Provisional · Historical:** Dec 2 full report gated by work email; historical Dec 1 `4e4f034` score `100/100 Provisional Grade A` (now supplemented by live `/privacy`, `/terms`, Toronto ON/PIPEDA notices) |
| **Security** | [Mozilla HTTP Observatory v2](https://developer.mozilla.org/en-US/observatory/analyze?host=www.parjadm.ca) | Dec 2, 2026 (`01:19:58Z`, ID `138440795`) | Live `1c7da03` | **Verified Live:** **Grade A+ · Score 115 / 100**, `12/12` checks passed, `0` failed |
| **Security** | [SecurityHeaders](https://securityheaders.com/?q=https%3A%2F%2Fwww.parjadm.ca&followRedirects=on) | Dec 2, 2026 (`00:31:32Z`) | Live `b276db9` *(verified equivalent headers on `1c7da03`)* | **Verified Live:** **Grade A+** · All `6/6` tracked security headers active (`CSP`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`) |
| **Security** | [Qualys SSL Labs v3 + TLS 1.3](https://www.ssllabs.com/ssltest/analyze.html?d=www.parjadm.ca) | Dec 2, 2026 (`01:20:52Z`) | Live `1c7da03` | **Verified Live:** **Grade A+ / A** (`hasWarnings: false`), `TLSv1.3` (`TLS_AES_128_GCM_SHA256`), Let's Encrypt `YR2` (`Nov 3, 2026 – Feb 1, 2027`) |
| **Security** | Dependency Audit (`npm audit`) & OWASP API Audit | Dec 2, 2026 (`00:56:55Z`) | Repo `1c7da03` & `server/src/` | **Verified Locally:** `0` production runtime advisories (`--omit=dev` root & server), `0` high/critical anywhere, safe `npm audit fix` reduced dev advisories `6 → 4` (offline build tools only); OWASP controls + `67/67` server API tests passed |
| **Perf** | Google Lighthouse CLI (Live Mobile & Desktop) *(PSI API `HTTP 429` Quota Exceeded)* | Dec 2, 2026 (`01:21:16Z` / `01:21:30Z`) | Live `1c7da03` | **Verified Live:** **Mobile:** Perf `98`, A11y `100`, BP `96`, SEO `100` (`FCP 1.7 s`, `LCP 2.0 s`, `TBT 30 ms`, `CLS 0`, `SI 2.3 s`) · **Desktop:** Perf `100`, A11y `100`, BP `96`, SEO `100` (`FCP 0.4 s`, `LCP 0.5 s`, `TBT 0 ms`, `CLS 0.007`, `SI 0.6 s`) |
| **A11y** | [WebAIM WAVE](https://wave.webaim.org/report#/https://www.parjadm.ca) | Dec 2, 2026 (`01:22:00Z`) | Live `1c7da03` | **Inconclusive:** WAVE's proxy rendered the fallback `NotFoundPage` (`Page not found — Parjad Minooei`) instead of homepage content; excluded from verified scores |
| **A11y** | `axe-core` WCAG 2.2 AA (Live Browser) | Dec 2, 2026 (`01:21:00Z`) | Live `1c7da03` | **Verified Live:** **`0` automated WCAG 2.2 AA violations** across live `/`, `/trust` (dark & High Contrast Light), `/fr/trust`, `/privacy`, and `/terms` *(remediated `3` findings from `b276db9`)* |

---

## 2. Factual Review, Trust Centre Refinements & Presentation Improvements

1. **Accurate Deployment & Historical Status Attribution (`trustAssessments.json`, `TrustPage.jsx`):**
   - Updated live metadata to reflect deployed commit **`1c7da03`** and cleared stale pending-deployment notices (`localPendingDeployment: false`).
   - Preserved exact **Dec 1, 2026 (`4e4f034`)** dates and commits on historical baseline results (`SitePrivacyScore`, `Cookiebot`, `Piwik PRO`, `Noru`) and rendered dynamic date prefixes in `AssessmentCard.jsx` (`Verified live:` / `Verified locally:` / `Last attempted:` / `Attempted:`) with muted gauges for incomplete (`Gated` / `Inconclusive`) cards so unverified scans are never visually overstated.
   - Marked **WebAIM WAVE** `inconclusive` (`N/A` / `404 Proxy`) across both the Trust Card grid and Overview metrics after confirming on `1c7da03` that WAVE's proxy rendered the SPA 404 fallback page.
2. **Removed Duplicated Labels, Ellipsis Truncation & Untranslated Strings (`ScoreGauge.jsx`, `ScoreBar.jsx`, `TrustPage.jsx`, `AssessmentCard.jsx`):**
   - Removed duplicate `grade` text on Executive Overview KPI cards (`showSubGrade={false}` inside `ScoreGauge`, with concise human-friendly subtitles beside each heading for nontechnical visitors).
   - Localized `grade`, `productionCommit`, `historicalResults` labels/grades/scores, `ImprovementTimeline` stages, `cybersecurityControls` badges, section 4 QA counters, and `KiB`/`Kio` units cleanly across **EN** and **FR** with `whitespace-nowrap` preventing wrapping in `ScoreBar.jsx`.
   - Eliminated circular ring text ellipsis (`6 / 6 Hea...` -> `6 / 6 OK`, `SEO 100 · ...` -> cleanly placed beside `Speed & UX`, `Mobile`/`Desktop` sublabels without repeating scores).
3. **Tightened Technical Accuracy & Security Non-Disclosure:**
   - Verified `server/src/db/mongo.js` (`AuditLogSchema`): replaced `"immutable audit logging"` with **`capped append-only admin audit log (rolling collection bounded at 1,000 entries)`**.
   - Replaced `"zero dark patterns"` with factual **`opt-in banner offering explicit Reject All, Accept All, and Customize buttons with all optional categories off by default and one-click withdrawal`**.
   - Emphasized clearly in both Overview Accessibility (`Automated Checks` — not full manual conformance) and Section 5 that a 100 Lighthouse Accessibility score / `0` automated `axe-core` violations do not constitute full human assistive-technology WCAG conformance.
   - Replaced `Cookiebot` transient `?scan_id=` link with verified canonical `https://www.cookiebot.com/en/compliance-test/` and confirmed external links across `Blacklight`, `Webbkoll`, `Noru`, `Mozilla Observatory`, `SecurityHeaders`, `Qualys SSL Labs`, and `WAVE`.
4. **Navigation Hierarchy & Active-Route Highlighting (`Header.jsx`, `theme-contrast.css`):**
   - Moved Trust Centre out of the primary top bar into the **More** dropdown (`MORE_ITEMS`) with a `Shield` icon, `aria-current="page"` highlighting, sliding nav indicator (`data-more-active`), and full mobile/tablet site menu parity, while preserving global footer links and `/trust` + `/fr/trust` routes.

---

## 3. Production Consent, SEO, Sitemap & Asset Verification (`1c7da03`)

- **Public Routes & SSR HTML:** `/`, `/trust`, `/fr/trust`, `/terms`, `/fr/terms`, `/privacy`, `/fr/privacy`, and `/robots.txt` all returned HTTP `200` on `https://www.parjadm.ca/` with localized `<title>`, `canonical`, and `hreflang` links.
- **Public Privacy Logo:** `https://www.parjadm.ca/privacy-logo.png` returned HTTP `200 image/png` (`16,094` bytes `< 150 KB`).
- **Sitemap Inclusion:** `https://www.parjadm.ca/sitemap.xml` returned HTTP `200 application/xml` including `/trust`, `/fr/trust`, `/terms`, and `/fr/terms`.
- **Live Consent Trace:** On initial arrival at `https://www.parjadm.ca/trust`, browser wrote `0` cookies, `0` `localStorage` keys, `0` `sessionStorage` keys, and made only read-only `GET /api/metrics?v=2` (`0` Google Ads/Analytics/tracking requests; all 6 optional Consent Mode categories `'denied'` + `security_storage: 'granted'` + `pauseAdRequests === 1`); `Reject All` stored `parjadm_consent` (`method: "reject_all"`) with `0` requests; `Accept All` enabled `visitorId` + `/api/metrics/visit`; `Withdraw` purged `visitorId` and stopped optional telemetry cleanly.

---

## 4. Final Local Regression Verification & Workflow Status

All automated checks below ran cleanly after the final accuracy and presentation refinements (`0` failures, `0` skipped, `0` warnings). The Trust Centre CI workflow ([trust-audit.yml](.github/workflows/trust-audit.yml)) remains manually triggered (`workflow_dispatch:`) until scheduled execution is separately approved.

| Check | Result | Exact Observed Output |
| :--- | :--- | :--- |
| `npm run test:i18n` | **PASS** | `i18n OK: 558 keys matched in en and fr.` |
| `npx eslint src api scripts e2e server public --ext js,jsx --report-unused-disable-directives --max-warnings 0` | **PASS** | `0` errors, `0` warnings |
| `npm run test:unit` (Vitest) | **PASS** | `37 passed (37)` test files, `152 passed (152)` tests |
| `npm run test:server` | **PASS** | `# tests 67`, `# pass 67`, `# fail 0`, `# skipped 0` |
| `npm run build` | **PASS** | Workbox `precache 13 entries (619.03 KiB)`, `Rendered 44 localized pages.`, `PWA precache check OK (~652 KiB, no forbidden chunks)` (`667,748 B` / `652.10 KiB`, `49,052 B` headroom under `700 KiB`), `Public HTML check passed for 52 localized pages and article states.` |
| `npm run audit:trust -- --live` | **PASS** | `assessmentsCount: 14`, CSP hash `'sha256-wJK7pAHAR2P9Ch0lSKyZ8nQXsvDRCtRTYe2c2tQBhEc='`, `privacyLogoBytes: 16094`, `rootProdVulnerabilities: 0`, `serverProdVulnerabilities: 0`, live `TLSv1.3` + `CSP`/`HSTS`/`Referrer-Policy: no-referrer` |
| `npm run test:smoke` | **PASS** | `10 / 10` passed (`/`, `/fr`, `/projects`, `/fr/projects`, `/projects/cameraFx`, `/projects/qaLab`, `/contact`, `/blog`, mobile menu open/close, tablet cursor themes drawer) |
| `.\node_modules\.bin\playwright.cmd test --workers=2 --reporter=list` | **PASS** | `37 passed (54.0s)` / `0` failed / `0` skipped across all `10` Playwright Chromium E2E spec files (including `More` dropdown Shield item, active-route highlight, tablet/mobile drawer, and global footer `/trust` + `/fr/trust`) |
| 5-Theme Visual, Keyboard & Budget Audit (`verify_trust_visuals_and_budget.mjs`) | **PASS** | `0` horizontal overflow and single-row nav fit on `tablet_768`, `desktop_1024`, `desktop_1280` (`/trust` & `/fr/trust`), `0` `axe-core` WCAG 2.2 AA violations across all `5` themes (`emerald-dark`, `emerald-light` / `High Contrast Light`, `crimson-dark` / `Crimson / Rose`, `ocean-dark` / `Ocean Blue`, `terminal` / `Terminal Hacker`) |
