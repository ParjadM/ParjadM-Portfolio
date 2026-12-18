import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import i18n, { ensureLocale } from '../i18n.js';
import { MockInterviewPage } from './MockInterviewPage.jsx';

afterEach(async () => {
  vi.unstubAllGlobals();
  await i18n.changeLanguage('en');
});

function startInterview(request) {
  vi.stubGlobal('fetch', request);
  const view = render(<HelmetProvider><MemoryRouter><MockInterviewPage /></MemoryRouter></HelmetProvider>);
  fireEvent.click(screen.getByRole('button', { name: i18n.t('interview.recruiter') }));
  const input = screen.getByRole('textbox');
  const send = screen.getByRole('button', { name: i18n.t('chatbot.send') });
  const debrief = screen.getByRole('button', { name: i18n.t('interview.debrief') });
  function ask(text) {
    fireEvent.change(input, { target: { value: text } });
    fireEvent.click(send);
  }
  return { ...view, ask, input, send, debrief };
}

it('restores failed questions and excludes errors, prompts and incomplete turns from interview context', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ reply: { message: 'malformed answer' } }))
    .mockResolvedValueOnce(Response.json({ error: 'Internal details' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ reply: 'First answer' }))
    .mockResolvedValueOnce(Response.json({ reply: 'Second answer' }));
  const { ask, input, debrief } = startInterview(request);
  ask('First question?');
  expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('chatbot.replyFailed'));
  expect(input).toHaveValue('First question?');
  ask('Failed question?');
  await screen.findByRole('alert');
  expect(screen.queryByText(/Internal details/)).toBeNull();
  ask('Replacement question?');
  await screen.findByText('First answer');
  expect(debrief).toBeDisabled();
  ask('Next question?');
  await screen.findByText('Second answer');
  const payload = JSON.parse(request.mock.calls[3][1].body);
  expect(payload.isRecruiter).toBe(true);
  expect(payload.messages.map(message => message.parts[0].text)).toEqual([
    'Replacement question?', 'First answer', 'Next question?',
  ]);
});

it('serializes questions and debriefs, validates feedback, and clears it after a new exchange', async () => {
  await i18n.changeLanguage(await ensureLocale('fr'));
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ reply: 'Réponse 1' }))
    .mockResolvedValueOnce(Response.json({ reply: 'Réponse 2' }))
    .mockResolvedValueOnce(Response.json({ reply: 'Réponse 3' }))
    .mockResolvedValueOnce(Response.json({ overallSummary: 'Résumé', strengths: 'invalid' }))
    .mockResolvedValueOnce(Response.json({
      overallSummary: 'Résumé', strengths: ['Clarté'], standoutAnswers: ['Premier exemple'], weakAnswers: ['Second exemple'],
    }))
    .mockResolvedValueOnce(Response.json({ reply: 'Réponse 4' }));
  const { ask, input, send, debrief } = startInterview(request);
  for (let index = 1; index <= 3; index++) {
    ask('Question ' + index);
    expect(debrief).toBeDisabled();
    await screen.findByText('Réponse ' + index);
  }
  expect(debrief).toBeEnabled();
  fireEvent.click(debrief);
  fireEvent.change(input, { target: { value: 'Question 4' } });
  expect(send).toBeDisabled();
  expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('interview.debriefFailed'));
  const payload = JSON.parse(request.mock.calls[3][1].body);
  expect(payload.locale).toBe('fr');
  expect(payload.messages).toHaveLength(6);
  fireEvent.click(debrief);
  const feedback = await screen.findByRole('region', { name: 'Débriefing de l’entrevue' });
  expect(feedback).toHaveTextContent('Premier exemple');
  expect(feedback).toHaveTextContent('Second exemple');
  expect(feedback).toHaveTextContent('Forces');
  expect(debrief).toBeDisabled();
  fireEvent.click(send);
  await screen.findByText('Réponse 4');
  expect(feedback).not.toBeInTheDocument();
  expect(debrief).toBeEnabled();
});

it('uses server-configured debrief thresholds and blocks oversized questions locally', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ reply: 'Answer', debriefMinTurns: 1 }))
    .mockResolvedValueOnce(Response.json({ debriefMinTurns: 5 }, { status: 400 }));
  const { ask, debrief } = startInterview(request);
  ask('x'.repeat(6001));
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('chatbot.tooLong'));
  ask('Question?');
  await screen.findByText('Answer');
  expect(debrief).toBeEnabled();
  fireEvent.click(debrief);
  expect(await screen.findByRole('alert')).toHaveTextContent('5 questions');
  expect(debrief).toBeDisabled();
});

it('aborts the in-flight question when leaving the interview', () => {
  const request = vi.fn(() => new Promise(() => {}));
  const { ask, unmount } = startInterview(request);
  ask('Question?');
  const { signal } = request.mock.calls[0][1];
  unmount();
  expect(signal.aborted).toBe(true);
});
