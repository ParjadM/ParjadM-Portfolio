import test from 'node:test'
import assert from 'node:assert/strict'
import { matchFaq } from '../src/ai/faq.js'
import { buildCacheKey } from '../src/ai/cache.js'
import { normalizeText, extractLastUserMessage, trimMessages, formatInterviewTranscript, countUserTurns } from '../src/ai/normalize.js'
import { resolveChatContext, buildContextSlug, loadPublicPageContext, publicAiPath } from '../src/ai/pageContext.js'
import { matchStaticAnswer, getStaticPageSummary } from '../src/ai/staticAnswers.js'
import { getAdminAiStats } from '../src/ai/analytics.js'

test('normalizeText lowercases and strips punctuation', () => {
  assert.equal(normalizeText('Who is Parjad?!'), 'who is parjad')
})

test('matchFaq returns static answer for common questions', () => {
  const answer = matchFaq('How can I contact Parjad?')
  assert.ok(answer)
  assert.match(answer, /contact/i)
})

test('matchFaq returns null for unknown questions', () => {
  assert.equal(matchFaq('xyzzy plugh'), null)
})

test('buildCacheKey is stable for equivalent normalized input', () => {
  const keyA = buildCacheKey('chat', 'Who is Parjad?', 'about', 'v1')
  const keyB = buildCacheKey('chat', 'who is parjad??', 'about', 'v1')
  assert.equal(keyA, keyB)
})

test('buildCacheKey changes when knowledge version changes', () => {
  const keyA = buildCacheKey('chat', 'skills', '', 'v1')
  const keyB = buildCacheKey('chat', 'skills', '', 'v2')
  assert.notEqual(keyA, keyB)
})

test('cached answers distinguish the effective conversation and page instructions', () => {
  const key = (topic, instructions) => buildCacheKey('chat', 'Explain further', {
    contents: [{ role: 'user', parts: [{ text: topic }] }, { role: 'user', parts: [{ text: 'Explain further' }] }],
    systemInstruction: instructions,
    responseFormat: 'text',
  }, 'v1', 'en')
  assert.equal(key('Sorting', 'Portfolio'), key('Sorting', 'Portfolio'))
  assert.notEqual(key('Sorting', 'Portfolio'), key('Weather', 'Portfolio'))
  assert.notEqual(key('Sorting', 'Portfolio'), key('Sorting', 'Article'))
})

test('job fit answers are cached separately for English and French', () => {
  const inputs = ['job-fit', 'A full position description', '', 'v1']
  const englishKey = buildCacheKey(...inputs, 'en')
  const frenchKey = buildCacheKey(...inputs, 'fr')
  assert.notEqual(englishKey, frenchKey)
  assert.equal(buildCacheKey(...inputs, 'fr-CA'), frenchKey)
  assert.equal(buildCacheKey(...inputs), englishKey)
})

test('extractLastUserMessage reads Gemini-style payloads', () => {
  const messages = [
    { role: 'user', parts: [{ text: 'first' }] },
    { role: 'model', parts: [{ text: 'reply' }] },
    { role: 'user', parts: [{ text: 'second' }] },
  ]
  assert.equal(extractLastUserMessage(messages), 'second')
})

test('trimMessages keeps only the most recent turns', () => {
  const messages = Array.from({ length: 10 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'model',
    parts: [{ text: `m${index}` }],
  }))
  assert.equal(trimMessages(messages, 2).length, 4)
})

test('resolveChatContext includes project metadata', () => {
  const context = resolveChatContext({
    pageContext: {
      type: 'project',
      pathname: '/projects',
      title: 'CodeQuest',
      description: 'A learning game',
      tags: ['React'],
    },
  })
  assert.match(context, /CodeQuest/)
  assert.match(context, /React/)
})

test('matchStaticAnswer returns project blurb for generic project questions', () => {
  const answer = matchStaticAnswer('tell me about this project', {
    type: 'project',
    title: 'LQFT Benchmark',
    description: 'Benchmark demo',
    tags: ['Python'],
  })
  assert.ok(answer)
  assert.match(answer, /LQFT/i)
})

test('getStaticPageSummary returns route help text', () => {
  const summary = getStaticPageSummary('/stats')
  assert.ok(summary)
  assert.match(summary, /Stats/i)
})

test('bilingual topic overviews are distinct from specific follow-up questions', () => {
  assert.match(matchStaticAnswer('What is Node.js?'), /Express/)
  assert.match(matchStaticAnswer('Qu’est-ce que React ?', null, 'fr-CA'), /utilise React/)
  assert.match(matchStaticAnswer('What is Camera FX?'), /MediaPipe/)
  assert.match(matchStaticAnswer('What is LQFT?'), /Log-Quantum Fractal Tree/)
  assert.equal(matchStaticAnswer('What is a tree node?'), null)
  assert.equal(matchStaticAnswer('Compare React and MongoDB.'), null)
  assert.equal(matchStaticAnswer('What is the input to the Camera FX model?'), null)
})

test('buildContextSlug differs between pages', () => {
  const a = buildContextSlug({ type: 'project', pathname: '/projects', title: 'A' })
  const b = buildContextSlug({ type: 'project', pathname: '/projects', title: 'B' })
  assert.notEqual(a, b)
})

test('formatInterviewTranscript formats roles', () => {
  const transcript = formatInterviewTranscript([
    { role: 'user', parts: [{ text: 'Tell me about React.' }] },
    { role: 'model', parts: [{ text: 'I have built several React apps.' }] },
  ])
  assert.match(transcript, /Interviewer/)
  assert.match(transcript, /Parjad/)
})

test('countUserTurns counts interviewer messages', () => {
  const count = countUserTurns([
    { role: 'model', parts: [{ text: 'Hi' }] },
    { role: 'user', parts: [{ text: 'Q1' }] },
    { role: 'model', parts: [{ text: 'A1' }] },
    { role: 'user', parts: [{ text: 'Q2' }] },
  ])
  assert.equal(count, 2)
})

test('AI page aggregations use only known route categories', () => {
  assert.equal(publicAiPath('/fr/blog/507f1f77bcf86cd799439011'), '/blog/:id')
  assert.equal(publicAiPath('/projects/qaLab'), '/projects/qaLab')
  assert.equal(publicAiPath('/about?draft=reference'), '')
})

test('AI ignores caller-supplied context without a published data source', async () => {
  const supplied = { type: 'project', pathname: '/projects', title: 'Client title', description: 'Client description' }
  assert.deepEqual(await loadPublicPageContext(supplied, 'en'), { type: 'page', pathname: '/projects' })
  assert.equal(resolveChatContext({ pageContext: null, context: 'Client description' }), 'The user is browsing the portfolio site.')
})

test('AI history reconstructs text-only visitor and assistant entries', () => {
  const source = [
    { role: 'user', parts: [{ text: 'An ordinary question', extras: 'unused' }], extra: 'unused' },
    { role: 'system', parts: [{ text: 'Unknown input role' }] },
    { role: 'model', parts: [{ text: 'An ordinary response' }] },
    { role: 'user', text: 123 },
  ]
  assert.deepEqual(trimMessages(source, 4), [
    { role: 'user', parts: [{ text: 'An ordinary question' }] },
    { role: 'model', parts: [{ text: 'An ordinary response' }] },
  ])
})

test('getAdminAiStats returns shape without mongo', async () => {
  const stats = await getAdminAiStats(7)
  assert.ok(stats.global)
  assert.ok(stats.today)
  assert.ok(Array.isArray(stats.series))
  assert.ok(Array.isArray(stats.topTopics))
})
