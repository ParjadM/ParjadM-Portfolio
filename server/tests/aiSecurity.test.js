import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { EventEmitter } from 'node:events'
import { AiAnalyticsDaily, AiCache, AiTopicDaily, AiUsage } from '../src/db/mongo.js'
import { initDatabase } from '../src/db/index.js'
import { reserveGeminiCall, releaseGeminiCall } from '../src/ai/limits.js'
import { askGemini, streamGeminiChat } from '../src/ai/askGemini.js'
import { invalidatePublicReplyCache } from '../src/ai/cache.js'
import { aiConfig } from '../src/config/ai.js'

const req = { socket: { remoteAddress: '198.51.100.10' } }

async function useStubMongo(t) {
  const originalUri = process.env.MONGODB_URI
  const originalKey = process.env.GEMINI_API_KEY
  process.env.MONGODB_URI = 'mongodb://test.invalid/controls'
  process.env.GEMINI_API_KEY = 'local-fixture-never-sent'
  t.after(() => {
    if (originalUri === undefined) delete process.env.MONGODB_URI
    else process.env.MONGODB_URI = originalUri
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = originalKey
  })
  t.mock.method(mongoose, 'connect', async () => {})
  t.mock.method(AiAnalyticsDaily, 'findOneAndUpdate', async () => {})
  t.mock.method(AiTopicDaily, 'findOneAndUpdate', async () => {})
  await initDatabase()
}

function mockBudget(t) {
  let state = null
  const writes = t.mock.method(AiUsage, 'findOneAndUpdate', (filter, pipeline, options) => ({
    lean: async () => {
      const [write] = pipeline
      const [currentWindow, byDay, byClient, inFlight] = write.$set.count.$cond[0].$and
      assert.equal(currentWindow.$lte[0].$ifNull[0], '$day')
      const day = write.$set.day.$cond[1]
      const lease = write.$set.active.$cond[1].$concatArrays[1][0]
      const cutoff = inFlight.$lt[0].$size.$filter.cond.$gt[1]
      const client = Object.keys(options.projection).find(field => field.startsWith('clients.')).slice('clients.'.length)
      assert.match(filter._id, /^[0-9a-f]{24}$/)
      assert.equal(options.returnDocument, 'before')
      assert.equal(Object.keys(filter).length, 1)
      assert.equal(pipeline.length, 1)

      // Simulate the single-document atomic command at the database boundary.
      const previous = state && structuredClone(state)
      if (!state || state.day < day) state = { day, count: 0, clients: {}, active: state?.active || [] }
      state.active = state.active.filter(entry => entry.expiresAt > cutoff)
      if (state.day === day && state.count < byDay.$lt[1] && (state.clients[client] || 0) < byClient.$lt[1] && state.active.length < inFlight.$lt[1]) {
        state.count += 1
        state.clients[client] = (state.clients[client] || 0) + 1
        state.active.push(lease)
      }
      return previous
    },
  }))
  const releases = t.mock.method(AiUsage, 'updateOne', async (_filter, update) => {
    state.active = state.active.filter(entry => entry.id !== update.$pull.active.id)
  })
  return { writes, releases, snapshot: () => structuredClone(state) }
}

test('Gemini reservations enforce shared concurrent, client and daily limits', async t => {
  await useStubMongo(t)
  const limits = [aiConfig.concurrentCalls, aiConfig.dailyCallLimit, aiConfig.chatDailyPerIp]
  t.after(() => { [aiConfig.concurrentCalls, aiConfig.dailyCallLimit, aiConfig.chatDailyPerIp] = limits })
  aiConfig.concurrentCalls = 2
  aiConfig.dailyCallLimit = 3
  aiConfig.chatDailyPerIp = 1
  const budget = mockBudget(t)
  const clients = ['198.51.100.2', '198.51.100.3', '198.51.100.4']
  const results = await Promise.all(clients.map(ip => reserveGeminiCall({ feature: 'chat', ip })))
  assert.deepEqual(results.map(result => result.ok), [true, true, false])
  assert.match(results[2].error, /busy/i)
  await releaseGeminiCall(results[0].leaseId)
  assert.equal((await reserveGeminiCall({ feature: 'chat', ip: clients[0] })).status, 429)
  const last = await reserveGeminiCall({ feature: 'chat', ip: clients[2] })
  assert.equal(last.ok, true)
  await releaseGeminiCall(results[1].leaseId)
  const daily = await reserveGeminiCall({ feature: 'interview', ip: '198.51.100.5' })
  assert.equal(daily.status, 429)
  assert.match(daily.error, /daily capacity/)
  assert.equal(budget.snapshot().count, 3)
  assert.equal(budget.writes.mock.callCount(), 6)
  assert.ok(Object.keys(budget.snapshot().clients).every(key => /^[0-9a-f]{64}$/.test(key)))
})

