import { createHash, randomUUID } from 'node:crypto'
import { AiUsage } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { aiConfig } from '../config/ai.js'
import { getClientIp } from '../utils/clientIp.js'

export { getClientIp }

const budgetKey = 'gemini-budget-v2'
const budgetId = createHash('sha256').update(budgetKey).digest('hex').slice(0, 24)
const budgetFilter = { _id: budgetId }
const unavailable = Object.freeze({ ok: false, status: 503, error: 'The AI assistant is temporarily unavailable. Please try again shortly.' })
const exhausted = Object.freeze({ ok: false, status: 429, error: 'The AI assistant has reached its daily capacity. Please try again tomorrow.' })
let closedWindow

function boundedInteger(value, maximum) {
  return Number.isInteger(value) && value >= 0 ? Math.min(value, maximum) : 0
}

function limitsFor(feature, customDailyLimit) {
  const featureLimits = {
    chat: aiConfig.chatDailyPerIp,
    interview: customDailyLimit ?? aiConfig.interviewDailyPerIp,
    'job-fit': aiConfig.jobFitDailyPerIp,
    debrief: aiConfig.debriefDailyPerIp,
    'blog-explain': aiConfig.blogExplainDailyPerIp,
  }
  return {
    feature: boundedInteger(featureLimits[feature], 1000),
    global: boundedInteger(aiConfig.dailyCallLimit, 10_000),
    concurrent: boundedInteger(aiConfig.concurrentCalls, 20),
  }
}

function dayKey(now) {
  return now.toISOString().slice(0, 10)
}

function clientKey(feature, ip, day) {
  return createHash('sha256').update(JSON.stringify([feature, ip, day])).digest('hex')
}

function readCounts(document, day, client) {
  if (document?.day !== day) return { client: 0, global: 0 }
  return { client: document.clients?.[client] || 0, global: document.count || 0 }
}

function limitErrorMessage(feature, limit) {
  if (feature === 'chat') return `You've reached your limit of ${limit} questions for today. Please come back tomorrow!`
  if (feature === 'interview') return `You've reached your limit of ${limit} questions. If you'd like to ask more, please contact Parjad directly!`
  const label = { 'job-fit': 'job fit analyses', debrief: 'interview debriefs', 'blog-explain': 'blog explanations' }[feature]
  return label ? `You've reached your daily limit of ${limit} ${label}. Please try again tomorrow.` : 'Daily AI limit reached. Please try again tomorrow.'
}

function reservationUpdate({ day, now, client, lease, limits }) {
  const sameDay = { $eq: ['$day', day] }
  const currentWindow = { $lte: [{ $ifNull: ['$day', day] }, day] }
  const daily = { $cond: [sameDay, { $ifNull: ['$count', 0] }, 0] }
  const clientPath = `clients.${client}`
  const clientCount = { $cond: [sameDay, { $ifNull: [`$${clientPath}`, 0] }, 0] }
  const clients = { $cond: [sameDay, { $ifNull: ['$clients', {}] }, {}] }
  const active = {
    $filter: { input: { $ifNull: ['$active', []] }, as: 'lease', cond: { $gt: ['$$lease.expiresAt', now] } },
  }
  const admit = { $and: [
    currentWindow,
    { $lt: [daily, limits.global] },
    { $lt: [clientCount, limits.feature] },
    { $lt: [{ $size: active }, limits.concurrent] },
  ] }
  return [{ $set: {
    key: budgetKey,
    windowKey: 'atomic',
    day: { $cond: [currentWindow, day, '$day'] },
    count: { $cond: [admit, { $add: [daily, 1] }, { $cond: [currentWindow, daily, '$count'] }] },
    clients: { $cond: [admit, { $mergeObjects: [clients, { [client]: { $add: [clientCount, 1] } }] }, { $cond: [currentWindow, clients, '$clients'] }] },
    active: { $cond: [admit, { $concatArrays: [active, [lease]] }, active] },
  } }]
}

/** Admit a paid attempt and consume both counters in one atomic MongoDB write. */
export async function reserveGeminiCall({ feature, ip, customDailyLimit }) {
  if (currentEngine !== 'mongo') return unavailable
  const now = new Date()
  const day = dayKey(now)
  const limits = limitsFor(feature, customDailyLimit)
  if (limits.global === 0 || (closedWindow?.day === day && closedWindow.limit === limits.global)) return exhausted
  const client = clientKey(feature, ip, day)
  const lease = { id: randomUUID(), expiresAt: new Date(now.getTime() + aiConfig.providerTimeoutMs + 15_000) }
  const update = reservationUpdate({ day, now, client, lease, limits })
  // A unique _id keeps runtimes on one document. A competing first insert may reject
  // with a duplicate key. Its write did not consume any budget, so retry without upsert.
  const write = upsert => AiUsage.findOneAndUpdate(budgetFilter, update, {
    upsert, returnDocument: 'before', maxTimeMS: 2500, timestamps: false,
    projection: { day: 1, count: 1, active: 1, [`clients.${client}`]: 1 },
  }).lean()

  let previous
  try {
    previous = await write(true).catch(async error => {
      if (error?.code !== 11000) throw error
      const document = await write(false)
      if (!document) throw error
      return document
    })
  } catch {
    console.warn('AI budget reservation unavailable')
    return unavailable
  }

  if (previous?.day > day) return unavailable
  const counts = readCounts(previous, day, client)
  if (counts.client >= limits.feature) return { ok: false, status: 429, error: limitErrorMessage(feature, limits.feature) }
  if (counts.global >= limits.global) {
    // A confirmed exhausted counter never decreases during its UTC day. Avoid
    // more MongoDB writes from this runtime until the next window.
    closedWindow = { day, limit: limits.global }
    return exhausted
  }
  if ((previous?.active || []).filter(entry => new Date(entry.expiresAt) > now).length >= limits.concurrent) {
    return { ok: false, status: 429, error: 'The AI assistant is busy. Please try again shortly.' }
  }
  return { ok: true, leaseId: lease.id }
}

export async function releaseGeminiCall(leaseId) {
  try {
    await AiUsage.updateOne(budgetFilter, { $pull: { active: { id: leaseId } } }, { maxTimeMS: 1500, timestamps: false })
  } catch {
    // Leases also expire after a bounded interval, even if a function terminates.
    console.warn('AI budget lease release unavailable')
  }
}

async function currentBudget(projection) {
  // A missing document means no calls yet. A failed read means usage is unknown.
  if (currentEngine !== 'mongo') return null
  return AiUsage.findOne(budgetFilter, projection).maxTimeMS(1500).lean()
}

export async function peekGlobalBudget() {
  const day = dayKey(new Date())
  const document = await currentBudget({ day: 1, count: 1 })
  const count = readCounts(document, day).global
  const limit = limitsFor('chat').global
  return { count, limit, allowed: currentEngine === 'mongo' && count < limit }
}

export async function getUsageSnapshot(ip) {
  const day = dayKey(new Date())
  const chat = clientKey('chat', ip, day)
  const interview = clientKey('interview', ip, day)
  const document = await currentBudget({ day: 1, count: 1, [`clients.${chat}`]: 1, [`clients.${interview}`]: 1 })
  return {
    chat: { count: readCounts(document, day, chat).client, limit: limitsFor('chat').feature },
    interview: { count: readCounts(document, day, interview).client, limit: limitsFor('interview').feature },
    global: { count: readCounts(document, day).global, limit: limitsFor('chat').global },
  }
}
