import { expect, it, vi } from 'vitest';
import { reportError } from './errorReporter.js';

it('reports the page path and removes private URL parts, email, and bearer values', async () => {
    const originalPath = window.location.pathname;
    const beacon = vi.fn(() => true);
    vi.stubGlobal('navigator', { sendBeacon: beacon });
    try {
        window.history.replaceState(null, '', '/guides/browser-labs?view=private-query#private-fragment');
        reportError({
            message: 'Unable to load /api/articles?view=other-private-query for user@example.test',
            stack: 'Error: request failed with Bearer fixture-session-id',
            source: 'https://www.parjadm.ca/assets/example.js?view=private-source',
        });

        const [path, report] = beacon.mock.calls[0];
        const body = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(report);
        });
        expect(path).toBe('/api/client-errors');
        expect(JSON.parse(body)).toMatchObject({
            url: '/guides/browser-labs',
            source: 'https://www.parjadm.ca/assets/example.js',
            message: 'Unable to load /api/articles for [email]',
            stack: 'Error: request failed with [token]',
        });
        expect(body).not.toContain('private-');
        expect(body).not.toContain('fixture-session-id');
    } finally {
        window.history.replaceState(null, '', originalPath);
        vi.unstubAllGlobals();
    }
});
