// Database bootstrap: memory mode is only an explicit local-development fallback.
import { randomUUID } from 'node:crypto'
import { connectMongo, isMongoConnected } from './mongo.js'

export let currentEngine = 'memory'
let connectionPromise
let failures = 0
let retryAt = 0

const runtime = randomUUID()
const environment = ['production', 'preview', 'development'].includes(process.env.VERCEL_ENV)
  ? process.env.VERCEL_ENV : 'local'
const project = /^[a-z0-9.-]{1,80}$/i.test(process.env.VERCEL_PROJECT_PRODUCTION_URL || '')
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL : 'unknown'
const region = /^[a-z]{3}\d{1,2}$/.test(process.env.VERCEL_REGION || '') ? process.env.VERCEL_REGION : undefined
const appName = `parjadm/${environment}/${project}`
const diagnostics = { runtime, environment, project, region }

export function databaseErrorCategory(error) {
  const servers = error?.reason?.servers
  const nodeErrors = servers instanceof Map ? [...servers.values()].map(server => server.error) : []
  const details = [error, error?.cause, ...nodeErrors]
    .map(item => [item?.name, item?.code, item?.message].join(' ')).join(' ')
  if (/too many (?:open )?connections|connection (?:limit|threshold)|maximum number of connections/i.test(details)) return 'connection-limit'
  if (/authentication|bad auth|auth failed/i.test(details)) return 'authentication'
  if (/\b(?:tls|ssl|certificate)|ERR_OSSL/i.test(details)) return 'tls'
  if (/ENOTFOUND|EAI_AGAIN|querySrv|getaddrinfo/i.test(details)) return 'dns'
  if (/MongoWaitQueueTimeoutError/i.test(details)) return 'pool-wait-timeout'
  if (/timed?\s*out|timeout|serverselection/i.test(details)) return 'timeout'
  if (/ECONNREFUSED|ECONNRESET|MongoNetworkError/i.test(details)) return 'network'
  return 'unknown'
}

export function getDatabaseStatus() {
  const dbConfigured = Boolean(process.env.MONGODB_URI)
  if (!dbConfigured) return { dbConfigured, dbEngine: requiresMongo() ? 'unavailable' : 'memory' }
  if (isMongoConnected()) return { dbConfigured, dbEngine: 'mongo' }
  return { dbConfigured, dbEngine: currentEngine === 'memory' ? 'idle' : 'unavailable' }
}

export function databaseRetryAfter() {
  return retryAt ? Math.max(1, Math.ceil((retryAt - Date.now()) / 1_000)) : 10
}

function requiresMongo() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
}

function useMongo() {
  failures = 0
  retryAt = 0
  currentEngine = 'mongo'
  return { engine: currentEngine }
}

export async function initDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    if (requiresMongo()) {
      currentEngine = 'unavailable'
      throw new Error('Production database is not configured')
    }
    currentEngine = 'memory'
    return { engine: currentEngine }
  }
  if (connectionPromise) return connectionPromise
  if (isMongoConnected()) return useMongo()
  if (Date.now() < retryAt) throw new Error('Database temporarily unavailable')

  // One request-driven attempt per runtime. Equal jitter reduces synchronized retries.
  connectionPromise = connectMongo(uri, appName)
    .then(() => {
      if (currentEngine !== 'mongo') console.info('MongoDB available', diagnostics)
      return useMongo()
    })
    .catch(error => {
      currentEngine = 'unavailable'
      failures = Math.min(failures + 1, 5)
      const cap = Math.min(30_000, 2_000 * 2 ** (failures - 1))
      retryAt = Date.now() + cap / 2 * (1 + Math.random())
      console.warn('MongoDB unavailable', { ...diagnostics, reason: databaseErrorCategory(error), retryAfterSeconds: databaseRetryAfter() })
      throw new Error('Database temporarily unavailable')
    })
    .finally(() => { connectionPromise = undefined })
  return connectionPromise
}
