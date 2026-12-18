import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Chatbot from './Chatbot.jsx';
import { AIAssistantApp } from './os/AIAssistantApp.jsx';
import { consumeAiChatStream } from '../utils/aiStream.js';

vi.mock('../i18n.js', () => ({ default: { t: key => key, language: 'fr' } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: key => key, i18n: { language: 'fr' } }),
}));

function chat(request) {
  return <MemoryRouter><Chatbot openRequest={request} onClose={() => {}} /></MemoryRouter>;
}

function stream(body) {
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
}

function submit(value) {
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value } });
  fireEvent.submit(input.closest('form'));
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe('chat requests', () => {
  it('keeps a project on reopen and excludes its history when switching cards', async () => {
    const prompt = id => ({
      autoSend: true, message: 'Overview ' + id,
      pageContext: { type: 'project', pathname: '/projects', id, title: id },
    });
    fetch.mockResolvedValueOnce(Response.json({ reply: 'First overview' }))
      .mockResolvedValueOnce(Response.json({ reply: 'Follow-up answer' }))
      .mockResolvedValueOnce(Response.json({ reply: 'Second overview' }));
    const { rerender } = render(chat(prompt('one')));
    await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('First overview'));
    fireEvent.click(screen.getByRole('button', { name: 'chatbot.close' }));
    rerender(chat({}));
    submit('Follow-up');
    await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Follow-up answer'));
    const followUp = JSON.parse(fetch.mock.calls[1][1].body);
    expect(followUp.pageContext.id).toBe('one');
    expect(followUp.messages.map(m => m.parts[0].text)).toEqual(['Overview one', 'First overview', 'Follow-up']);
    fireEvent.click(screen.getByRole('button', { name: 'chatbot.close' }));
    rerender(chat(prompt('two')));
    await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Second overview'));
    expect(JSON.parse(fetch.mock.calls[2][1].body)).toMatchObject({
      pageContext: { id: 'two' }, messages: [{ role: 'user', parts: [{ text: 'Overview two' }] }],
    });
  });

  it('sends a project prompt once with only the public identifier and display context', async () => {
    fetch.mockResolvedValueOnce(Response.json({ reply: 'Une démo interactive.' }));
    const context = { type: 'project', pathname: '/projects', id: '/projects/cameraFx', title: 'Camera FX' };
    const request = { message: 'Parlez-moi du projet', pageContext: { ...context, description: 'extra', liveUrl: '/example' }, autoSend: true };
    render(<React.StrictMode>{chat(request)}</React.StrictMode>);
    await waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('Une démo interactive.'));
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(fetch.mock.calls[0][1].body).pageContext).toEqual(context);
  });

  it('waits for dictation to stop and ignores late results after leaving the tab', () => {
    const session = { start: vi.fn(), abort: vi.fn() };
    vi.stubGlobal('SpeechRecognition', function Recognition() { return session; });
    render(chat({}));
    fireEvent.click(screen.getByRole('button', { name: 'chatbot.voiceInput' }));
    expect(session.continuous).toBe(true);
    act(() => session.onresult({ results: [[{ transcript: 'Un' }], [{ transcript: 'deux' }]], resultIndex: 0 }));
    expect(screen.getByRole('textbox')).toHaveValue('Un deux');
    expect(screen.getByRole('button', { name: 'chatbot.send' })).toBeDisabled();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    hidden.mockRestore();
    expect(session.abort).toHaveBeenCalledOnce();
    act(() => session.onresult({ results: [[{ transcript: 'late' }]], resultIndex: 0 }));
    expect(screen.getByRole('textbox')).toHaveValue('Un deux');
    expect(screen.getByRole('button', { name: 'chatbot.send' })).toBeEnabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('discards partial replies on stream errors and retries without sending failed turns', async () => {
    fetch.mockResolvedValueOnce(stream('event: token\ndata: {"text":"partial"}\n\nevent: error\ndata: {"status":429}\n\n'))
      .mockResolvedValueOnce(Response.json({ reply: 'D’accord.' }));
    render(chat({}));
    submit('First attempt');
    const log = screen.getByRole('log');
    await waitFor(() => expect(log).toHaveTextContent('chatbot.busy'));
    expect(log).not.toHaveTextContent('partial');
    expect(screen.getByRole('textbox')).toHaveValue('First attempt');
    submit('Retry');
    await waitFor(() => expect(log).toHaveTextContent('D’accord.'));
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({
      locale: 'fr', messages: [{ role: 'user', parts: [{ text: 'Retry' }] }],
    });
  });

  it('cancels a pending reply on close and preserves the newer draft', async () => {
    let finish;
    fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { rerender } = render(chat({}));
    submit('Question');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Next draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'chatbot.close' }));
    await waitFor(() => expect(fetch.mock.calls[0][1].signal.aborted).toBe(true));
    rerender(chat({}));
    await act(async () => finish(Response.json({ reply: 'Late reply' })));
    expect(screen.getByRole('log')).not.toHaveTextContent('Late reply');
    expect(screen.getByRole('textbox')).toHaveValue('Next draft');
    expect(screen.getByRole('button', { name: 'chatbot.send' })).toBeEnabled();
  });

  it('rejects malformed tokens and truncated server streams even after valid text', async () => {
    const start = 'event: meta\ndata: {"source":"gemini"}\n\nevent: token\ndata: {"text":"first"}\n\n';
    await expect(consumeAiChatStream(stream(start))).rejects.toThrow('Incomplete');
    await expect(consumeAiChatStream(stream(start + 'event: token\ndata: {"text":{}}\n\n'))).rejects.toThrow('Invalid');
    await expect(consumeAiChatStream(stream(start + 'event: done\ndata: {}\n\n'))).resolves.toMatchObject({ fullText: 'first' });
  });

  it('sends bounded, localized OS history and handles malformed JSON replies without crashing', async () => {
    fetch.mockResolvedValueOnce(Response.json({ reply: { invalid: true } }));
    render(<AIAssistantApp voice={{}} />);
    submit('Invalid');
    expect(await screen.findByText('chatbot.replyFailed')).toBeVisible();
    for (let i = 1; i <= 4; i++) {
      fetch.mockResolvedValueOnce(Response.json({ reply: 'Answer ' + i }));
      submit('Question ' + i);
      expect(await screen.findByText('Answer ' + i)).toBeVisible();
    }
    const payload = JSON.parse(fetch.mock.calls.at(-1)[1].body);
    expect(payload).toMatchObject({ locale: 'fr', pageContext: { pathname: '/os' } });
    expect(payload.messages.map(m => m.parts[0].text)).toEqual([
      'Question 2', 'Answer 2', 'Question 3', 'Answer 3', 'Question 4',
    ]);
  });
});
