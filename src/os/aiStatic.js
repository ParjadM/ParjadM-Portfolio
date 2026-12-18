import staticData from '../../shared/ai-static.json'
import { topicAnswer } from '../../shared/aiTopics.js'
import { getLocaleFromPath, stripLocalePrefix } from '../utils/i18nRouting.js'

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function translations(pathname, locale) {
  return locale?.startsWith('fr') || getLocaleFromPath(pathname) === 'fr' ? staticData.fr : null
}

export function getCliStaticAnswer(query, pathname = '', locale) {
  const normalized = normalize(query)
  if (!normalized) return null

  const topic = topicAnswer(normalized, translations(pathname, locale) || staticData)
  if (topic) return topic

  if (pathname) {
    const pagePatterns = ['this page', 'where am i', 'cette page', 'où suis-je']
    if (pagePatterns.some(p => normalized === normalize(p))) {
      return getCliPageSummary(pathname, locale)
    }
  }
  return null
}

export function getCliPageSummary(pathname, locale) {
  if (!pathname || typeof pathname !== 'string') return null
  const path = stripLocalePrefix(pathname).replace(/\/+$/, '') || '/'
  const pages = translations(pathname, locale)?.pages
  if (pages && Object.hasOwn(pages, path)) return pages[path]
  return Object.hasOwn(staticData.pages, path) ? staticData.pages[path] : null
}

export const CLI_AI_HELP = `AI subcommands (static — no API tokens):
  ai help                     Show this help
  ai explain <topic>          Explain a topic (e.g. lqft, react)
  ai summarize <path>         Summarize a site page (e.g. /projects)
  ai                          Enter interactive AI chat mode`

// The same commands must stay local both at the shell prompt and inside ai>.
export function runStaticAiCommand(args, pushToHistory, locale) {
  const sub = args[0]?.toLowerCase()
  if (sub === 'help') {
    pushToHistory('system', CLI_AI_HELP)
  } else if (sub === 'explain') {
    const topic = args.slice(1).join(' ').replace(/^["']|["']$/g, '')
    if (!topic) pushToHistory('error', 'ai explain: missing topic. Example: ai explain lqft')
    else pushToHistory('system', getCliStaticAnswer(topic, '', locale) || 'No static answer for that topic. Use plain `ai` for live chat.')
  } else if (sub === 'summarize') {
    const path = args[1] || '/'
    const summary = getCliPageSummary(path.startsWith('/') ? path : `/${path}`, locale)
    pushToHistory('system', summary || `No static summary for ${path}. Try /projects or /stats.`)
  } else {
    return false
  }
  return true
}
