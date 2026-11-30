import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { initDatabase } from '../src/db/index.js'

test('a warm disconnected client recovers through the same MongoClient', async t => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/not-a-real-database'
  const connection = mongoose.connection
  t.after(() => {
    delete process.env.MONGODB_URI
    connection._readyState = mongoose.STATES.disconnected
  })
  let now = Date.now()
  let pingFails = false
  const ping = t.mock.fn(async () => {
    if (pingFails) throw new Error('simulated topology outage')
    connection._readyState = mongoose.STATES.connected
  })
  const client = { db: () => ({ command: ping }) }
  t.mock.method(Date, 'now', () => now)
  t.mock.method(Math, 'random', () => 0)
  t.mock.method(console, 'warn', () => {})
  t.mock.method(connection, 'getClient', () => client)
  const connect = t.mock.method(mongoose, 'connect', async () => { connection._readyState = mongoose.STATES.connected })

  await initDatabase()
  await initDatabase()
  assert.equal(connect.mock.callCount(), 1)
  assert.equal(ping.mock.callCount(), 0)

  connection._readyState = mongoose.STATES.disconnected
  pingFails = true
  const pending = await Promise.allSettled([initDatabase(), initDatabase()])
  assert.ok(pending.every(result => result.status === 'rejected'))
  await assert.rejects(initDatabase(), /temporarily unavailable/)
  assert.equal(ping.mock.callCount(), 1)
  assert.equal(connect.mock.callCount(), 1)

  now += 1_000
  pingFails = false
  assert.deepEqual(await initDatabase(), { engine: 'mongo' })
  await initDatabase()
  assert.equal(ping.mock.callCount(), 2)
  assert.deepEqual(ping.mock.calls[1].arguments, [{ ping: 1 }, { timeoutMS: 5_000 }])
  assert.equal(connect.mock.callCount(), 1)

  connection.emit('close')
  connection._readyState = mongoose.STATES.disconnected
  await initDatabase()
  assert.equal(connect.mock.callCount(), 2)
  assert.equal(ping.mock.callCount(), 2)
})
