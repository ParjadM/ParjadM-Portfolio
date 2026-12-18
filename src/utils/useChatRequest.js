import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { consumeAiChatStream } from './aiStream.js'
import { MAX_CHAT_CHARS, postAi } from './aiRequest.js'

function message(role, text) {
  return { role, parts: [{ text }] }
}

// Keep complete exchanges only. Reserve room for server-side portfolio context.
function recentMessages(history, text) {
  const messages = [...history.slice(-4), message('user', text)]
  const encoder = new TextEncoder()
  while (messages.length > 1 && encoder.encode(JSON.stringify(messages)).length > 10_000) {
    messages.splice(0, 2)
  }
  return messages
}

export function useChatRequest(apiUrl = '') {
  const { t, i18n } = useTranslation()
  const locale = i18n.language?.startsWith('fr') ? 'fr' : 'en'
  const [loading, setLoading] = useState(false)
  const active = useRef(null)
  const history = useRef(null)

  useEffect(() => () => {
    active.current?.abort()
    active.current = null
  }, [])

  function cancel() {
    active.current?.abort()
    active.current = null
    setLoading(false)
  }

  function reset() {
    cancel()
    history.current = null
  }

  async function ask(text, pageContext, onToken) {
    if (active.current) return null
    if (text.length > MAX_CHAT_CHARS) return { error: t('chatbot.tooLong') }
    const controller = new AbortController()
    active.current = controller
    setLoading(true)
    try {
      // The server resolves public project and article details by id.
      const { type, pathname, id, title } = pageContext
      const scope = JSON.stringify([locale, type, pathname, id || title])
      const messages = recentMessages(history.current?.scope === scope ? history.current.messages : [], text)
      const payload = { messages, pageContext: { type, pathname, id, title }, locale }
      const url = onToken ? '/api/ai/chat/stream' : `${apiUrl}/api/ai/chat`
      const { fullText } = await postAi(url, payload, controller.signal, response =>
        consumeAiChatStream(response, {
          onToken: token => { if (!controller.signal.aborted) onToken?.(token) },
        }))
      if (controller.signal.aborted) return null
      history.current = { scope, messages: [...messages, message('model', fullText)] }
      return { reply: fullText }
    } catch (error) {
      if (controller.signal.aborted) return null
      if (error?.status === 429) return { error: t('chatbot.busy') }
      if (error?.status === 413) return { error: t('chatbot.tooLong') }
      return { error: t('chatbot.replyFailed') }
    } finally {
      if (active.current === controller) {
        active.current = null
        setLoading(false)
      }
    }
  }

  return { ask, loading, cancel, reset, locale }
}
