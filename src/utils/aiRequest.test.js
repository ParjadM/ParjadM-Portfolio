import { afterEach, expect, it, vi } from 'vitest';
import { interviewMessages, postAi, postAiJson } from './aiRequest.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([413, 429])('preserves status %i when a proxy returns an HTML error', async status => {
  const request = vi.fn().mockResolvedValue(new Response('<html>Error</html>', { status }));
  vi.stubGlobal('fetch', request);
  const { res, data } = await postAiJson('/api/ai/job-fit', {});
  expect(res.status).toBe(status);
  expect(data).toBeNull();
  expect(request).toHaveBeenCalledOnce();
});

it('rejects invalid JSON in a successful response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Error</html>')));
  await expect(postAiJson('/api/ai/interview', {})).rejects.toThrow();
});

it('times out while reading a stalled body without spending another request', async () => {
  vi.useFakeTimers();
  const request = vi.fn(async (_, { signal }) => ({
    ok: true,
    json: () => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    }),
  }));
  vi.stubGlobal('fetch', request);
  const result = postAiJson('/api/ai/interview', {}).catch(error => error);
  await vi.advanceTimersByTimeAsync(45_000);
  expect((await result).name).toBe('TimeoutError');
  expect(request).toHaveBeenCalledOnce();
});

it('keeps the same deadline active while consuming a streamed response', async () => {
  vi.useFakeTimers();
  const request = vi.fn(async (_, { signal }) => ({
    body: new ReadableStream({
      start(controller) {
        signal.addEventListener('abort', () => controller.error(signal.reason));
      },
    }),
  }));
  vi.stubGlobal('fetch', request);
  const result = postAi('/api/ai/chat/stream', {}, undefined, response => response.body.getReader().read())
    .catch(error => error);
  await vi.advanceTimersByTimeAsync(45_000);
  expect((await result).name).toBe('TimeoutError');
  expect(request).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('cancels a pending request and skips calls after navigation', async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const request = vi.fn().mockResolvedValue(Response.json({ reply: 'Late reply' }));
  vi.stubGlobal('fetch', request);
  const pending = postAiJson('/api/ai/interview', {}, controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  await expect(postAiJson('/api/ai/interview', {}, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(request).toHaveBeenCalledOnce();
  expect(request.mock.calls[0][1].signal.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

const message = (role, text) => ({ role, parts: [{ text }] });
const byteLength = messages => new TextEncoder().encode(JSON.stringify({ messages, locale: 'fr' })).length;

it('drops old interview exchanges in pairs and sends the complete next question', () => {
  const history = Array.from({ length: 3 }, (_, index) => [
    message('user', index + '問'.repeat(4000)),
    message('model', 'A'.repeat(15500)),
  ]).flat();
  const question = message('user', '問'.repeat(4000));
  const context = interviewMessages(history, question);
  expect(context).toEqual([...history.slice(-4), question]);
  expect(byteLength(context)).toBeLessThan(100 * 1024);
  expect(history).toHaveLength(6);
});

it('keeps the latest 20 debrief pairs under the body limit even with escaped text', () => {
  const history = Array.from({ length: 21 }, (_, index) => [
    message('user', String(index) + '🎓'.repeat(3000)),
    message('model', '\u0001'.repeat(2200)),
  ]).flat();
  const context = interviewMessages(history, null);
  expect(context.map(entry => entry.role)).toEqual(history.slice(-40).map(entry => entry.role));
  expect(context[0].parts[0].text).toMatch(/^1🎓+…$/u);
  expect(byteLength(context)).toBeLessThan(100 * 1024);
  expect(history[2].parts[0].text).not.toContain('…');
});
