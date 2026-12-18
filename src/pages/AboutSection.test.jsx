import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import i18n, { ensureLocale } from '../i18n.js';
import { JobFitChecker } from '../components/JobFitChecker.jsx';
import { AboutSection } from './AboutSection.jsx';

afterEach(async () => {
    vi.unstubAllGlobals();
    await i18n.changeLanguage('en');
});

it('keeps the selected About tab, keyboard focus, and visible panel in sync', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ public_repos: 12 })));
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<HelmetProvider><MemoryRouter><AboutSection /></MemoryRouter></HelmetProvider>);
    await screen.findByText('12');
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/parjad.m/');

    const story = screen.getByRole('tab', { name: 'My Story', selected: true });
    story.focus();
    fireEvent.keyDown(story, { key: 'ArrowLeft' });
    const interests = screen.getByRole('tab', { name: 'Interests', selected: true });
    expect(interests).toHaveFocus();
    expect(story.tabIndex).toBe(-1);
    const panel = screen.getByRole('tabpanel', { name: 'Interests' });
    expect(panel.id).toBe(interests.getAttribute('aria-controls'));
    fireEvent.keyDown(interests, { key: 'Home' });
    expect(story).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('My Story');
});

it('labels the French job description, handles malformed analysis, and announces the retry result', async () => {
    await i18n.changeLanguage(await ensureLocale('fr'));
    const request = vi.fn()
        .mockResolvedValueOnce(Response.json({ matchScore: 85, matchingSkills: 'React' }))
        .mockResolvedValueOnce(Response.json({ matchScore: 85, matchingSkills: ['React'] }));
    vi.stubGlobal('fetch', request);
    render(<JobFitChecker />);
    const description = screen.getByRole('textbox', { name: 'Description du poste' });
    expect(description).toHaveAccessibleDescription(/40 caractères/);
    const submit = screen.getByRole('button', { name: 'Vérifier la compatibilité' });
    expect(submit).toBeDisabled();
    const jobDescription = 'Développer des applications Web accessibles avec React.';
    fireEvent.change(description, { target: { value: jobDescription } });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible/);
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ jobDescription, locale: 'fr' });

    fireEvent.click(submit);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/85 %/));
    expect(screen.getByText('React')).toBeVisible();
    fireEvent.change(description, { target: { value: 'Nouveau poste' } });
    expect(screen.queryByText('React')).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('shows the configured job description limit and cancels an in-flight analysis on exit', async () => {
    const request = vi.fn()
        .mockResolvedValueOnce(Response.json({ maxChars: 120 }, { status: 400 }))
        .mockImplementationOnce(() => new Promise(() => {}));
    vi.stubGlobal('fetch', request);
    const { unmount } = render(<JobFitChecker />);
    const description = screen.getByRole('textbox');
    const submit = screen.getByRole('button', { name: 'Check Fit' });
    fireEvent.change(description, { target: { value: 'Senior developer '.repeat(10) } });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('120 characters');
    fireEvent.change(description, { target: { value: 'Senior developer '.repeat(5) } });
    fireEvent.click(submit);
    unmount();
    expect(request.mock.calls[1][1].signal.aborted).toBe(true);
});

it('falls back to the public GitHub profile when /api/github-stats fails', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const fetchMock = vi.fn()
        .mockResolvedValueOnce(Response.json({ error: 'Data temporarily unavailable.' }, { status: 503 }))
        .mockResolvedValueOnce(Response.json({ public_repos: 55 }));
    vi.stubGlobal('fetch', fetchMock);
    render(<HelmetProvider><MemoryRouter><AboutSection /></MemoryRouter></HelmetProvider>);
    expect(await screen.findByText('55')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://api.github.com/users/ParjadM', expect.any(Object));
});
