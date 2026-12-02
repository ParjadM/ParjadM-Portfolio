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

  it('renders all 7 sections in English, filters privacy cards cleanly, and triggers consent preferences', () => {
    const prefSpy = vi.spyOn(consentManager, 'openPreferences').mockImplementation(() => {});
    renderTrust('/trust');

    expect(screen.getByRole('heading', { level: 1, name: 'Trust Centre' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '1. Executive Overview' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2. Privacy & Data Protection' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '3. Cybersecurity Controls' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '4. Engineering & Automated Testing' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '5. Performance & Accessibility' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '6. Continuous Improvement History' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '7. Evidence, Methodology & Exceptions' })).toBeInTheDocument();

    expect(screen.getByTestId('assessment-card-blacklight')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-card-siteprivacyscore')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-card-wave')).toHaveTextContent(/Inconclusive/i);
    expect(screen.getByTestId('assessment-card-wave')).not.toHaveTextContent(/Verified Live/i);
    expect(screen.getByTestId('assessment-card-noru')).toHaveTextContent(/Provisional/i);
    expect(screen.getByTestId('assessment-card-noru')).toHaveTextContent(/Historical/i);
    expect(screen.getByTestId('assessment-card-dependency-audit')).toHaveTextContent(/Verified Locally/i);
    expect(screen.getByTestId('assessment-card-axe-core')).toHaveTextContent(/Verified Live/i);

    fireEvent.click(screen.getByRole('button', { name: 'Verified Live' }));
    expect(screen.getByTestId('assessment-card-blacklight')).toBeInTheDocument();
    expect(screen.queryByTestId('assessment-card-siteprivacyscore')).toBeNull();

    fireEvent.click(screen.getByTestId('trust-open-preferences'));
    expect(prefSpy).toHaveBeenCalledOnce();
  });

  it('renders localized French copy cleanly on /fr/trust', () => {
    renderTrust('/fr/trust');
    expect(screen.getByRole('heading', { level: 1, name: 'Centre de confiance' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '1. Aperçu exécutif' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '4. Ingénierie et tests automatisés' })).toBeInTheDocument();
  });
});
