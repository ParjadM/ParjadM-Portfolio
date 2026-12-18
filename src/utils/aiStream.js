function requestError(status) {
  return Object.assign(new Error('Chat request failed'), { status })
}

export async function consumeAiChatStream(response, { onMeta, onToken } = {}) {
  if (!response.ok) throw requestError(response.status)
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()

  if (contentType === 'application/json') {
    const data = await response.json()
    if (typeof data?.reply !== 'string' || !data.reply.trim()) throw new Error('Invalid chat reply')
    onMeta?.({ source: data.source || 'gemini' })
    onToken?.(data.reply)
    return { fullText: data.reply, source: data.source || 'gemini' }
  }

  if (!response.body || contentType !== 'text/event-stream') {
    throw new Error('Invalid chat response')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let fullText = ''
  let source = 'gemini'
  let receivedMeta = false
  let complete = false

  const processEventBlock = (block) => {
    const lines = block.split('\n')
    let eventName = 'message'
    let dataLine = ''

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLine += line.slice(5).trim()
      }
    }

    if (!['meta', 'token', 'error', 'done'].includes(eventName)) return
    const payload = JSON.parse(dataLine)

    if (eventName === 'meta') {
      receivedMeta = true
      source = payload.source || source
      onMeta?.(payload)
    } else if (eventName === 'token') {
      if (typeof payload?.text !== 'string') throw new Error('Invalid chat token')
      fullText += payload.text
      onToken?.(payload.text)
    } else if (eventName === 'error') {
      throw requestError(payload?.status)
    } else if (eventName === 'done') {
      complete = true
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() || ''
      for (const block of blocks) {
        processEventBlock(block)
        if (complete) break
      }
      if (complete) {
        await reader.cancel().catch(() => {})
        break
      }
    }
    if (!complete) processEventBlock(buffer + decoder.decode())
    // Token-only streams end at EOF. Our server frames replies with meta and done.
    if (receivedMeta && !complete) throw new Error('Incomplete chat reply')
    if (!fullText.trim()) throw new Error('Empty chat reply')
    return { fullText, source }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}

export async function sendChatStream(payload, signal) {
  return fetch('/api/ai/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
}