test('failed paid requests keep their quota and release the concurrency lease', async t => {
  await useStubMongo(t)
  const oldLimit = aiConfig.dailyCallLimit
  aiConfig.dailyCallLimit = 1
  t.after(() => { aiConfig.dailyCallLimit = oldLimit })
  const budget = mockBudget(t)
  const provider = t.mock.fn(async request => {
    assert.equal(request.config.httpOptions.retryOptions.attempts, 1)
    assert.equal(request.config.httpOptions.timeout, 20_000)
    assert.equal(request.config.automaticFunctionCalling.disable, true)
    assert.deepEqual(request.contents.map(content => content.role), ['user'])
    throw new Error('sensitive fixture must remain private')
  })
  const settings = { req, feature: 'interview', userMessage: 'What is a typical work day?', systemPromptBase: 'You are an interview assistant.', skipFaq: true, skipStatic: true, skipKnowledge: true }
  const dependencies = { createProvider: () => ({ generateContent: provider }) }
  const first = await askGemini(settings, dependencies)
  assert.equal(first.status, 502)
  assert.doesNotMatch(first.error, /sensitive fixture/)
  assert.equal(budget.snapshot().count, 1)
  assert.equal(budget.snapshot().active.length, 0)
  assert.equal(budget.releases.mock.callCount(), 1)
  assert.equal((await askGemini(settings, dependencies)).status, 429)
  assert.equal(provider.mock.callCount(), 1)
})

test('Gemini JSON is shape-checked and personalized responses bypass shared cache', async t => {
  await useStubMongo(t)
  mockBudget(t)
  const cache = t.mock.method(AiCache, 'findOne', () => { throw new Error('Personalized response accessed cache') })
  const settings = {
    req, feature: 'job-fit', responseFormat: 'json', locale: 'fr',
    userMessage: 'An example position description for a local test.',
    context: 'Client-only context must not reach a provider.',
    pageContext: { type: 'page', pathname: '/about', description: 'Client-only page description.' },
    systemPromptBase: 'Analyze the test job description.', skipFaq: true, skipStatic: true, skipKnowledge: true,
  }
  const sample = { matchScore: 75, matchingSkills: ['JavaScript'], gaps: [], relevantProjects: ['Portfolio'], talkingPoints: [], summary: 'A compatible position.' }
  const response = t.mock.fn(async request => {
    assert.match(request.config.systemInstruction, /French/)
    assert.deepEqual(JSON.parse(request.contents[0].parts[0].text), { sourceText: settings.userMessage })
    assert.doesNotMatch(JSON.stringify(request), /Client-only/)
    assert.deepEqual(request.config.responseJsonSchema.required, Object.keys(sample))
    return { text: JSON.stringify(sample), candidates: [{ finishReason: 'STOP' }] }
  })
  assert.deepEqual(await askGemini(settings, { createProvider: () => ({ generateContent: response }) }), { ok: true, source: 'gemini', reply: sample })
  const malformed = await askGemini(settings, { createProvider: () => ({ generateContent: async () => ({ text: '{"matchScore":"unknown"}', candidates: [{ finishReason: 'STOP' }] }) }) })
  assert.equal(malformed.status, 502)
  assert.equal(cache.mock.callCount(), 0)
})

test('streaming releases its charged reservation and preserves SSE events', async t => {
  await useStubMongo(t)
  const budget = mockBudget(t)
  const res = new EventEmitter()
  const events = []
  res.write = event => events.push(event)
  res.end = () => { res.writableEnded = true }
  const provider = {
    async *generateContentStream(request) {
      assert.equal(request.config.abortSignal.aborted, false)
      assert.equal(request.config.automaticContinuation, false)
      yield { text: 'Hello' }
      yield { candidates: [{ finishReason: 'STOP' }] }
    },
  }
  await streamGeminiChat({ req, feature: 'chat', userMessage: 'What can this app do?', systemPromptBase: 'Chat assistant.', skipFaq: true, skipStatic: true, skipKnowledge: true }, res, { createProvider: () => provider })
  assert.deepEqual(events.map(event => event.split('\n')[0]), ['event: meta', 'event: token', 'event: done'])
  assert.equal(res.writableEnded, true)
  assert.equal(budget.snapshot().count, 1)
  assert.equal(budget.releases.mock.callCount(), 1)
})

