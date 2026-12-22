import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import nodemailer from 'nodemailer'
import { config } from '../src/config.js'
import { Analytics, AnalyticsDaily, ContactMessage, DeviceStats, HourlyStats, AccessLog, RateLimit, Visitor, VisitorDay, VisitorDayPath, WebVital } from '../src/db/mongo.js'
import { parseArticleFields, parseProjectFields } from '../src/utils/adminContent.js'
import { cacheGet, cacheSet, cacheInvalidate } from '../src/utils/microCache.js'
import { cacheKeyFromQuery, parsePaginationQuery } from '../src/utils/pagination.js'

// Keep a configured Redis client so this suite exercises the production setup.
config.upstashRedisRestUrl = 'https://redis.example.invalid'
config.upstashRedisRestToken = 'test-only'
const { createApp } = await import('../src/app.js')

const lean = value => ({ lean: async () => value })

async function withServer(t) {
  const app = await createApp()
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  return {
    base,
    post: (url, body, origin = base) => fetch(base + url, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }
}

test('first-party write policy preserves public reads and rejects external writes before Mongo', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/mock'
  t.after(() => { delete process.env.MONGODB_URI })
  const connect = t.mock.method(mongoose, 'connect', async () => {})
  const { base, post } = await withServer(t)
  const external = 'https://unrelated.example'
  const health = await fetch(base + '/api/health', { headers: { Origin: external } })
  assert.equal(health.headers.get('access-control-allow-origin'), '*')
  assert.equal(health.headers.get('x-powered-by'), null)
  const forbidden = await post('/api/Metrics/visit', { path: '/' }, external)
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.headers.get('access-control-allow-origin'), null)
  const invalidRoute = await post('/api/metrics/visit', { path: '/unrecognized-page', visitorId: 'fixture-visitor-id-for-tests' })
  assert.equal(invalidRoute.status, 400)
  assert.equal(invalidRoute.headers.get('access-control-allow-origin'), base)
  assert.equal(connect.mock.callCount(), 0)
})

test('impressions require an eligible public page and visitor ID before database access', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/mock'
  t.after(() => { delete process.env.MONGODB_URI })
  const connect = t.mock.method(mongoose, 'connect', async () => {})
  const { post } = await withServer(t)
  for (const path of [undefined, '', '//', '?page=2', 'blog', '/fr/admin', '/os/', '/fr/cli', '/intro', '/resume', '/blog/missing']) {
    const response = await post('/api/metrics/visit', { path, visitorId: 'fixture-visitor-id-for-tests' })
    assert.equal(response.status, 400, String(path))
  }
  for (const visitorId of [undefined, '', 'short', null]) {
    const response = await post('/api/metrics/visit', { path: '/', visitorId })
    assert.equal(response.status, 400, String(visitorId))
  }
  assert.equal(connect.mock.callCount(), 0)
})

test('analytics records consented submissions and enforces limits when configured Redis is unavailable', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/mock'
  t.after(() => { delete process.env.MONGODB_URI })
  t.mock.method(mongoose, 'connect', async () => {})
  const fetchRequest = globalThis.fetch
  let redisRequests = 0
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (String(url).startsWith(config.upstashRedisRestUrl)) {
      redisRequests++
      return Promise.reject(new TypeError('fetch failed'))
    }
    return fetchRequest(url, options)
  })
  const bucket = new Map()
  let overLimit = false
  t.mock.method(RateLimit, 'findOneAndUpdate', ({ key }) => {
    const count = overLimit ? 121 : (bucket.get(key) || 0) + 1
    bucket.set(key, count)
    return lean({ count, windowStart: new Date() })
  })
  for (const model of [Visitor, VisitorDay, VisitorDayPath]) {
    const seen = new Set()
    t.mock.method(model, 'updateOne', async filter => {
      const key = JSON.stringify(filter)
      const upsertedCount = seen.has(key) ? 0 : 1
      seen.add(key)
      return { upsertedCount }
    })
  }
  const totals = { pageviews: 0, uniqueVisitors: 0 }
  const globalUpdates = t.mock.method(Analytics, 'findOneAndUpdate', (_filter, { $inc }) => {
    totals.pageviews += $inc.pageviews
    totals.uniqueVisitors += $inc.uniqueVisitors
    return lean({ ...totals })
  })
  const preSeed = t.mock.method(Analytics, 'updateOne', async () => ({}))
  const dailyWrites = t.mock.method(AnalyticsDaily, 'bulkWrite', async () => ({}))
  const deviceWrites = t.mock.method(DeviceStats, 'bulkWrite', async () => ({}))
  t.mock.method(HourlyStats, 'updateOne', async () => ({}))
  t.mock.method(AccessLog, 'create', async () => ({}))
  const vitalWrites = t.mock.method(WebVital, 'create', async () => ({}))
  const { post } = await withServer(t)

  const body = { path: '/fr/blog/0123456789abcdef01234567', visitorId: 'fixture-visitor-id-for-tests' }
  const first = await post('/api/metrics/visit', body)
  assert.equal(first.status, 200)
  assert.deepEqual(await first.json(), { ok: true, pageviews: 1, uniqueVisitors: 1 })
  for (const path of [body.path, '/blog/0123456789ABCDEF01234567/?source=share#top']) {
    const next = await post('/api/metrics/visit', { ...body, path })
    assert.deepEqual(await next.json(), { ok: true, duplicate: true })
  }
  const anotherArticle = await post('/api/metrics/visit', { ...body, path: '/blog/0123456789abcdef01234568' })
  assert.deepEqual(await anotherArticle.json(), { ok: true, pageviews: 2, uniqueVisitors: 1 })

  const vital = { path: '/fr/os', name: 'LCP', value: 35, rating: 'good' }
  const vitalResponse = await post('/api/metrics/vitals', vital)
  assert.equal(vitalResponse.status, 200)

  overLimit = true
  for (const [endpoint, payload] of [['visit', body], ['vitals', vital]]) {
    const limited = await post(`/api/metrics/${endpoint}`, payload)
    assert.equal(limited.status, 429)
    assert.equal(limited.headers.get('retry-after'), '60')
  }

  assert.equal(redisRequests, 0)
  assert.equal(globalUpdates.mock.callCount(), 2)
  assert.equal(preSeed.mock.callCount(), 0)
  assert.equal(dailyWrites.mock.callCount(), 2)
  assert.equal(deviceWrites.mock.callCount(), 2)
  assert.equal(vitalWrites.mock.callCount(), 1)
  assert.equal(dailyWrites.mock.calls[0].arguments[0][1].updateOne.filter.key, 'path:/blog')
  const secondArticleBucket = dailyWrites.mock.calls[1].arguments[0][1].updateOne
  assert.equal(secondArticleBucket.filter.key, 'path:/blog')
  assert.deepEqual(secondArticleBucket.update.$inc, { pageviews: 1, uniqueVisitors: 0 })
})

