import crypto from 'crypto'
import { BlogPost } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { askGemini, parseModelReply } from './askGemini.js'
import { getReplyCacheEpoch } from './cache.js'
import { normalizeLocale } from './locale.js'
import { aiConfig } from '../config/ai.js'
import { recordAiEvent } from './analytics.js'

const TLDR_PROMPT = `You write concise blog TL;DR summaries in 2-3 sentences.
Be accurate, friendly, and avoid fluff.`

const JUNIOR_PROMPT = `You explain technical blog content in plain language for a junior developer.
Use short paragraphs, define jargon, and keep it under 150 words.`

const databaseUnavailable = { ok: false, status: 503, code: 'DATABASE_UNAVAILABLE', error: 'Article database temporarily unavailable' }

function articleExcerpt(content) {
  // Reserve room for the title, system instructions and JSON wrapper. Include
  // the conclusion for long articles and never split a Unicode code point.
  if (Buffer.byteLength(JSON.stringify(content)) <= 12_000) return content
  const characters = Array.from(content)
  let size = 4000
  while (size > 0) {
    const text = characters.slice(0, size).join('') + ' […] ' + characters.slice(-Math.ceil(size / 2)).join('')
    if (Buffer.byteLength(JSON.stringify(text)) <= 12_000) return text
    size = Math.floor(size * 0.8)
  }
  return ''
}

export async function explainBlogPost({ postId, mode, locale, req }, { generate = askGemini } = {}) {
  if (!postId || !['tldr', 'junior'].includes(mode)) {
    return { ok: false, status: 400, error: 'postId and mode (tldr|junior) are required' }
  }

  if (typeof postId !== 'string' || !/^[0-9a-f]{24}$/i.test(postId)) {
    return { ok: false, status: 404, error: 'Post not found' }
  }

  if (currentEngine !== 'mongo') return databaseUnavailable
  const published = { _id: postId, status: 'published', publishAt: { $lte: new Date() } }
  const language = normalizeLocale(locale)
  const key = `${mode}_${language}`
  let doc
  try {
    doc = await BlogPost.findOne(published, { title: 1, category: 1, content: 1, [`aiSummaries.${key}`]: 1 }).lean()
  } catch {
    // Only failures before generation can be retried without risking a second charge.
    return databaseUnavailable
  }

  if (!doc) {
    return { ok: false, status: 404, error: 'Post not found' }
  }

  const systemPromptBase = mode === 'tldr' ? TLDR_PROMPT : JUNIOR_PROMPT
  const ttl = aiConfig.publicSummaryCacheTtl
  const epoch = Number.isInteger(ttl) && ttl > 0 ? await getReplyCacheEpoch() : null
  const version = crypto.createHash('sha256').update(JSON.stringify([
    key, epoch, aiConfig.model, systemPromptBase, doc.title, doc.category, doc.content,
  ])).digest('hex')
  const cached = doc.aiSummaries?.[key]
  const pathname = `/blog/${postId}`
  if (epoch && cached?.version === version && cached.expiresAt > new Date() && parseModelReply(cached.reply)) {
    recordAiEvent({
      feature: 'blog-explain',
      source: 'stored',
      pathname,
    })
    return { ok: true, source: 'stored', reply: cached.reply, mode }
  }

  const content = String(doc.content || '').replace(/\s+/g, ' ').trim()
  if (!content) return { ok: false, status: 422, error: 'This article has no text to summarize.' }
  const userMessage = `Title: ${doc.title}\nCategory: ${doc.category || 'general'}\n\nContent:\n${articleExcerpt(content)}`

  const result = await generate({
    feature: 'blog-explain',
    userMessage,
    locale: language,
    pageContext: { pathname },
    systemPromptBase,
    knowledgeKey: 'global',
    skipFaq: true,
    skipStatic: true,
    skipKnowledge: true,
    responseFormat: 'text',
    req,
    publicCacheTtl: ttl,
    publicCacheVersion: epoch && version,
    maxOutputTokensOverride: aiConfig.maxOutputTokensDetailed,
  })

  if (!result.ok) {
    return result
  }

  if (!parseModelReply(result.reply)) {
    return { ok: false, status: 502, error: 'The AI returned an empty summary. Please retry.' }
  }

  if (epoch && result.source !== 'cache') {
    // Avoid attaching an old summary to a changed article or changing its editorial timestamp.
    const expiresAt = new Date(Date.now() + Math.min(ttl, 2_592_000) * 1000)
    try {
      await BlogPost.updateOne(
        { ...published, content: doc.content, title: doc.title, category: doc.category },
        { $set: { [`aiSummaries.${key}`]: { version, expiresAt, reply: result.reply } } },
        { timestamps: false },
      )
    } catch {
      console.warn('Blog summary generated but could not be saved')
    }
  }

  return { ok: true, source: result.source, reply: result.reply, mode }
}
