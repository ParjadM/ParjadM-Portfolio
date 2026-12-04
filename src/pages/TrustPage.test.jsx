import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import trustData from '../data/trustAssessments.json';
import { TrustPage } from './TrustPage.jsx';
import * as consentManager from '../utils/consentManager.js';

const REQUIRED_KEYS = [
  'id',
  'provider',
  'category',
  'score',
  'maxScore',
  'grade',
  'assessmentDate',
  'testedUrl',
  'productionCommit',
  'evidenceLink',
  'assessmentScope',
  'verificationStatus',
  'knownLimitations',
  'historicalResults',
];

function renderTrust(route = '/trust') {
  return render(
    React.createElement(
      HelmetProvider,
      null,
      React.createElement(
        MemoryRouter,
        { initialEntries: [route] },
        React.createElement(TrustPage),
      ),
    ),
  );
}

describe('TrustPage and trustAssessments dataset', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('maintains valid assessment metadata schema without leaking sensitive strings', () => {
    expect(trustData.assessments.length).toBeGreaterThanOrEqual(12);
    for (const item of trustData.assessments) {
      for (const key of REQUIRED_KEYS) {
        expect(item, `missing ${key} on ${item.id}`).toHaveProperty(key);
      }
    }
    const serialized = JSON.stringify(trustData);
    expect(serialized).not.toMatch(/JWT_SECRET|SMTP_PASS|ADMIN_PASSWORD|MONGO_URI/i);
  });

  it('shows the plain-language summary and keeps dated evidence behind disclosures', () => {
    const prefSpy = vi.spyOn(consentManager, 'openPreferences').mockImplementation(() => {});
    renderTrust('/trust');

    expect(screen.getByRole('heading', { level: 1, name: 'Trust Centre' })).toBeInTheDocument();
    for (const name of ['Privacy', 'Security', 'Accessibility', 'Audit results']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }

    const privacySummary = screen.getByText('Privacy checks').closest('summary');
    expect(privacySummary.parentElement).not.toHaveAttribute('open');
    fireEvent.click(privacySummary);
    expect(privacySummary.parentElement).toHaveAttribute('open');

    expect(screen.getByTestId('assessment-card-blacklight')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-card-siteprivacyscore')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-card-wave')).toHaveTextContent(/Inconclusive/i);
    expect(screen.getByTestId('assessment-card-wave')).not.toHaveTextContent(/Verified Live/i);
    expect(screen.getByTestId('assessment-card-noru')).toHaveTextContent(/Provisional/i);
    expect(screen.getByTestId('assessment-card-noru')).toHaveTextContent(/Historical/i);
    expect(screen.getByTestId('assessment-card-dependency-audit')).toHaveTextContent(/Verified Locally/i);
    expect(screen.getByTestId('assessment-card-axe-core')).toHaveTextContent(/Verified Live/i);

    fireEvent.click(screen.getByTestId('trust-open-preferences'));
    expect(prefSpy).toHaveBeenCalledOnce();
  });

  it('renders localized French copy cleanly on /fr/trust', () => {
    renderTrust('/fr/trust');
    expect(screen.getByRole('heading', { level: 1, name: 'Centre de confiance' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Vos choix de confidentialité' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Résultats des audits' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Signaler un obstacle à l’accessibilité' })).toHaveAttribute('href', '/fr/contact');
  });
});
