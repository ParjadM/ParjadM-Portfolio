import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import i18n from 'i18next';
import { NavigationEffects, __resetNavigationScrollMemory } from './NavigationEffects.jsx';

const testI18n = i18n.createInstance();
testI18n.use(initReactI18next).init({
  lng: 'en',
  resources: {
    en: {
      translation: {
        a11y: { routeAnnouncement: 'Navigated to {{title}}' },
        seo: { aboutTitle: 'About — Parjad Minooei', homeTitle: 'Home' },
      },
    },
  },
});

function PushHarness() {
  const navigate = useNavigate();
  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route path="/about" element={<div>About</div>} />
        </Routes>
      </main>
      <button type="button" onClick={() => navigate('/about')}>
        Go about
      </button>
      <NavigationEffects />
    </>
  );
}

function LocaleHarness() {
  const navigate = useNavigate();
  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/about" element={<div>About</div>} />
          <Route path="/fr/about" element={<div>À propos</div>} />
        </Routes>
      </main>
      <button type="button" onClick={() => navigate('/fr/about')}>
        Switch
      </button>
      <NavigationEffects />
    </>
  );
}

describe('NavigationEffects', () => {
  beforeEach(() => {
    __resetNavigationScrollMemory();
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('focuses main content and resets scroll on push navigation', async () => {
    vi.useFakeTimers();
    render(
      <I18nextProvider i18n={testI18n}>
        <MemoryRouter initialEntries={['/']}>
          <PushHarness />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const goAbout = screen.getByText('Go about');
    fireEvent.click(goAbout);
    await act(() => vi.advanceTimersByTimeAsync(60));
    expect(document.activeElement).toBe(document.getElementById('main-content'));
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(screen.getByText(/Navigated to About/i)).toBeTruthy();
    goAbout.focus();
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(goAbout).toHaveFocus();
  });

  it('focuses a fragment containing a literal percent and keeps its link tabbable', async () => {
    render(
      <I18nextProvider i18n={testI18n}>
        <MemoryRouter initialEntries={['/#100%']}>
          <a id="100%" href="/about" ref={(node) => { if (node) node.scrollIntoView = vi.fn(); }}>Details</a>
          <NavigationEffects />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const link = screen.getByRole('link', { name: 'Details' });
    await waitFor(() => expect(link).toHaveFocus());
    expect(link.tabIndex).toBe(0);
  });

  it('does not steal focus on locale-only path changes', async () => {
    render(
      <I18nextProvider i18n={testI18n}>
        <MemoryRouter initialEntries={['/about']}>
          <LocaleHarness />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const main = document.getElementById('main-content');
    main.focus();
    window.scrollTo.mockClear();
    screen.getByText('Switch').click();
    await waitFor(() => expect(screen.getByText('À propos')).toBeTruthy());
    expect(document.activeElement).toBe(main);
    expect(window.scrollTo).not.toHaveBeenCalledWith(0, 0);
  });
});