test('incomplete analytics results cannot become a verified zero', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/mock'
  t.after(() => { delete process.env.MONGODB_URI })
  t.mock.method(mongoose, 'connect', async () => {})
  t.mock.method(RateLimit, 'findOneAndUpdate', () => lean({ count: 1, windowStart: new Date() }))
  for (const model of [Visitor, VisitorDay, VisitorDayPath, HourlyStats]) {
    t.mock.method(model, 'updateOne', async () => ({}))
  }
  t.mock.method(Analytics, 'findOneAndUpdate', () => lean(null))
  t.mock.method(Analytics, 'findOne', () => lean({ uniqueVisitors: 1 }))
  t.mock.method(AnalyticsDaily, 'bulkWrite', async () => ({}))
  t.mock.method(DeviceStats, 'bulkWrite', async () => ({}))
  t.mock.method(AccessLog, 'create', async () => ({}))
  const { base, post } = await withServer(t)
  const visit = await post('/api/metrics/visit', { path: '/fr', visitorId: 'fixture-visitor-id-for-tests' })
  const read = await fetch(base + '/api/metrics')
  for (const response of [visit, read]) {
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const body = await response.json()
    assert.equal(body.available, false)
    assert.equal(body.pageviews, undefined)
  }
})

test('contact delivery uses plain text and retains only a time-bounded copy', async t => {
  Object.assign(process.env, { MONGODB_URI: 'mongodb://test.invalid/mock', SMTP_USER: 'sender@example.invalid', SMTP_PASS: 'test-only' })
  t.after(() => { for (const name of ['MONGODB_URI', 'SMTP_USER', 'SMTP_PASS']) delete process.env[name] })
  t.mock.method(mongoose, 'connect', async () => {})
  t.mock.method(RateLimit, 'findOneAndUpdate', () => lean({ count: 1, windowStart: new Date() }))
  const sendMail = t.mock.fn(async () => ({}))
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail }))
  const copy = t.mock.method(ContactMessage, 'create', async () => ({}))
  const { post } = await withServer(t)
  const body = { name: 'Example Reader', email: 'reader@example.invalid', subject: 'Question', message: 'Can I display <em> as plain text?' }
  const invalid = await post('/api/contact', { ...body, email: ['reader@example.invalid'] })
  assert.equal(invalid.status, 400)
  const response = await post('/api/contact', body)
  assert.equal(response.status, 200)
  const mail = sendMail.mock.calls[0].arguments[0]
  assert.equal(mail.html, undefined)
  assert.ok(mail.text.includes(body.message))
  const stored = copy.mock.calls[0].arguments[0]
  assert.equal(stored.ip, undefined)
  assert.ok(stored.expiresAt.getTime() - Date.now() > 179 * 86_400_000)
})

test('content edits accept explicit typed fields and list caches bound variants', () => {
  assert.deepEqual(parseProjectFields({ title: 'Example', tags: ['tests'] }), { title: 'Example', tags: ['tests'] })
  assert.equal(parseProjectFields({ title: 'Example', createdAt: '2026-11-30' }), null)
  assert.equal(parseArticleFields({ featured: 'yes' }), null)
  assert.deepEqual(parseArticleFields({ featured: true }), { featured: true })
  assert.equal(parsePaginationQuery({ page: '90000000', limit: '50' }).skip, 49_950)
  assert.notEqual(cacheKeyFromQuery('test', { a: 'x&b=y' }), cacheKeyFromQuery('test', { a: 'x', b: 'y' }))
  cacheInvalidate('bounded:')
  for (let i = 0; i <= 128; i += 1) cacheSet(`bounded:${i}`, i, 60_000)
  assert.equal(cacheGet('bounded:0'), undefined)
  assert.equal(cacheGet('bounded:128'), 128)
  cacheInvalidate('bounded:')
})
