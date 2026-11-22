import { describe, it, expect } from 'vitest';
import { slugifyHeading, indexArticleHeadings } from './extractHeadings.js';

describe('slugifyHeading', () => {
    it('lowercases and hyphenates', () => {
        expect(slugifyHeading('Hello World')).toBe('hello-world');
    });

    it('deduplicates special characters', () => {
        expect(slugifyHeading('Foo & Bar!')).toBe('foo-bar');
    });
});

describe('indexArticleHeadings', () => {
    it('assigns stable, unique targets to formatted headings and skips code examples', () => {
        const body = document.createElement('article');
        body.innerHTML = '<h2>First <em>step</em></h2><pre>## Example</pre><h3>First step</h3><h2>First step-2</h2>';
        const headings = indexArticleHeadings(body);
        expect(headings).toEqual([
            { level: 2, text: 'First step', id: 'first-step' },
            { level: 3, text: 'First step', id: 'first-step-2' },
            { level: 2, text: 'First step-2', id: 'first-step-2-2' },
        ]);
        expect(indexArticleHeadings(body)).toEqual(headings);
        for (const { id } of headings) expect(body.querySelector(`#${id}`)).toHaveAttribute('tabindex', '-1');
    });
});
