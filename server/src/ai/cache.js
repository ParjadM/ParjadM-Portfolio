import crypto from 'crypto'
import { redisClient } from '../db/redis.js'
import { AiCache } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { normalizeText } from './normalize.js'
import { normalizeLocale } from './locale.js'

const cacheEpochKey = 'public-reply-cache-epoch-v2'

export function buildCacheKey(feature, userMessage, requestContext, knowledgeVersion, locale) {
  const normalized = normalizeText(userMessage)
  const raw = JSON.stringify([feature, normalizeLocale(locale), normalized, requestContext, knowledgeVersion || '0'])
  return crypto.createHash('sha256').update(raw).digest('hex')
}

function redisKey(cacheKey) {
  return `ai_public_reply:${cacheKey}`
}

export async function getReplyCacheEpoch() {
  if (currentEngine !== 'mongo') return null
  try {
    const record = await AiCache.findOne({ key: cacheEpochKey }, { value: 1 }).maxTimeMS(1500).lean()
    return record?.value || 'initial'
  } catch {
    console.warn('AI reply cache version unavailable')
    return null
  }
}

export async function invalidatePublicReplyCache() {
  if (currentEngine !== 'mongo') return
  await AiCache.updateOne({ key: cacheEpochKey }, { $set: { value: crypto.randomUUID() } }, { upsert: true, maxTimeMS: 2500 })
}

async function getMongoCache(cacheKey) {
  if (currentEngine !== 'mongo') return null
  const doc = await AiCache.findOne({ key: cacheKey }).lean()
  if (!doc || !(doc.expiresAt > new Date())) return null
  return doc.value
}

async function setMongoCache(cacheKey, value, ttlSeconds) {
  if (currentEngine !== 'mongo') return
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000)
  await AiCache.findOneAndUpdate(
    { key: cacheKey },
    { value, expiresAt, removeAt: expiresAt },
    { upsert: true, new: true }
  )
}

export async function getCached(cacheKey, asJson = false) {
  if (redisClient) {
    try {
      const cached = await redisClient.get(redisKey(cacheKey))
      if (cached != null) {
        if (asJson) {
          return typeof cached === 'string' ? JSON.parse(cached) : cached
        }
        return typeof cached === 'string' ? cached : JSON.stringify(cached)
      }
    } catch {
      console.warn('Redis reply cache read unavailable')
    }
  }

  try {
    const mongoValue = await getMongoCache(cacheKey)
    if (mongoValue == null) return null
    return asJson ? JSON.parse(mongoValue) : mongoValue
  } catch {
    console.warn('Mongo reply cache read unavailable')
    return null
  }
}

export async function setCached(cacheKey, value, ttlSeconds, asJson = false) {
  const serialized = asJson ? JSON.stringify(value) : String(value)

  if (redisClient) {
    try {
      await redisClient.set(redisKey(cacheKey), serialized, { ex: ttlSeconds })
      return
    } catch {
      console.warn('Redis reply cache write unavailable')
    }
  }

  try {
    await setMongoCache(cacheKey, serialized, ttlSeconds)
  } catch {
    console.warn('Mongo reply cache write unavailable')
  }
}
