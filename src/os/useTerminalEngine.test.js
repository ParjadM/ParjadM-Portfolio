import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTerminalEngine } from './useTerminalEngine.js';
import { getCliPageSummary, getCliStaticAnswer } from './aiStatic.js';
import data from '../../shared/ai-static.json';

vi.mock('../utils/useLocalizedNavigate.js', () => ({ useLocalizedNavigate: () => vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: key => key, i18n: { language: 'fr' } }),
}));

function terminal() {
  const { result } = renderHook(() => useTerminalEngine({ mode: 'cli' }));
  const type = input => act(() => { result.current.setInput(input); });
  function submit(input) {
    type(input);
    return act(async () => { await result.current.handleCommand(); });
  }
  return { result, type, submit };
}

afterEach(() => vi.unstubAllGlobals());

describe('terminal AI mode', () => {
  it('uses localized page summaries and matches whole topics only', () => {
    expect(getCliPageSummary('/fr/projects/')).toEqual(data.fr.pages['/projects']);
    expect(getCliPageSummary('/projects', 'fr-CA')).toEqual(data.fr.pages['/projects']);
    expect(getCliPageSummary('constructor')).toBeNull();
    expect(getCliStaticAnswer('a reaction')).toBeNull();
    expect(getCliStaticAnswer('What is a tree node?')).toBeNull();
    expect(getCliStaticAnswer('Node.js')).toEqual(data.topics.node);
    expect(getCliStaticAnswer('Expliquez un arbre de Fenwick', '/fr/cli')).toEqual(data.fr.topics['fenwick tree']);
    expect(getCliStaticAnswer('Explain React!')).toEqual(data.topics.react);
  });

  it('keeps static commands local at both prompts', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const { result, submit } = terminal();
    await submit('ai summarize /projects');
    expect(result.current.history.at(-1).text).toBe(data.fr.pages['/projects']);
    await submit('ai');
    await submit('ai help');
    expect(result.current.history.at(-1).text).toContain('ai explain');
    await submit('ai explain react');
    expect(result.current.history.at(-1).text).toBe(data.fr.topics.react);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('preserves the draft while busy and cannot reenter AI mode after exit', async () => {
    let finish;
    vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { finish = resolve; })));
    const { result, type, submit } = terminal();
    await submit('ai');
    type('Question');
    let pending;
    act(() => { pending = result.current.handleCommand(); });
    expect(result.current.input).toBe('');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ locale: 'fr', pageContext: { pathname: '/cli' } });
    await submit('Next question');
    expect(fetch).toHaveBeenCalledOnce();
    expect(result.current.input).toBe('Next question');
    await submit('exit');
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    type('ls');
    await act(async () => {
      finish(Response.json({ reply: 'Late' }));
      await pending;
    });
    expect(result.current.aiState.active).toBe(false);
    expect(result.current.input).toBe('ls');
    expect(result.current.history.at(-1).text).toBe('Exited AI mode.');
  });
});
