import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ComplexityAnalyzer } from './ComplexityAnalyzer.jsx';
import i18n, { ensureLocale } from '../i18n.js';

afterEach(async () => {
  vi.unstubAllGlobals();
  await i18n.changeLanguage('en');
});

it('renders and copies the localized estimate without making an AI request', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({
    timeWithoutConstant: 'O(N log N)', memoryWithoutConstant: 'O(N)',
    explanation: 'Rank N rows.', explanationFr: 'Classer N lignes.',
  }));
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Permission denied'));
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<ComplexityAnalyzer />);
  expect(await screen.findByText('Rank N rows.')).toBeVisible();
  await act(async () => { await i18n.changeLanguage(await ensureLocale('fr')); });
  expect(screen.getByText('Classer N lignes.')).toBeVisible();
  expect(screen.queryByText(/Exact:/)).toBeNull();
  const copy = screen.getByRole('button', { name: 'Copier les métriques' });
  fireEvent.click(copy);
  await screen.findByText('Copié!');
  expect(writeText.mock.calls[0][0]).toContain('Complexité temporelle — O(N log N)');
  fireEvent.click(copy);
  expect(await screen.findByRole('status')).toHaveTextContent('Impossible de copier');
  expect(request).toHaveBeenCalledOnce();
  expect(request.mock.calls[0][0]).toBe('/complexity.json');
});

it('fails gracefully on malformed model content', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ explanation: {} })));
  render(<ComplexityAnalyzer />);
  expect(await screen.findByRole('alert')).toHaveTextContent('unavailable');
  expect(screen.queryByRole('button')).toBeNull();
});
