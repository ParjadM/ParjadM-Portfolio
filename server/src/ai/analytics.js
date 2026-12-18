import { AiAnalyticsDaily, AiTopicDaily } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { aiConfig } from '../config/ai.js'
import { peekGlobalBudget } from './limits.js'
import { PUBLIC_AI_PATHS, publicAiPath } from './pageContext.js'

const FEATURES = ['chat', 'interview', 'debrief', 'job-fit', 'blog-explain']
const SOURCES = ['gemini', 'faq', 'static', 'cache', 'stored']
const PAGE_TOPICS = PUBLIC_AI_PATHS.map(path => `page:${path}`)

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function dateRange(days) {
  const dates = []
  const today = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setUTCDate(d.getUTCDate() - i)
    dates.push(d.toISOString().slice(0, 10))
  }
  return dates
}

export function recordAiEvent({ feature, source, pathname }) {
  if (!FEATURES.includes(feature) || !SOURCES.includes(source)) return Promise.resolve()

  const date = todayKey()
  const pageSlug = publicAiPath(pathname)

  const tasks = []

  if (currentEngine === 'mongo') {
    tasks.push(
      AiAnalyticsDaily.findOneAndUpdate(
        { date, feature, source },
        { $inc: { count: 1 } },
        { upsert: true }
      )
    )

    if (pageSlug && source === 'gemini') {
      tasks.push(
        AiTopicDaily.findOneAndUpdate(
          { date, feature, topicSlug: `page:${pageSlug}` },
          { $inc: { count: 1 } },
          { upsert: true }
        )
      )
    }
  }

  return Promise.all(tasks).catch(() => {
    console.warn('AI aggregate analytics write unavailable')
  })
}

export async function getAdminAiStats(rangeDays = 7) {
  const days = Math.min(30, Math.max(1, Math.trunc(Number(rangeDays) || 7)))
  const dates = dateRange(days)
  // Read only current, public route categories. Legacy topics may contain prompt excerpts.
  const filter = { date: { $in: dates }, feature: { $in: FEATURES } }
  const [globalBudget, docs, topicDocs] = await Promise.all([
    peekGlobalBudget(),
    currentEngine === 'mongo' ? AiAnalyticsDaily.find({ ...filter, source: { $in: SOURCES } }).lean() : [],
    currentEngine === 'mongo' ? AiTopicDaily.find({ ...filter, topicSlug: { $in: PAGE_TOPICS } }).lean() : [],
  ])

  const daily = new Map(dates.map(date => [date, { date, gemini: 0, free: 0, total: 0 }]))
  const today = daily.get(dates.at(-1))
  const byFeature = {}

  for (const doc of docs) {
    const day = daily.get(doc.date)
    const count = doc.count || 0
    const group = doc.source === 'gemini' ? 'gemini' : 'free'
    day[group] += count
    day.total += count
    if (day === today) {
      const feature = byFeature[doc.feature] ??= { gemini: 0, free: 0, sources: {} }
      feature[group] += count
      feature.sources[doc.source] = count
    }
  }

  // Only public blog summaries can be reused. FAQ and static replies never check the cache.
  const blog = byFeature['blog-explain']
  const hits = (blog?.sources.cache || 0) + (blog?.sources.stored || 0)
  const eligible = hits + (blog?.gemini || 0)
  const cacheHitRate = eligible ? Math.round((hits / eligible) * 100) : 0

  // Rank totals for the full range, not individual days.
  const topicMap = new Map()
  for (const doc of topicDocs) {
    const key = `${doc.feature}|${doc.topicSlug}`
    topicMap.set(key, (topicMap.get(key) || 0) + (doc.count || 0))
  }

  const topTopics = [...topicMap.entries()]
    .map(([key, count]) => {
      const [feature, topicSlug] = key.split('|')
      return { feature, topicSlug: topicSlug.slice('page:'.length), count }
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)

  return {
    global: globalBudget,
    today: {
      total: today.total,
      gemini: today.gemini,
      free: today.free,
      cacheHitRate,
      byFeature,
    },
    series: [...daily.values()],
    topTopics,
    model: aiConfig.model,
  }
}
