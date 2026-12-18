export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}_\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function slugContext(context) {
  if (!context) return ''
  return normalizeText(String(context).slice(0, 120))
}

function messageText(message) {
  const text = message?.parts?.[0]?.text ?? message?.content ?? message?.text
  return typeof text === 'string' ? text : ''
}

export function extractLastUserMessage(messages) {
  if (!Array.isArray(messages)) return ''
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    const text = messageText(message)
    if (text.trim() && (message.role === 'user' || message.role == null)) {
      return text
    }
  }
  return ''
}

export function trimMessages(messages, maxTurns) {
  if (!Array.isArray(messages) || messages.length === 0) return []
  const limit = Number.isFinite(maxTurns) ? Math.min(40, Math.max(2, maxTurns * 2)) : 8
  return messages.slice(-limit).flatMap(message => {
    const role = message?.role ?? 'user'
    const text = messageText(message)
    if (!['user', 'model'].includes(role) || !text.trim()) return []
    return [{ role, parts: [{ text: text.slice(0, 6000) }] }]
  })
}

// Measure text as it will appear inside the provider's JSON record.
function encodedBytes(text) {
  return Buffer.byteLength(JSON.stringify(text)) - 2
}

function excerpt(text, limit) {
  let remaining = limit - encodedBytes('…')
  let prefix = ''
  for (const character of text) {
    remaining -= encodedBytes(character)
    if (remaining < 0) break
    prefix += character
  }
  return prefix && prefix + '…'
}

export function buildInterviewTranscript(messages, maxBytes = 6000) {
  const recent = Array.isArray(messages) ? messages.slice(-40) : []
  const lines = []
  for (let i = 1; i < recent.length; i++) {
    const question = recent[i - 1]
    const answer = recent[i]
    // Check adjacency before filtering so an unrelated reply cannot fill a gap.
    if (question?.role !== 'user' || answer?.role !== 'model') continue
    const q = messageText(question).replace(/\s+/g, ' ').trim()
    const a = messageText(answer).replace(/\s+/g, ' ').trim()
    if (!q || !a) continue
    lines.push({ label: 'Interviewer: ', text: q, bytes: encodedBytes(q) })
    lines.push({ label: 'Parjad: ', text: a, bytes: encodedBytes(a) })
  }

  const labels = lines.map(line => line.label).join('\n')
  let budget = maxBytes - Buffer.byteLength(JSON.stringify(labels))
  let remaining = lines.length
  // Keep short answers intact, then share the remaining space across longer ones.
  for (const line of [...lines].sort((a, b) => a.bytes - b.bytes)) {
    const limit = Math.floor(budget / remaining)
    if (line.bytes > limit) {
      line.text = excerpt(line.text, limit)
      if (!line.text) return { turns: 0, text: '' }
    }
    budget -= encodedBytes(line.text)
    remaining--
  }
  return { turns: lines.length / 2, text: lines.map(line => line.label + line.text).join('\n') }
}

export function formatInterviewTranscript(messages, maxBytes) {
  return buildInterviewTranscript(messages, maxBytes).text
}

export function countUserTurns(messages) {
  return trimMessages(messages, 20).filter(message => message.role === 'user').length
}