test('a partial provider reply cannot finish the chat or count as a successful answer', async t => {
  await useStubMongo(t)
  const budget = mockBudget(t)
  const res = new EventEmitter()
  const events = []
  res.write = event => events.push(event.split('\n')[0])
  res.end = () => { res.writableEnded = true }
  const provider = {
    async *generateContentStream() { yield { text: 'Partial answer' } },
    async generateContent() { return { text: 'Partial answer', candidates: [{ finishReason: 'MAX_TOKENS' }] } },
  }
  const settings = { req, feature: 'chat', userMessage: 'Explain architecture', systemPromptBase: 'Chat.', skipKnowledge: true }
  await streamGeminiChat(settings, res, { createProvider: () => provider })
  assert.deepEqual(events, ['event: meta', 'event: token', 'event: error'])
  assert.equal((await askGemini(settings, { createProvider: () => provider })).status, 502)
  assert.equal(budget.releases.mock.callCount(), 2)
  assert.equal(AiAnalyticsDaily.findOneAndUpdate.mock.callCount(), 0)
})

test('chat history retains whole exchanges when nearing the provider budget', async t => {
  await useStubMongo(t)
  mockBudget(t)
  const messages = [
    { role: 'user', text: '界'.repeat(5300) },
    { role: 'model', text: 'Answer without room for its question' },
    { role: 'user', text: 'Prior question' },
    { role: 'model', text: 'Prior answer' },
    { role: 'user', text: 'New question' },
  ]
  const generateContent = t.mock.fn(async () => ({ text: 'Reply', candidates: [{ finishReason: 'STOP' }] }))
  const settings = { req, feature: 'chat', messages, systemPromptBase: 'Chat.', skipKnowledge: true }
  const result = await askGemini(settings, { createProvider: () => ({ generateContent }) })
  assert.equal(result.reply, 'Reply')
  const record = JSON.parse(generateContent.mock.calls[0].arguments[0].contents[0].parts[0].text)
  assert.equal(record.question, 'New question')
  assert.deepEqual(record.conversation, [
    { speaker: 'visitor', text: 'Prior question' },
    { speaker: 'assistant', text: 'Prior answer' },
  ])
})

test('public cache invalidation changes only its generation marker', async t => {
  await useStubMongo(t)
  const update = t.mock.method(AiCache, 'updateOne', async () => {})
  await invalidatePublicReplyCache()
  assert.equal(update.mock.callCount(), 1)
  assert.deepEqual(update.mock.calls[0].arguments[0], { key: 'public-reply-cache-epoch-v2' })
  assert.match(update.mock.calls[0].arguments[1].$set.value, /^[\da-f-]{36}$/)
})

test('a long conversation retains the entire latest question and rejects a stale final turn', async t => {
  await useStubMongo(t)
  const budget = mockBudget(t)
  const question = 'x'.repeat(6100) + ' important ending'
  const messages = [
    { role: 'user', text: 'a'.repeat(6000) },
    { role: 'model', text: 'b'.repeat(6000) },
    { role: 'user', text: question },
  ]
  const options = { req, feature: 'chat', messages, systemPromptBase: 'Assistant', skipKnowledge: true }
  const generateContent = t.mock.fn(async () => ({ text: 'Answer', candidates: [{ finishReason: 'STOP' }] }))
  const provider = { createProvider: () => ({ generateContent }) }
  assert.equal((await askGemini(options, provider)).ok, true)
  const { contents, config } = generateContent.mock.calls[0].arguments[0]
  assert.equal(JSON.parse(contents[0].parts[0].text).question, question)
  assert.ok(Buffer.byteLength(contents[0].parts[0].text + config.systemInstruction) <= aiConfig.maxProviderInputBytes)
  for (const last of [{ role: 'model', text: 'Reply' }, { role: 'user', text: ' ' }, null]) {
    assert.equal((await askGemini({ ...options, messages: [...messages, last] }, provider)).status, 400)
  }
  assert.equal((await askGemini({ ...options, req: { ...req, res: { destroyed: true } } }, provider)).status, 503)
  assert.equal(budget.snapshot().count, 1)
  assert.equal(generateContent.mock.callCount(), 1)
})

test('truncated and empty provider replies cannot be reported as successes', async t => {
  await useStubMongo(t)
  const budget = mockBudget(t)
  const options = { req, feature: 'chat', userMessage: 'A specific question', systemPromptBase: 'Assistant', skipKnowledge: true }
  for (const chunk of [{ text: 'partial', candidates: [{ finishReason: 'MAX_TOKENS' }] }, { text: '   ', candidates: [{ finishReason: 'STOP' }] }]) {
    const provider = { createProvider: () => ({
      generateContent: async () => chunk,
      async *generateContentStream() { yield chunk },
    }) }
    assert.equal((await askGemini(options, provider)).status, 502)
    const res = new EventEmitter()
    const events = []
    res.write = event => events.push(event)
    res.end = () => { res.writableEnded = true }
    await streamGeminiChat(options, res, provider)
    assert.match(events.at(-1), /event: error/)
    assert.doesNotMatch(events.join(''), /event: done/)
    assert.equal(res.writableEnded, true)
  }
  assert.equal(budget.releases.mock.callCount(), 4)
})
