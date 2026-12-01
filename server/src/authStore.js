import mongoose from 'mongoose'
import { currentEngine } from './db/index.js'

const schema = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true, expires: 0 },
  attempts: Number,
}, { versionKey: false })

export const AdminAuthEntry = mongoose.models.AdminAuthEntry || mongoose.model('AdminAuthEntry', schema, 'admin_auth')
const localEntries = new Map()
const LOCAL_ENTRY_LIMIT = 1_024

function localMode() {
  if (currentEngine === 'mongo') return false
  if (!process.env.MONGODB_URI && !process.env.VERCEL && process.env.NODE_ENV !== 'production') return true
  throw new Error('Authentication storage unavailable')
}

function localEntry(id) {
  const entry = localEntries.get(id)
  if (entry && entry.expiresAt > Date.now()) return entry
  localEntries.delete(id)
  return null
}

function addLocalEntry(id, expiresAt, attempts) {
  if (localEntries.size >= LOCAL_ENTRY_LIMIT) {
    const now = Date.now()
    for (const [key, entry] of localEntries) {
      if (entry.expiresAt <= now) localEntries.delete(key)
    }
    if (localEntries.size >= LOCAL_ENTRY_LIMIT) throw new Error('Local authentication storage is full')
  }
  localEntries.set(id, { expiresAt, attempts })
}

export async function consumeAuthAttempt(id, expiresAt) {
  if (localMode()) {
    const entry = localEntry(id)
    if (entry) return ++entry.attempts
    addLocalEntry(id, expiresAt, 1)
    return 1
  }
  const entry = await AdminAuthEntry.findOneAndUpdate(
    { _id: id },
    { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(expiresAt) } },
    { upsert: true, new: true },
  ).lean()
  return entry.attempts
}

export async function addAuthEntry(id, expiresAt) {
  if (localMode()) {
    if (localEntry(id)) return false
    addLocalEntry(id, expiresAt)
    return true
  }
  try {
    await AdminAuthEntry.create({ _id: id, expiresAt: new Date(expiresAt) })
    return true
  } catch (error) {
    if (error.code === 11000) return false
    throw error
  }
}

export async function getAuthEntry(id) {
  if (localMode()) return Boolean(localEntry(id))
  return Boolean(await AdminAuthEntry.exists({ _id: id, expiresAt: { $gt: new Date() } }))
}

export async function deleteAuthEntry(id) {
  if (localMode()) return localEntries.delete(id)
  await AdminAuthEntry.deleteOne({ _id: id })
}
