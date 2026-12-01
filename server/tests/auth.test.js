import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import express from 'express'
import mongoose from 'mongoose'
import authRouter, { requireAuth } from '../src/auth.js'
import { AdminAuthEntry } from '../src/authStore.js'
import { initDatabase } from '../src/db/index.js'

const account = Object.freeze({ username: 'local-fixture-user', password: 'local-fixture-password' })

function configureFixture(t) {
  const savedEnvironment = {}
  for (const [name, value] of Object.entries({
    ADMIN_USERNAME: account.username,
    ADMIN_PASSWORD: account.password,
    JWT_SECRET: randomBytes(32).toString('hex'),
    ADMIN_TOTP_SECRET: undefined,
    VERCEL: undefined,
    VERCEL_ENV: undefined,
    MONGODB_URI: undefined,
    NODE_ENV: 'test',
  })) {
    savedEnvironment[name] = process.env[name]
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  t.after(() => {
    for (const [name, value] of Object.entries(savedEnvironment)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })
}

async function serve(t, { secure = false } = {}) {
  const app = express()
  app.use(express.json())
  app.use(async (_req, res, next) => {
    try {
      await initDatabase()
      next()
    } catch {
      res.sendStatus(503)
    }
  })
  app.use('/api/auth', authRouter)
  app.get('/api/admin/contact', requireAuth, (_req, res) => res.json({ messages: [] }))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const host = `127.0.0.1:${server.address().port}`
  const base = `http://${host}`
  const origin = secure ? `https://${host}` : base
  return {
    get: (path, cookie) => fetch(base + path, { headers: cookie ? { Cookie: cookie } : {} }),
    post: (path, body, { cookie, requestOrigin = origin } = {}) => fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: requestOrigin, ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    }),
  }
}

test('missing and insufficient signing configuration fail closed', async t => {
  configureFixture(t)
  const browser = await serve(t)
  for (const key of [undefined, 'short']) {
    if (key === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = key
    const response = await browser.post('/api/auth/login', account)
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('Set-Cookie'), null)
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
  }
  assert.equal((await browser.get('/api/admin/contact')).status, 401)
})

test('admin cookies are short-lived, origin checked on unsafe requests, and revoked at logout', async t => {
  configureFixture(t)
  const browser = await serve(t)
  const rejectedOrigin = await browser.post('/api/auth/login', account, { requestOrigin: 'https://unrelated.example' })
  assert.equal(rejectedOrigin.status, 403)

  const response = await browser.post('/api/auth/login', account)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { user: { username: account.username } })
  const setCookie = response.headers.get('Set-Cookie')
  assert.match(setCookie, /HttpOnly/)
  assert.match(setCookie, /SameSite=Strict/)
  assert.match(setCookie, /Max-Age=1800/)
  assert.doesNotMatch(setCookie, /Domain=/)
  const sessionCookie = setCookie.split(';')[0]
  const me = await browser.get('/api/auth/me', sessionCookie)
  assert.equal(me.status, 200)
  assert.equal(me.headers.get('Cache-Control'), 'private, no-store')
  assert.equal((await browser.post('/api/auth/logout', {}, { cookie: sessionCookie, requestOrigin: 'https://unrelated.example' })).status, 403)

  const logout = await browser.post('/api/auth/logout', {}, { cookie: sessionCookie })
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('Set-Cookie'), /^parjadm-admin=;/)
  assert.equal((await browser.get('/api/auth/me', sessionCookie)).status, 401)
})

test('production login uses shared atomic MongoDB admission counters and Secure cookies', async t => {
  configureFixture(t)
  t.mock.method(Date, 'now', () => 1_800_000)
  process.env.MONGODB_URI = 'mongodb://test.invalid/mock-only'
  process.env.VERCEL = '1'
  process.env.VERCEL_ENV = 'production'
  t.mock.method(mongoose, 'connect', async () => mongoose)
  const counts = new Map()
  const increment = t.mock.method(AdminAuthEntry, 'findOneAndUpdate', (filter, update) => ({
    lean: async () => {
      const count = (counts.get(filter._id) || 0) + update.$inc.attempts
      counts.set(filter._id, count)
      return { attempts: count }
    },
  }))
  t.mock.method(AdminAuthEntry, 'create', async () => ({}))
  const first = await serve(t, { secure: true })
  const second = await serve(t, { secure: true })
  const login = await first.post('/api/auth/login', account)
  assert.equal(login.status, 200)
  const cookie = login.headers.get('Set-Cookie')
  assert.match(cookie, /^__Host-parjadm-admin=/)
  assert.match(cookie, /; Secure/)
  assert.match(cookie, /; Path=\//)
  const invalid = { ...account, password: 'wrong-fixture-value' }
  for (const browser of [first, second, first, second]) {
    assert.equal((await browser.post('/api/auth/login', invalid)).status, 401)
  }
  const limited = await second.post('/api/auth/login', account)
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get('Cache-Control'), 'private, no-store')
  assert.ok(Number(limited.headers.get('Retry-After')) > 0)
  assert.equal(counts.size, 2)
  assert.equal(increment.mock.callCount(), 11)
  const [{ _id }, update, options] = increment.mock.calls[0].arguments
  assert.match(_id, /^admin-client-limit:[A-Za-z0-9_-]+$/)
  assert.deepEqual(update.$inc, { attempts: 1 })
  assert.ok(update.$setOnInsert.expiresAt instanceof Date)
  assert.equal(options.upsert, true)
})

test('authenticator enrollment configuration requires a fresh RFC 6238 code', async t => {
  configureFixture(t)
  t.mock.method(Date, 'now', () => 59_000)
  process.env.ADMIN_TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  const browser = await serve(t)
  const challenge = await browser.post('/api/auth/login', account)
  assert.equal(challenge.status, 403)
  assert.equal((await challenge.json()).code, 'MFA_REQUIRED')
  assert.equal(challenge.headers.get('Set-Cookie'), null)
  assert.equal((await browser.post('/api/auth/login', { ...account, otp: '000000' })).status, 401)

  // RFC 6238 public SHA-1 test vector at time 59, truncated to a six-digit authenticator code.
  const enrolled = { ...account, otp: '287082' }
  assert.equal((await browser.post('/api/auth/login', enrolled)).status, 200)
  assert.equal((await browser.post('/api/auth/login', enrolled)).status, 401)
})
