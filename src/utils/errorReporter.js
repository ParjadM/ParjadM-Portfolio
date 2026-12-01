/**
 * Lightweight client-side error reporter. Sends uncaught errors and
 * unhandled promise rejections to /api/client-errors so production
 * crashes are visible in the admin dashboard instead of going unnoticed.
 */
const MAX_REPORTS_PER_SESSION = 5;
const seen = new Set();
let reportCount = 0;

export function reportError(payload) {
    try {
        const message = scrubDiagnostic(payload.message || 'Unknown error', 500);
        const key = message.slice(0, 200);
        if (seen.has(key) || reportCount >= MAX_REPORTS_PER_SESSION) return;
        seen.add(key);
        reportCount++;

        const body = JSON.stringify({
            message,
            stack: scrubDiagnostic(payload.stack, 2000),
            source: scrubDiagnostic(payload.source, 300),
            url: scrubDiagnostic(window.location.pathname, 300),
        });

        // sendBeacon survives page unloads; fall back to fetch
        if (navigator.sendBeacon) {
            navigator.sendBeacon('/api/client-errors', new Blob([body], { type: 'application/json' }));
        } else {
            fetch('/api/client-errors', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
                keepalive: true,
            }).catch(() => {});
        }
    } catch {
        // Reporting must never throw
    }
}

function scrubDiagnostic(value, maxLength) {
    return String(value ?? '').slice(0, maxLength * 2)
        .replace(/((?:https?:\/\/|\/)[^\s?#<>"']*)[?#][^\s<>"']*/gi, '$1')
        .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email]')
        .replace(/\b(?:bearer\s+\S+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/gi, '[token]')
        .slice(0, maxLength);
}

export function installErrorReporter() {
    window.addEventListener('error', (event) => {
        reportError({
            message: event.message,
            stack: event.error?.stack,
            source: `${event.filename || ''}:${event.lineno || 0}:${event.colno || 0}`,
        });
    });

    window.addEventListener('unhandledrejection', (event) => {
        const reason = event.reason;
        reportError({
            message: reason?.message || String(reason),
            stack: reason?.stack,
            source: 'unhandledrejection',
        });
    });
}
