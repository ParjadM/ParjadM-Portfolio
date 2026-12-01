export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function slugContext(context) {
  if (!context) return ''
  return normalizeText(String(context).slice(0, 120))
}

export function extractLastUserMessage(messages) {
  if (!Array.isArray(messages)) return ''
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    const text = message?.parts?.[0]?.text ?? message?.content ?? message?.text
    if (typeof text === 'string' && text.trim() && (message.role === 'user' || !message.role)) {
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
    const text = message?.parts?.[0]?.text ?? message?.content ?? message?.text
    if (!['user', 'model'].includes(role) || typeof text !== 'string' || !text.trim()) return []
    return [{ role, parts: [{ text: text.slice(0, 6000) }] }]
  })
}

export function formatInterviewTranscript(messages, maxChars = 6000) {
  const lines = trimMessages(messages, 20).map((message) => {
    const text = message.parts[0].text
    const role = message.role === 'user' ? 'Interviewer' : 'Parjad'
    return `${role}: ${String(text).trim()}`
  }).filter((line) => line.length > 12)

  let transcript = lines.join('\n')
  if (transcript.length > maxChars) {
    transcript = transcript.slice(-maxChars)
  }
  return transcript
}

export function countUserTurns(messages) {
  return trimMessages(messages, 20).filter(message => message.role === 'user').length
}
