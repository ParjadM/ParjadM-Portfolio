import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { expect, it, vi } from 'vitest';
import i18n, { ensureLocale } from '../i18n.js';
import { BlogSection } from './BlogSection.jsx';
import { useFetchWithCache } from '../utils/useFetchWithCache.js';

vi.mock('../utils/useFetchWithCache.js', () => ({ useFetchWithCache: vi.fn() }));

it('features an article once across pages and keeps it available in its category', () => {
    const articles = Array.from({ length: 13 }, (_, i) => ({
        id: String(i + 1),
        title: `Article ${i + 1}`,
        featured: i < 2,
        category: i === 0 ? 'personal' : 'technology',
    }));
    useFetchWithCache.mockImplementation(url => {
        const params = new URL(url, 'http://localhost').searchParams;
        const limit = Number(params.get('limit'));
        const offset = (Number(params.get('page')) - 1) * limit;
        const category = params.get('category');
        const matching = category ? articles.filter(article => article.category === category) : articles;
        return { data: { posts: matching.slice(offset, offset + limit), pagination: { totalItems: matching.length } } };
    });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    try {
        render(<HelmetProvider><MemoryRouter><BlogSection /></MemoryRouter></HelmetProvider>);
        expect(screen.getByRole('heading', { name: 'Blog & Articles', level: 1 })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Featured' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Article 1' })).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: /^Article / })).toHaveLength(12);

        fireEvent.click(screen.getByRole('link', { name: 'Next' }));
        expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
        expect(screen.getByRole('link', { name: 'Page 2', current: 'page' })).toBeInTheDocument();
        expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull();
        expect(screen.getByRole('link', { name: 'Article 13' })).toHaveAttribute('href', '/blog/13');

        fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
        expect(screen.getByRole('button', { name: 'Personal', pressed: true })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull();
        expect(screen.getByRole('link')).toHaveAttribute('href', '/blog/1');
        expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
    } finally {
        vi.unstubAllGlobals();
    }
});

it('keeps French article links in French and reports an empty filter', async () => {
    await ensureLocale('fr');
    await i18n.changeLanguage('fr');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    useFetchWithCache.mockImplementation(url => ({
        data: { posts: url.includes('category=') ? [] : [
            { id: 'first', title: 'First', featured: true },
            { id: 'second', title: 'Second' },
        ] },
    }));
    try {
        const view = render(<HelmetProvider><MemoryRouter initialEntries={['/fr/blog']}><BlogSection /></MemoryRouter></HelmetProvider>);
        expect(screen.getByRole('link', { name: 'First' })).toHaveAttribute('href', '/fr/blog/first');
        expect(screen.getByRole('link', { name: 'Second' })).toHaveAttribute('href', '/fr/blog/second');
        fireEvent.click(screen.getByRole('button', { name: 'Technologie' }));
        expect(screen.getByRole('status')).toHaveTextContent('Aucun article trouvé.');
        view.unmount();
    } finally {
        await i18n.changeLanguage('en');
        vi.unstubAllGlobals();
    }
});
