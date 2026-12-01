import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n, { ensureLocale } from '../i18n.js';
import { __resetConsentForTests, savePreferences } from '../utils/consentManager.js';
import { IntroCinematic } from './IntroCinematic.jsx';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

function renderIntro({ theme = 'emerald', reducedMotion = true } = {}) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/intro-cinematic']}>
        <I18nextProvider i18n={i18n}>
          <IntroCinematic theme={theme} />
        </I18nextProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe('IntroCinematic', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    vi.useFakeTimers();
    mockNavigate.mockReset();
    localStorage.clear();
    __resetConsentForTests();
  });

  afterEach(async () => {
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    __resetConsentForTests();
    await i18n.changeLanguage('en');
  });

  it('sets dark contrast surface and theme-specific cinema accents', () => {
    const { container, rerender } = renderIntro({ theme: 'blue' });
    const stage = container.querySelector('.cinema-stage');
    expect(stage.getAttribute('data-contrast-surface')).toBe('dark');
    expect(stage.style.getPropertyValue('--cinema-accent')).toBe('96, 165, 250');

    rerender(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/intro-cinematic']}>
          <I18nextProvider i18n={i18n}>
            <IntroCinematic theme="pink" />
          </I18nextProvider>
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(stage.style.getPropertyValue('--cinema-accent')).toBe('251, 113, 133');

    expect(screen.getByRole('heading', { name: /Parjad Minooei Software Engineer/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /See projects/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Contact me/i })).toBeInTheDocument();
  });

  it('supports keyboard navigation, fast-forward, replay, and French skip routing', async () => {
    renderIntro({ reducedMotion: false });

    // Starts in initial act and fast-forwards on Spacebar
    const subtitle = screen.getByText(/I build this portfolio like a product/i);
    expect(subtitle.className).not.toContain('is-visible');

    fireEvent.keyDown(window, { key: ' ' });
    expect(subtitle.className).toContain('is-visible');

    // Enter navigates to projects without writing parjadm_intro_seen before preferences consent
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(localStorage.getItem('parjadm_intro_seen')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(mockNavigate).toHaveBeenCalledWith('/projects');

    // Replay resets sequence cleanly
    fireEvent.click(screen.getByRole('button', { name: /Replay/i }));
    expect(subtitle.className).not.toContain('is-visible');

    // Persists parjadm_intro_seen when preferences consent is granted
    savePreferences({ preferences: true });
    await ensureLocale('fr');
    await i18n.changeLanguage('fr');
    fireEvent.click(screen.getByRole('button', { name: /Passer/i }));
    expect(localStorage.getItem('parjadm_intro_seen')).toBe('1');
    expect(mockNavigate).toHaveBeenCalledWith('/fr');
  });
});
