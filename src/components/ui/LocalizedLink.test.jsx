import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n, { ensureLocale } from '../../i18n.js';
import { LocalizedLink } from './LocalizedLink.jsx';

function renderLink(path, lang, to) {
    return ensureLocale(lang).then(() => {
        i18n.changeLanguage(lang);
        return render(
            <MemoryRouter initialEntries={[path]}>
                <I18nextProvider i18n={i18n}>
                    <LocalizedLink to={to}>Go</LocalizedLink>
                </I18nextProvider>
            </MemoryRouter>
        );
    });
}

describe('LocalizedLink', () => {
    it('prefixes paths with /fr when language is french', async () => {
        await renderLink('/fr/projects', 'fr', '/blog');
        expect(screen.getByRole('link')).toHaveAttribute('href', '/fr/blog');
    });

    it('leaves paths unprefixed for english', async () => {
        await renderLink('/projects', 'en', '/blog');
        expect(screen.getByRole('link')).toHaveAttribute('href', '/blog');
    });

    it('preserves the URL locale while translations are changing', async () => {
        await renderLink('/fr/projects', 'en', '/contact');
        expect(screen.getByRole('link')).toHaveAttribute('href', '/fr/contact');
    });
});
