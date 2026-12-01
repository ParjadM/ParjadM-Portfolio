import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import algorithms from '../src/routes/algorithmMemorizer.js'
import { __resetMemoryStore, getProgress, listAlgorithms, saveAttempt } from '../src/services/algorithmMemorizerStore.js'

async function serve(t) {
  const app = express()
  app.use(express.json())
  app.use('/api/algorithms', algorithms)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}`
  return {
    get: (path, cookie) => fetch(`${base}/api/algorithms${path}`, { headers: cookie ? { Cookie: cookie } : {} }),
    post: (path, body, { cookie, origin = base } = {}) => fetch(`${base}/api/algorithms${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    }),
    del: (path, { cookie, origin = base } = {}) => fetch(`${base}/api/algorithms${path}`, {
      method: 'DELETE',
      headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
    }),
  }
}

test('progress is available to its issued browser session and leaves old records intact', async t => {
  __resetMemoryStore()
  const [algorithm] = await listAlgorithms()
  const visitor = 'local-test-legacy-identifier'
  const legacyHash = createHash('sha256').update(`algo:${visitor}`).digest('hex').slice(0, 32)
  const attempt = { algorithmId: algorithm.id, difficultyMode: 'easy', elapsedMilliseconds: 1_200, passed: true, testResults: [{ id: 't1', passed: true, output: '42' }] }
  await saveAttempt({ ...attempt, visitorId: legacyHash })
  const browser = await serve(t)
  const localProgress = `/progress?algorithmId=${encodeURIComponent(algorithm.id)}`
  const legacy = await browser.get(`${localProgress}&visitorId=${encodeURIComponent(visitor)}`)
  assert.equal(legacy.status, 200)
  assert.equal((await legacy.json()).attemptCount, 0)
  assert.equal((await getProgress(legacyHash, algorithm.id)).attemptCount, 1)

  assert.equal((await browser.post('/session', {}, { origin: 'https://unrelated.example' })).status, 403)
  assert.equal((await browser.post('/attempts', attempt)).status, 401)
  const started = await browser.post('/session', {})
  assert.equal(started.status, 204)
  assert.equal(started.headers.get('Cache-Control'), 'private, no-store')
  const setCookie = started.headers.get('Set-Cookie')
  assert.match(setCookie, /^parjadm-progress=[A-Za-z0-9_-]{43};/)
  assert.match(setCookie, /; HttpOnly/)
  assert.match(setCookie, /; Max-Age=15552000/)
  assert.match(setCookie, /; SameSite=Strict/)
  assert.doesNotMatch(setCookie, /; Domain=/)
  const cookie = setCookie.split(';')[0]
  const repeated = await browser.post('/session', {}, { cookie })
  assert.equal(repeated.status, 204)
  assert.equal(repeated.headers.get('Set-Cookie'), null)

  assert.equal((await browser.post('/attempts', attempt, { origin: 'https://unrelated.example', cookie })).status, 403)
  const saved = await browser.post('/attempts', attempt, { cookie })
  assert.equal(saved.status, 201)
  assert.equal(saved.headers.get('Cache-Control'), 'private, no-store')
  const savedResult = await saved.json()
  assert.equal(savedResult.attempt.passed, true)
  assert.equal(savedResult.attempt.visitorId, undefined)
  assert.equal(savedResult.personalBest.visitorId, undefined)
  assert.equal(savedResult.attemptCount, 1)

  const ownerProgress = await browser.get(localProgress, cookie)
  assert.equal(ownerProgress.headers.get('Cache-Control'), 'private, no-store')
  assert.equal((await ownerProgress.json()).attemptCount, 1)
  assert.equal((await (await browser.get(localProgress)).json()).attemptCount, 0)
  const anotherSession = await browser.post('/session', {})
  const otherCookie = anotherSession.headers.get('Set-Cookie').split(';')[0]
  assert.notEqual(otherCookie, cookie)
  assert.equal((await (await browser.get(localProgress, otherCookie)).json()).attemptCount, 0)

  // Consent withdrawal: DELETE /session validates origin and clears the progress cookie
  assert.equal((await browser.del('/session', { cookie, origin: 'https://unrelated.example' })).status, 403)
  const deleted = await browser.del('/session', { cookie })
  assert.equal(deleted.status, 204)
  assert.equal(deleted.headers.get('Cache-Control'), 'private, no-store')
  const clearedCookie = deleted.headers.get('Set-Cookie')
  assert.match(clearedCookie, /^parjadm-progress=/)
  assert.match(clearedCookie, /Expires=Thu, 01 Jan 1970|Max-Age=0/i)
})
