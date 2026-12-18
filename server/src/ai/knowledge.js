import crypto from 'crypto'
import { AiKnowledge } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { aiConfig } from '../config/ai.js'
import { normalizeText } from './normalize.js'

const memoryCache = new Map()

function hashContent(content) {
  return crypto.createHash('sha256').update(content || '').digest('hex').slice(0, 12)
}

function splitChunks(content) {
  return content
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
}

function scoreChunk(chunk, queryWords) {
  if (queryWords.size === 0) return 0

  const chunkWords = normalizeText(chunk).split(' ')
  let score = 0
  for (const word of chunkWords) {
    if (queryWords.has(word)) score++
  }
  return score
}

function selectChunks(content, userMessage, maxChars) {
  if (!content) return ''
  if (content.length <= maxChars) return content

  const chunks = splitChunks(content)
  if (chunks.length === 0) return content.slice(0, maxChars)

  const queryWords = new Set(normalizeText(userMessage).split(' ').filter(word => word.length > 2))
  const ranked = chunks
    .map((chunk) => ({ chunk, score: scoreChunk(chunk, queryWords) }))
    .sort((a, b) => b.score - a.score)

  let result = ''
  for (const { chunk } of ranked) {
    const next = result ? `${result}\n\n${chunk}` : chunk
    if (next.length > maxChars) {
      if (!result) return chunk.slice(0, maxChars)
      break
    }
    result = next
  }

  return result || chunks[0].slice(0, maxChars)
}

async function fetchKnowledgeDoc(key) {
  // A temporary database outage must not populate the cache after recovery.
  if (currentEngine !== 'mongo') return { content: '', version: '0' }
  const cached = memoryCache.get(key)
  if (cached && Date.now() - cached.fetchedAt < aiConfig.knowledgeCacheMs) {
    return cached
  }

  const doc = await AiKnowledge.findOne({ key }).maxTimeMS(1500).lean()
  const content = doc?.content || ''
  const entry = {
    content,
    version: hashContent(content),
    fetchedAt: Date.now(),
  }
  memoryCache.set(key, entry)
  return entry
}

export async function getKnowledgeContext(knowledgeKey, userMessage) {
  const doc = await fetchKnowledgeDoc(knowledgeKey || 'global')
  const text = selectChunks(doc.content, userMessage, aiConfig.knowledgeMaxChars)
  return {
    version: doc.version,
    text,
  }
}

export function clearKnowledgeMemoryCache() {
  memoryCache.clear()
}
