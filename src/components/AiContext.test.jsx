import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import i18n, { ensureLocale } from '../i18n.js';
import { buildProjectPageContext, CHATBOT_OPEN_EVENT } from '../utils/chatbotEvents.js';
import { BlogAiExplain } from './BlogAiExplain.jsx';
import { ProjectAskAi } from './ProjectAskAi.jsx';

afterEach(async () => {
  vi.unstubAllGlobals();
  await i18n.changeLanguage('en');
});

it('opens the assistant with a stable identifier for built-in projects and prefers saved project IDs', () => {
  const onOpen = vi.fn();
  const project = { title: 'Camera FX', liveUrl: '/projects/cameraFx' };
  window.addEventListener(CHATBOT_OPEN_EVENT, onOpen, { once: true });
  render(<ProjectAskAi project={project} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ask AI about Camera FX' }));
  expect(onOpen.mock.calls[0][0].detail).toMatchObject({
    autoSend: true,
    pageContext: { type: 'project', id: project.liveUrl, pathname: '/projects' },
  });
  expect(buildProjectPageContext({ ...project, id: 'saved' }).id).toBe('saved');
  expect(buildProjectPageContext({ liveUrl: '//example.org/page' }).id).toBe('');
});

it('keeps summaries scoped to the post and language and reopens a result without spending another request', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ reply: 'English explanation' }))
    .mockResolvedValueOnce(Response.json({ reply: 'Explication en français' }))
    .mockImplementationOnce(() => new Promise(() => {}));
  vi.stubGlobal('fetch', request);
  const { rerender } = render(<BlogAiExplain postId="post" />);
  const button = screen.getByRole('button', { name: /Too long/ });
  button.focus();
  fireEvent.click(button);
  await screen.findByText('English explanation');
  expect(button).toHaveFocus();
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(button);
  expect(screen.getByText('English explanation')).toBeVisible();
  expect(request).toHaveBeenCalledOnce();
  await act(async () => { await i18n.changeLanguage(await ensureLocale('fr')); });
  expect(screen.queryByText('English explanation')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Trop long/ }));
  await screen.findByText('Explication en français');
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ postId: 'post', mode: 'tldr', locale: 'fr' });
  fireEvent.click(screen.getByRole('button', { name: /Expliquez/ }));
  rerender(<BlogAiExplain postId="next-post" />);
  expect(request.mock.calls[2][1].signal.aborted).toBe(true);
  expect(screen.queryByText('Explication en français')).toBeNull();
});
