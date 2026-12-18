import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import mongoose from 'mongoose'
import { initDatabase } from '../src/db/index.js'
import { AiAnalyticsDaily, AiTopicDaily, AiUsage } from '../src/db/mongo.js'
import { getAdminAiStats, recordAiEvent } from '../src/ai/analytics.js'
import { aiConfig } from '../src/config/ai.js'
import adminRouter from '../src/routes/admin.js'

test('knowledge editors never receive an empty document when storage is unavailable', async t => {
  await initDatabase()
  const app = express()
  app.use('/admin', adminRouter)
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  for (const key of ['global', 'interview']) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/admin/ai-knowledge?key=${key}`)
    assert.equal(response.status, 503)
    assert.equal(Object.hasOwn(await response.json(), 'content'), false)
  }
})

test('AI dashboard ranks whole ranges and distinguishes cached blog replies from other free replies', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/stats'
  t.after(() => { delete process.env.MONGODB_URI })
  t.mock.method(mongoose, 'connect', async () => {})
  await initDatabase()
  t.mock.method(AiUsage, 'findOne', () => ({ maxTimeMS: () => ({ lean: async () => null }) }))
  const analyticsWrite = t.mock.method(AiAnalyticsDaily, 'findOneAndUpdate', async () => {})
  await recordAiEvent({ feature: 'chat:page/private', source: 'gemini' })
  await recordAiEvent({ feature: 'chat', source: 'private' })
  assert.equal(analyticsWrite.mock.callCount(), 0)

  t.mock.method(AiAnalyticsDaily, 'find', filter => ({
    lean: async () => {
      const date = filter.date.$in.at(-1)
      assert.equal(filter.feature.$in.includes('chat:page/private'), false)
      assert.equal(filter.source.$in.includes('private'), false)
      return [
        { date: filter.date.$in[0], feature: 'chat', source: 'gemini', count: 40 },
        { date, feature: 'chat', source: 'faq', count: 9 },
        { date, feature: 'chat', source: 'static', count: 5 },
        { date, feature: 'chat', source: 'gemini', count: 4 },
        { date, feature: 'blog-explain', source: 'gemini', count: 1 },
        { date, feature: 'blog-explain', source: 'cache', count: 2 },
        { date, feature: 'blog-explain', source: 'stored', count: 1 },
      ]
    },
  }))
  t.mock.method(AiTopicDaily, 'find', filter => ({
    lean: async () => {
      assert.ok(filter.topicSlug.$in.includes('page:/blog/:id'))
      assert.ok(!filter.topicSlug.$in.includes('page:/private'))
      return [
        { feature: 'chat', topicSlug: 'page:/about', count: 24 },
        ...filter.date.$in.map(date => ({ date, feature: 'chat', topicSlug: 'page:/projects', count: 1 })),
      ]
    },
  }))
  const result = await getAdminAiStats(30)
  assert.equal(result.model, aiConfig.model)
  assert.equal(result.series.length, 30)
  assert.equal(result.series[0].gemini, 40)
  assert.equal(result.series.at(-1).total, 22)
  assert.equal(result.today.free, 17)
  assert.equal(result.today.gemini, 5)
  assert.equal(result.today.cacheHitRate, 75)
  assert.deepEqual(result.topTopics[0], { feature: 'chat', topicSlug: '/projects', count: 30 })
})
