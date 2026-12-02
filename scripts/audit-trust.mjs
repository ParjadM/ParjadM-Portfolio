import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_ASSESSMENT_KEYS = [
  'id',
  'provider',
  'category',
  'score',
  'maxScore',
  'grade',
  'assessmentDate',
  'testedUrl',
  'productionCommit',
  'evidenceLink',
  'assessmentScope',
  'verificationStatus',
  'knownLimitations',
  'historicalResults',
];
const VALID_STATUSES = new Set([
  'verified',
  'provisional',
  'historical',
  'inconclusive',
  'manual_verification_required',
  'local_post_fix',
]);

function readJson(relPath) {
  return JSON.parse(readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function runCommandJson(cmd, args) {
  let out = '';
  try {
    out = execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: true });
  } catch (err) {
    out = err.stdout || '';
    if (!out) throw err;
  }
  return JSON.parse(out);
}

function validateSchema(trustData) {
  if (!trustData?.meta?.lastVerifiedDate || !trustData?.meta?.productionCommit) {
    throw new Error('trustAssessments.json meta is missing lastVerifiedDate or productionCommit');
  }
  if (!Array.isArray(trustData.assessments) || trustData.assessments.length === 0) {
    throw new Error('trustAssessments.json assessments array must not be empty');
  }
  for (const item of trustData.assessments) {
    for (const key of REQUIRED_ASSESSMENT_KEYS) {
      if (!(key in item)) {
        throw new Error(`Assessment "${item.id || 'unknown'}" is missing required field "${key}"`);
      }
    }
    if (!VALID_STATUSES.has(item.verificationStatus)) {
      throw new Error(`Assessment "${item.id}" has invalid verificationStatus "${item.verificationStatus}"`);
    }
    if (Array.isArray(item.secondaryStatuses)) {
      for (const s of item.secondaryStatuses) {
        if (!VALID_STATUSES.has(s)) {
          throw new Error(`Assessment "${item.id}" has invalid secondaryStatus "${s}"`);
        }
      }
    }
  }
}

function verifyHeadConsentAndCsp() {
  const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptMatch = html.match(/<script>(window\.dataLayer[\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error('index.html is missing inline Consent Mode default script');
  const script = scriptMatch[1];
  for (const deniedKey of [
    'ad_storage',
    'ad_user_data',
    'ad_personalization',
    'analytics_storage',
    'functionality_storage',
    'personalization_storage',
  ]) {
    if (!script.includes(`${deniedKey}:'denied'`)) {
      throw new Error(`Consent Mode default missing ${deniedKey}:'denied'`);
    }
  }
  if (!script.includes("security_storage:'granted'")) {
    throw new Error("Consent Mode default must retain essential security_storage:'granted'");
  }
  const sha = `'sha256-${createHash('sha256').update(script, 'utf8').digest('base64')}'`;
  const vercel = readJson('vercel.json');
  const csp = vercel.headers
    ?.find((r) => r.source === '/(.*)')
    ?.headers?.find((h) => h.key === 'Content-Security-Policy')?.value || '';
  if (!csp.includes(sha)) {
    throw new Error(`vercel.json CSP does not include current index.html script hash ${sha}`);
  }
  return sha;
}

function verifyRoutesAndAssets() {
  const routesSource = readFileSync(path.join(ROOT, 'src/config/publicRoutes.js'), 'utf8');
  for (const requiredRoute of ["'/trust'", "'/privacy'", "'/terms'"]) {
    if (!routesSource.includes(requiredRoute)) {
      throw new Error(`publicRoutes.js missing required route ${requiredRoute}`);
    }
  }
  const logoPath = path.join(ROOT, 'public/privacy-logo.png');
  if (!existsSync(logoPath)) throw new Error('public/privacy-logo.png is missing');
  const logoBytes = statSync(logoPath).size;
  if (logoBytes >= 150 * 1024) throw new Error(`public/privacy-logo.png exceeds 150 KB (${logoBytes} bytes)`);
  return logoBytes;
}

async function checkLiveEndpoint(targetUrl) {
  const res = await fetch(targetUrl, { redirect: 'manual' });
  const parsed = new URL(targetUrl);
  const tlsProto = await new Promise((resolve) => {
    const sock = tls.connect({ host: parsed.hostname, port: 443, servername: parsed.hostname }, () => {
      const protocol = sock.getProtocol();
      sock.end();
      resolve(protocol);
    });
    sock.setTimeout(5000, () => { sock.destroy(); resolve('timeout'); });
    sock.on('error', () => resolve('error'));
  });
  return {
    url: targetUrl,
    status: res.status,
    tlsProtocol: tlsProto,
    hasCsp: Boolean(res.headers.get('content-security-policy')),
    hasHsts: Boolean(res.headers.get('strict-transport-security')),
    referrerPolicy: res.headers.get('referrer-policy'),
  };
}

async function main() {
  const includeLive = process.argv.includes('--live');
  const trustData = readJson('src/data/trustAssessments.json');
  validateSchema(trustData);
  const cspHash = verifyHeadConsentAndCsp();
  const logoBytes = verifyRoutesAndAssets();

  execFileSync('node', ['scripts/check-i18n-keys.mjs'], { cwd: ROOT, stdio: 'pipe' });

  const rootProdAudit = runCommandJson('npm', ['audit', '--omit=dev', '--json']);
  const serverProdAudit = runCommandJson('npm', ['--prefix', 'server', 'audit', '--omit=dev', '--json']);
  const rootVulns = rootProdAudit.metadata?.vulnerabilities || {};
  const serverVulns = serverProdAudit.metadata?.vulnerabilities || {};
  if ((rootVulns.high || 0) + (rootVulns.critical || 0) + (serverVulns.high || 0) + (serverVulns.critical || 0) > 0) {
    throw new Error('High or critical production dependency vulnerabilities detected');
  }

  const summary = {
    status: 'PASS',
    checkedAt: new Date().toISOString(),
    assessmentsCount: trustData.assessments.length,
    consentScriptHash: cspHash,
    privacyLogoBytes: logoBytes,
    rootProdVulnerabilities: rootVulns.total || 0,
    serverProdVulnerabilities: serverVulns.total || 0,
    liveCheck: includeLive ? await checkLiveEndpoint('https://www.parjadm.ca/') : 'skipped (pass --live to probe)',
  };

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ status: 'FAIL', error: err.message }, null, 2));
  process.exit(1);
});
