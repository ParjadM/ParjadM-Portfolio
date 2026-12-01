import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n.js';
import { ConsentBanner } from './ConsentBanner.jsx';
import {
  __resetConsentForTests,
  getConsentState,
  openPreferences,
} from '../utils/consentManager.js';

function renderBanner() {
  return render(
    <MemoryRouter>
      <I18nextProvider i18n={i18n}>
        <ConsentBanner theme="emerald" />
      </I18nextProvider>
    </MemoryRouter>,
  );
}

describe('ConsentBanner & ConsentPreferencesModal', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    __resetConsentForTests();
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    cleanup();
    __resetConsentForTests();
    delete navigator.globalPrivacyControl;
    await i18n.changeLanguage('en');
  });

  it('renders equal Accept All and Reject All choices before consent and supports Reject All', () => {
    renderBanner();
    const banner = screen.getByTestId('consent-banner');
    expect(banner).toBeInTheDocument();
    expect(screen.getByTestId('consent-accept-all')).toBeInTheDocument();
    expect(screen.getByTestId('consent-reject-all')).toBeInTheDocument();
    expect(screen.getByTestId('consent-customize')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('consent-reject-all'));
    expect(screen.queryByTestId('consent-banner')).toBeNull();
    expect(getConsentState().decided).toBe(true);
    expect(getConsentState().categories).toEqual({
      necessary: true,
      preferences: false,
      analytics: false,
      marketing: false,
    });
  });

  it('displays Global Privacy Control indicator when GPC is active', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    renderBanner();
    expect(screen.getByTestId('consent-gpc-badge')).toBeInTheDocument();
  });

  it('supports opening modal, saving custom preferences, inspecting inventory, and withdrawing consent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    renderBanner();

    fireEvent.click(screen.getByTestId('consent-customize'));
    const modal = await screen.findByTestId('consent-preferences-modal');
    expect(modal).toBeInTheDocument();

    // Expand full tracker inventory
    fireEvent.click(screen.getByTestId('consent-inventory-toggle'));
    expect(screen.getByTestId('consent-inventory-list')).toBeInTheDocument();

    // Toggle only preferences on and save
    fireEvent.click(screen.getByTestId('consent-toggle-preferences'));
    fireEvent.click(screen.getByTestId('consent-save-preferences'));
    await waitFor(() => expect(screen.queryByTestId('consent-preferences-modal')).toBeNull());
    expect(getConsentState().categories).toEqual({
      necessary: true,
      preferences: true,
      analytics: false,
      marketing: false,
    });

    // Reopen preferences and withdraw consent
    openPreferences();
    await screen.findByTestId('consent-preferences-modal');
    fireEvent.click(screen.getByTestId('consent-withdraw-btn'));
    await waitFor(() => expect(screen.queryByTestId('consent-preferences-modal')).toBeNull());
    expect(getConsentState().method).toBe('withdrawn');
    expect(getConsentState().categories.preferences).toBe(false);
  });
});
