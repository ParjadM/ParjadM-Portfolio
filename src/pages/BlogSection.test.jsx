import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { expect, it, vi } from 'vitest';
import '../i18n.js';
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
        expect(screen.getByRole('heading', { name: 'Featured' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Article 1' })).toBeInTheDocument();
        expect(screen.getAllByRole('link')).toHaveLength(12);

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull();
        expect(screen.getByRole('link')).toHaveAttribute('href', '/blog/13');

        fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
        expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull();
        expect(screen.getByRole('link')).toHaveAttribute('href', '/blog/1');
        expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
    } finally {
        vi.unstubAllGlobals();
    }
});
