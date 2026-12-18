import test from 'node:test'
import assert from 'node:assert/strict'
import { generateReport } from '../../scripts/analyze-project.js'

test('complexity report sends only the ranking description and publishes known fields', async () => {
  const prose = { explanation: 'Rank N rows.', explanationFr: 'Classer N lignes.' }
  const report = await generateReport({
    async generateContent({ model, contents, config }) {
      assert.equal(model, 'fixture')
      assert.equal(config.httpOptions.retryOptions.attempts, 1)
      assert.match(JSON.parse(contents).operation, /LQFT/)
      assert.ok(contents.length < 1000)
      return {
        candidates: [{ finishReason: 'STOP' }],
        text: JSON.stringify({ ...prose, timeWithoutConstant: 'exact', other: 'unrelated' }),
      }
    },
  }, 'fixture')
  assert.deepEqual(report, { ...prose, timeWithoutConstant: 'O(N log N)', memoryWithoutConstant: 'O(N)' })
})

test('malformed, incomplete or untranslated responses cannot replace the saved report', async () => {
  for (const [text, reason] of [
    ['{', 'STOP'],
    ['{"explanation":"English only"}', 'STOP'],
    ['{"explanation":"EN","explanationFr":{}}', 'STOP'],
    ['{"explanation":"EN","explanationFr":"FR"}', 'MAX_TOKENS'],
  ]) {
    const generateContent = async () => ({ candidates: [{ finishReason: reason }], text })
    await assert.rejects(generateReport({ generateContent }, 'fixture'))
  }
})
