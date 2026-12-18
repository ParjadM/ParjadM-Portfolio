import { readFileSync } from 'node:fs'
import { topicAnswer } from '../../../shared/aiTopics.js'
import { normalizeText } from './normalize.js'
import { normalizeLocale } from './locale.js'
import { normalizePageContext, publicAiPath } from './pageContext.js'

const staticData = JSON.parse(readFileSync(new URL('../../../shared/ai-static.json', import.meta.url), 'utf8'))

function localizedData(locale) {
  return normalizeLocale(locale) === 'fr' ? staticData.fr : staticData
}

function buildProjectBlurb(ctx, locale) {
  const french = normalizeLocale(locale) === 'fr'
  const tags = ctx.tags?.length ? ` ${french ? 'Technologies' : 'Tech'}: ${ctx.tags.join(', ')}.` : ''
  const links = []
  if (ctx.githubUrl) links.push(`GitHub: ${ctx.githubUrl}`)
  if (ctx.liveUrl) links.push(`${french ? 'Démo' : 'Demo'}: ${ctx.liveUrl}`)
  const fallback = french ? 'Un projet de Parjad.' : 'A portfolio project by Parjad.'
  return `${ctx.title} — ${ctx.description || fallback}${tags}${links.length ? ' ' + links.join(' | ') : ''}`
}

function isProjectOverview(question, title) {
  if ([
    'this project', 'about this project', 'tell me about this project', 'what is this project',
    'what does this do', 'how does this work', 'explain this project', 'what tech does this project use',
    'ce projet', 'parlez moi de ce projet', 'comment ca marche', 'explique ce projet',
  ].includes(question)) return true
  // The gallery prompt can use a localized display name different from the stored title.
  if (question.startsWith('tell me about the ') && question.endsWith(' project what it does and what tech it uses')) return true
  if (question.startsWith('parlez moi du projet ') && question.endsWith(' a quoi sert il et quelles technologies utilise t il')) return true
  const name = normalizeText(title)
  return [name, `tell me about ${name}`, `what is ${name}`, `parlez moi de ${name}`].includes(question)
}

export function matchStaticAnswer(userMessage, pageContext, locale = 'en') {
  const question = normalizeText(userMessage)
  if (!question) return null
  const ctx = normalizePageContext(pageContext)
  if (ctx?.type === 'project' && ctx.title && isProjectOverview(question, ctx.title)) {
    return buildProjectBlurb(ctx, locale)
  }
  if (ctx?.type === 'blog' && ctx.title && ctx.excerpt && normalizeLocale(locale) !== 'fr' &&
    ['summarize', 'summary', 'tldr', 'summarize this article', 'what is this about'].includes(question)) {
    return `${ctx.title}: ${ctx.excerpt}`
  }
  if (ctx?.pathname && ['this page', 'where am i', 'what is this page', 'what can i do here', 'ou suis je', 'cette page', 'que puis je faire ici'].includes(question)) {
    return getStaticPageSummary(ctx.pathname, locale)
  }
  return getStaticTopicAnswer(question, locale)
}

export function getStaticPageSummary(pathname, locale) {
  const path = publicAiPath(pathname)
  const { pages } = localizedData(locale || (typeof pathname === 'string' && pathname.split('/')[1]))
  return Object.hasOwn(pages, path) ? pages[path] : null
}

export function getStaticTopicAnswer(query, locale) {
  return topicAnswer(normalizeText(query), localizedData(locale))
}
