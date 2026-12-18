import test from 'node:test'
import assert from 'node:assert/strict'
import { buildInterviewTranscript } from '../src/ai/normalize.js'
import { aiConfig } from '../src/config/ai.js'
import aiRouter from '../src/routes/ai.js'

const question = text => ({ role: 'user', parts: [{ text }] })
const answer = text => ({ role: 'model', parts: [{ text }] })

test('debrief retains short replies and counts only adjacent, complete exchanges', () => {
  const messages = [
    answer('Greeting'), question('No answer'), question('Why?'), answer('OK'),
    question('Missing reply'), null, answer('Unrelated'),
    question('Wrong shape'), answer(1), question('Blank reply'), answer(' '),
    { role: 'user', content: 'And\nthen?' }, { role: 'model', text: 'Oui' },
    question('Pending'),
  ]
  assert.deepEqual(buildInterviewTranscript(messages), {
    turns: 2,
    text: 'Interviewer: Why?\nParjad: OK\nInterviewer: And then?\nParjad: Oui',
  })
})

test('debrief budgets the JSON bytes of Unicode and escaped text without losing either speaker', () => {
  const messages = [
    question('Q1'), answer('é🚀'.repeat(1200)),
    question('Q2' + '"'.repeat(5000)), answer('Oui'),
    question('Q3'), answer('応'.repeat(3000)),
  ]
  const { turns, text } = buildInterviewTranscript(messages)
  assert.equal(turns, 3)
  assert.ok(Buffer.byteLength(JSON.stringify(text)) <= 6000)
  assert.equal(text.isWellFormed(), true)
  assert.match(text, /^Interviewer: Q1\nParjad: (?:é🚀)+é?…\nInterviewer: Q2"+…\nParjad: Oui\nInterviewer: Q3\nParjad: 応+…$/u)
})

test('debrief keeps the latest 20 exchanges in chronological order', () => {
  const messages = Array.from({ length: 21 }, (_, i) => [question(`Q${i}`), answer(`A${i}`)]).flat()
  const { turns, text } = buildInterviewTranscript(messages)
  assert.equal(turns, 20)
  assert.match(text, /^Interviewer: Q1\nParjad: A1\n/)
  assert.match(text, /Interviewer: Q20\nParjad: A20$/)
})

test('the debrief endpoint rejects unanswered questions before requesting AI feedback', async () => {
  const messages = Array.from({ length: aiConfig.debriefMinTurns }, () => question('Any updates?'))
  const req = { method: 'POST', url: '/interview/debrief', body: { messages } }
  const res = await new Promise((resolve, reject) => {
    aiRouter(req, {
      set() {},
      status(code) { this.statusCode = code; return this },
      json(body) { resolve({ status: this.statusCode, body }) },
    }, reject)
  })
  assert.equal(res.status, 400)
  assert.equal(res.body.debriefMinTurns, aiConfig.debriefMinTurns)
})
