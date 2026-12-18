export const MAX_CHAT_CHARS = 6000;

// One attempt only. The deadline also covers consumption of the response body.
export async function postAi(path, body, signal, consumeResponse) {
  if (signal?.aborted) throw signal.reason || new DOMException('Aborted', 'AbortError');
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), 45_000);
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await consumeResponse(res);
    if (controller.signal.aborted) throw controller.signal.reason || new DOMException('Aborted', 'AbortError');
    return result;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export function postAiJson(path, body, signal) {
  return postAi(path, body, signal, async res => {
    const data = await res.json().catch(error => {
      // A proxy may use an HTML or empty body for 413 and 429 responses.
      if (res.ok) throw error;
      return null;
    });
    return { res, data };
  });
}

export function interviewMessages(history, question) {
  const messages = history.slice(question ? -6 : -40);
  const encoder = new TextEncoder();
  // Leave room for the remaining fields under the API's 100 KiB JSON limit.
  const tooLarge = () => encoder.encode(JSON.stringify(messages)).length > 90_000;
  if (question) {
    messages.push(question);
    while (messages.length > 1 && tooLarge()) messages.splice(0, 2);
    return messages;
  }
  if (!tooLarge()) return messages;

  // Preserve both sides of every debrief exchange. JSON escaping costs up
  // to six bytes per code point, plus the role and parts wrappers.
  const limit = Math.floor(14_000 / messages.length);
  return messages.map(message => {
    const text = Array.from(message.parts[0].text);
    if (text.length <= limit) return message;
    return { role: message.role, parts: [{ text: text.slice(0, limit).join('') + '…' }] };
  });
}

export function isTextList(value) {
  return Array.isArray(value) && value.every(item => typeof item === 'string' && item.trim());
}
