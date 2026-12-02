import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { Analytics, Project, BlogPost } from '../src/db/mongo.js'
import { databaseRetryAfter, initDatabase } from '../src/db/index.js'

async function serve(fn) {
  const app = await createApp()
  const server = app.listen(0)
  try { await fn(`http://127.0.0.1:${server.address().port}`) }
  finally { await new Promise(resolve => server.close(resolve)) }
}

test('database failures are retryable, never cached as empty data', async t => {
  const previous = process.env.MONGODB_URI
  process.env.MONGODB_URI = 'mongodb://test.invalid/not-a-real-database'
  t.after(() => { if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous })
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  t.mock.method(Math, 'random', () => 0)
  let fail = true
  const connect = t.mock.method(mongoose, 'connect', async () => {
    if (fail) throw new Error('TLS failure for mongodb://private-user:private-password@cluster.invalid')
  })
  const warn = t.mock.method(console, 'warn', () => {})
  t.mock.method(Analytics, 'findOne', () => ({ lean: async () => ({ pageviews: 10234, uniqueVisitors: 2034 }) }))
  await serve(async base => {
    const health = await fetch(base + '/api/health')
    const { dbEngine, dbConfigured } = await health.json()
    assert.equal(dbEngine, 'idle')
    assert.equal(dbConfigured, true)
    assert.equal(connect.mock.callCount(), 0)

    for (const route of ['/api/metrics', '/api/blog', '/api/projects', '/api/blog/507f1f77bcf86cd799439011']) {
      const response = await fetch(base + route)
      assert.equal(response.status, 503)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.equal(response.headers.get('retry-after'), '1')
      const body = await response.json()
      assert.ok(body.error)
      assert.equal(body.uniqueVisitors, undefined)
      assert.equal(body.projects, undefined)
      assert.equal(body.posts, undefined)
    }
    assert.equal(connect.mock.callCount(), 1)
    const connectionWarnings = warn.mock.calls.filter(call => call.arguments[0] === 'MongoDB unavailable')
    assert.equal(connectionWarnings.length, 1)
    assert.equal(connectionWarnings[0].arguments[1].reason, 'tls')
    assert.doesNotMatch(JSON.stringify(warn.mock.calls.map(call => call.arguments)), /private-user|private-password|cluster\.invalid/)
    fail = false
    now += 1_000
    const response = await fetch(base + '/api/metrics')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { available: true, pageviews: 10234, uniqueVisitors: 2034 })
    assert.equal(connect.mock.callCount(), 2)
  })
})

test('concurrent startup requests share one connection attempt', async t => {
  const previous = process.env.MONGODB_URI
  process.env.MONGODB_URI = 'mongodb://test.invalid/not-a-real-database'
  t.after(() => { if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous })
  let release
  const connect = t.mock.method(mongoose, 'connect', () => new Promise(resolve => { release = resolve }))
  const requests = [initDatabase(), initDatabase(), initDatabase()]
  assert.equal(connect.mock.callCount(), 1)
  const { appName, ...options } = connect.mock.calls[0].arguments[1]
  assert.match(appName, /^parjadm\//)
  assert.equal(options.maxPoolSize, 5)
  assert.equal(options.minPoolSize, 0)
  assert.equal(options.maxIdleTimeMS, 60_000)
  assert.equal(options.maxConnecting, 2)
  assert.equal(options.waitQueueTimeoutMS, 5_000)
  assert.equal(options.serverSelectionTimeoutMS, 5_000)
  release()
  await Promise.all(requests)
})

test('repeated failed attempts back off and recover without a connection storm', async t => {
  const previous = process.env.MONGODB_URI
  process.env.MONGODB_URI = 'mongodb://test.invalid/not-a-real-database'
  t.after(() => { if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous })
  let now = Date.now()
  let fail = true
  t.mock.method(Date, 'now', () => now)
  t.mock.method(Math, 'random', () => 0.5)
  t.mock.method(console, 'warn', () => {})
  const connect = t.mock.method(mongoose, 'connect', async () => { if (fail) throw new Error('outage') })

  const delays = [1_500, 3_000, 6_000, 12_000, 22_500, 22_500]
  for (const [index, delay] of delays.entries()) {
    const callers = await Promise.allSettled([initDatabase(), initDatabase(), initDatabase()])
    assert.ok(callers.every(result => result.status === 'rejected'))
    assert.equal(databaseRetryAfter(), Math.ceil(delay / 1_000))
    now += delay - 1
    await assert.rejects(initDatabase(), /temporarily unavailable/)
    assert.equal(connect.mock.callCount(), index + 1)
    now += 1
  }

  fail = false
  assert.deepEqual(await initDatabase(), { engine: 'mongo' })
  fail = true
  await assert.rejects(initDatabase(), /temporarily unavailable/)
  assert.equal(databaseRetryAfter(), 2)
  fail = false
  now += 1_500
  await initDatabase()
})

test('query errors are 503, not successful empty projects or blog lists', async t => {
  const previous = process.env.MONGODB_URI
  process.env.MONGODB_URI = 'mongodb://test.invalid/not-a-real-database'
  t.after(() => { if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous })
  t.mock.method(mongoose, 'connect', async () => {})
  t.mock.method(Project, 'updateOne', async () => ({}))
  t.mock.method(Project, 'find', () => { throw new Error('simulated query failure') })
  t.mock.method(BlogPost, 'find', () => { throw new Error('simulated query failure') })
  t.mock.method(Analytics, 'findOne', () => ({ lean: async () => null }))
  await serve(async base => {
    for (const route of ['/api/projects', '/api/blog', '/api/metrics']) {
      const response = await fetch(base + route)
      assert.equal(response.status, 503)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.ok((await response.json()).error)
    }
  })
})

test('production without database configuration fails closed', async t => {
  const uri = process.env.MONGODB_URI, env = process.env.NODE_ENV
  delete process.env.MONGODB_URI
  process.env.NODE_ENV = 'production'
  t.after(() => {
    if (uri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = uri
    if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env
  })
  await serve(async base => {
    const response = await fetch(base + '/api/projects')
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  })
})

test('github stats proxy remains available even when production database is unconfigured', async t => {
  const uri = process.env.MONGODB_URI, env = process.env.NODE_ENV
  delete process.env.MONGODB_URI
  process.env.NODE_ENV = 'production'
  const realFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).startsWith('https://api.github.com/users/')) {
      return Response.json({ login: 'ParjadM', public_repos: 55, followers: 10, following: 5, public_gists: 1 })
    }
    return realFetch(url, init)
  })
  t.after(() => {
    if (uri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = uri
    if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env
  })
  await serve(async base => {
    const response = await fetch(base + '/api/github-stats')
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.public_repos, 55)
  })
})
