import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { initDatabase } from '../src/db/index.js'
import { AiAnalyticsDaily, AiCache, BlogPost } from '../src/db/mongo.js'
import { explainBlogPost } from '../src/ai/blogExplain.js'

const postId = '507f1f77bcf86cd799439011'

async function stubDatabase(t, epoch = () => 'initial') {
  const previous = process.env.MONGODB_URI
  process.env.MONGODB_URI = 'mongodb://test.invalid/test'
  t.after(() => { if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous })
  t.mock.method(mongoose, 'connect', async () => {})
  await initDatabase()
  t.mock.method(AiCache, 'findOne', () => ({ maxTimeMS: () => ({ lean: async () => ({ value: epoch() }) }) }))
  t.mock.method(AiAnalyticsDaily, 'findOneAndUpdate', async () => {})
}

test('generated summaries survive persistence outages in both modes', async t => {
  await stubDatabase(t)
  t.mock.method(BlogPost, 'findOne', () => ({ lean: async () => ({ title: 'An article', content: 'The published article content.' }) }))
  const save = t.mock.method(BlogPost, 'updateOne', async () => { throw new Error('Database unavailable') })
  for (const mode of ['tldr', 'junior']) {
    const result = await explainBlogPost({ postId, mode }, { generate: async () => ({ ok: true, source: 'test', reply: 'Generated explanation.' }) })
    assert.equal(result.ok, true)
    assert.equal(result.reply, 'Generated explanation.')
    assert.equal(result.mode, mode)
  }
  assert.equal(save.mock.calls[0].arguments[0].content, 'The published article content.')
  const empty = await explainBlogPost({ postId, mode: 'tldr' }, { generate: async () => ({ ok: true, reply: '' }) })
  assert.equal(empty.status, 502)
  assert.equal(save.mock.callCount(), 2)
})

test('summaries respect language, style, article edits, expiration and admin invalidation', async t => {
  let epoch = 'initial'
  await stubDatabase(t, () => epoch)
  const doc = { title: 'A post', category: 'tutorial', content: 'Published article', aiSummaries: {} }
  t.mock.method(BlogPost, 'findOne', () => ({ lean: async () => doc }))
  const save = t.mock.method(BlogPost, 'updateOne', async (filter, update) => {
    for (const [path, value] of Object.entries(update.$set)) doc.aiSummaries[path.split('.')[1]] = value
  })
  const generate = t.mock.fn(async options => ({ ok: true, source: 'gemini', reply: options.locale + ' ' + options.userMessage }))
  const explain = (mode, locale = 'en') => explainBlogPost({ postId, mode, locale }, { generate })
  assert.equal((await explain('junior')).source, 'gemini')
  assert.equal((await explain('tldr')).source, 'gemini')
  assert.equal((await explain('junior')).source, 'stored')
  assert.match((await explain('tldr', 'fr-CA')).reply, /^fr /)
  assert.equal((await explain('tldr', 'fr')).source, 'stored')
  assert.match((await explain('tldr')).reply, /^en /)
  assert.equal(save.mock.calls[0].arguments[0].status, 'published')
  assert.equal(save.mock.calls[0].arguments[2].timestamps, false)
  assert.equal(generate.mock.calls[0].arguments[0].pageContext.pathname, '/blog/' + postId)
  assert.equal(generate.mock.callCount(), 3)
  doc.content = 'Edited content'
  assert.match((await explain('tldr')).reply, /Edited content/)
  assert.match((await explain('junior')).reply, /Edited content/)
  doc.title = 'Changed title'
  assert.match((await explain('junior')).reply, /Changed title/)
  doc.aiSummaries.junior_en.expiresAt = new Date(0)
  assert.equal((await explain('junior')).source, 'gemini')
  epoch = 'reset'
  assert.equal((await explain('junior')).source, 'gemini')
  assert.notEqual(generate.mock.calls.at(-1).arguments[0].publicCacheVersion, generate.mock.calls.at(-2).arguments[0].publicCacheVersion)
})

test('only a pre-generation database failure signals a safe retry', async t => {
  await stubDatabase(t)
  const lookup = t.mock.method(BlogPost, 'findOne', () => ({ lean: async () => { throw new Error('unavailable') } }))
  const generate = t.mock.fn(async () => ({ ok: false, status: 503, error: 'Generation unavailable' }))
  const options = { postId, mode: 'tldr' }
  assert.equal((await explainBlogPost(options, { generate })).code, 'DATABASE_UNAVAILABLE')
  assert.equal(generate.mock.callCount(), 0)
  lookup.mock.mockImplementation(() => ({ lean: async () => ({ title: 'A post', content: 'Content' }) }))
  assert.equal((await explainBlogPost(options, { generate })).code, undefined)
  assert.equal(generate.mock.callCount(), 1)
})

test('a long multilingual article keeps its conclusion inside the provider input budget', async t => {
  await stubDatabase(t)
  const content = 'Opening ' + '文😃'.repeat(6000) + ' conclusion'
  t.mock.method(BlogPost, 'findOne', () => ({ lean: async () => ({ title: 'A post', content }) }))
  const generate = t.mock.fn(async () => ({ ok: true, source: 'cache', reply: 'Summary' }))
  await explainBlogPost({ postId, mode: 'tldr' }, { generate })
  const { userMessage } = generate.mock.calls[0].arguments[0]
  assert.ok(Buffer.byteLength(JSON.stringify(userMessage)) < 13_000)
  assert.ok(userMessage.isWellFormed())
  assert.match(userMessage, /Opening .*conclusion$/)
})
