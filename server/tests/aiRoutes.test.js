import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { aiConfig } from '../src/config/ai.js'

async function serve(t) {
  const app = await createApp()
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/ai`
  return {
    get: (path, headers) => fetch(base + path, { headers }),
    post: (path, body) => fetch(base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }),
  }
}

test('built-in project chat works without MongoDB or a provider, including French and JSON fallback', async t => {
  const { post, get } = await serve(t)
  const body = {
    locale: 'fr-CA',
    messages: [{ role: 'user', text: 'Parlez-moi du projet Camera FX. À quoi sert-il et quelles technologies utilise-t-il?' }],
    pageContext: { type: 'project', pathname: '/fr/projects', id: '/projects/cameraFx', description: 'untrusted description' },
  }
  const enabled = aiConfig.streamingEnabled
  t.after(() => { aiConfig.streamingEnabled = enabled })
  aiConfig.streamingEnabled = true
  const stream = await post('/chat/stream', body)
  assert.match(stream.headers.get('content-type'), /text\/event-stream/)
  assert.match(stream.headers.get('cache-control'), /no-store/)
  const events = await stream.text()
  assert.match(events, /event: meta[\s\S]*event: token[\s\S]*event: done/)
  assert.match(events, /caméra.*MediaPipe/)
  assert.doesNotMatch(events, /untrusted/)
  aiConfig.streamingEnabled = false
  const result = await (await post('/chat/stream', body)).json()
  assert.equal(result.source, 'static')
  assert.match(result.reply, /caméra.*MediaPipe/)
  assert.deepEqual(await (await post('/chat', body)).json(), result)
  assert.match((await (await get('/static?path=/fr/projects')).json()).answer, /Projets/)
  assert.equal((await (await get('/static?path=__proto__')).json()).answer, null)
  assert.equal((await (await get('/static?path=/stats&q=unrelated')).json()).answer, null)
})

test('invalid input, service outages and per-visitor usage are handled before any generation', async t => {
  const { post, get } = await serve(t)
  const usage = await get('/usage', { Origin: 'https://other.invalid' })
  assert.equal(usage.status, 403)
  assert.equal(usage.headers.get('access-control-allow-origin'), null)
  assert.equal((await get('/usage')).status, 503)
  for (const path of ['/chat', '/interview']) {
    assert.equal((await post(path, { messages: [{ role: 'user', text: 'First' }, { role: 'model', text: 'Old reply' }] })).status, 400)
  }
  const job = await post('/job-fit', { jobDescription: 'x'.repeat(aiConfig.jobDescriptionMaxChars + 1) })
  assert.equal(job.status, 400)
  assert.equal((await job.json()).maxChars, aiConfig.jobDescriptionMaxChars)
  const article = await post('/blog/explain', { mode: 'junior', postId: '507f1f77bcf86cd799439011' })
  assert.equal(article.status, 503)
  assert.equal((await article.json()).code, 'DATABASE_UNAVAILABLE')
  assert.ok(Number(article.headers.get('retry-after')) > 0)
  const unavailable = await post('/chat', { messages: [{ role: 'user', text: 'Why is this React component slow?' }] })
  assert.equal(unavailable.status, 503)
})
