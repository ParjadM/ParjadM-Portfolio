import { hasConsent, subscribeConsent } from './consentManager.js';

const METRIC_NAMES = ['CLS', 'INP', 'LCP', 'FCP', 'TTFB'];

let observersRegistered = false;
let reporterInstalled = false;

function sendMetric({ name, value, rating, path, visitorId }) {
  if (!hasConsent('analytics')) return;
  const body = JSON.stringify({ name, value, rating, path, visitorId: visitorId || '' });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/metrics/vitals', new Blob([body], { type: 'application/json' }));
      return;
    }
  } catch {}
  fetch('/api/metrics/vitals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

async function registerObservers() {
  if (observersRegistered || !hasConsent('analytics') || typeof window === 'undefined') return;
  observersRegistered = true;
  try {
    const { onCLS, onINP, onLCP, onFCP, onTTFB } = await import('web-vitals');
    if (!hasConsent('analytics')) {
      observersRegistered = false;
      return;
    }
    const report = (metric) => {
      if (!hasConsent('analytics') || !METRIC_NAMES.includes(metric.name)) return;
      const visitorId = (() => {
        try {
          return window.localStorage.getItem('visitorId') || '';
        } catch {
          return '';
        }
      })();
      sendMetric({
        name: metric.name,
        value: metric.value,
        rating: metric.rating,
        path: window.location.pathname,
        visitorId,
      });
    };

    onCLS(report);
    onINP(report);
    onLCP(report);
    onFCP(report);
    onTTFB(report);
  } catch {
    observersRegistered = false;
  }
}

/** Report Core Web Vitals to the backend only when analytics consent is granted. */
export async function installWebVitalsReporter() {
  if (typeof window === 'undefined') return;
  if (hasConsent('analytics')) {
    await registerObservers();
  }
  if (!reporterInstalled) {
    reporterInstalled = true;
    subscribeConsent(() => {
      if (hasConsent('analytics')) {
        void registerObservers();
      }
    });
  }
}
