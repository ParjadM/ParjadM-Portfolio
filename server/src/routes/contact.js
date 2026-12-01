import express from 'express'
import nodemailer from 'nodemailer'
import { ContactMessage } from '../db/mongo.js'
import { currentEngine } from '../db/index.js'
import { consumeRateLimit } from '../utils/rateLimit.js'
import { getClientIp, hashClientValue } from '../utils/clientIp.js'

const router = express.Router()

function createTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com'
  const port = Number(process.env.SMTP_PORT || 465)
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS

  if (!user || !pass) {
    throw new Error('SMTP_USER and SMTP_PASS must be set')
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user, pass },
  })
}

function validField(value, limit, singleLine = true) {
  const controlCharacters = singleLine ? /[\r\n\u0000]/ : /\u0000/
  return typeof value === 'string' && value.length <= limit && !!value.trim() && !controlCharacters.test(value)
}

const singleAddress = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}$/

router.post('/', async (req, res) => {
  const { name, email, subject, message, company } = req.body || {}

  // Honeypot (bots fill hidden 'company')
  if (company) {
    return res.json({ ok: true })
  }

  if (!validField(name, 120) || !validField(email, 254) || !singleAddress.test(email.trim()) || !validField(subject, 160) || !validField(message, 5_000, false)) {
    return res.status(400).json({ error: 'Invalid contact fields' })
  }

  try {
    const ipKey = hashClientValue(getClientIp(req))
    const configuredLimit = Number(process.env.CONTACT_LIMIT)
    const configuredWindow = Number(process.env.CONTACT_WINDOW_MS)
    const limit = Number.isSafeInteger(configuredLimit) && configuredLimit > 0 && configuredLimit <= 100 ? configuredLimit : 5
    const window = Number.isSafeInteger(configuredWindow) && configuredWindow >= 60_000 && configuredWindow <= 86_400_000 ? configuredWindow : 3_600_000
    const quota = await consumeRateLimit(`contact:${ipKey}`, limit, window)
    if (!quota.allowed) return res.set('Retry-After', String(quota.retryAfterSeconds)).status(429).json({ error: 'Too many requests' })
    const transporter = createTransporter()

    const toEmail = process.env.TO_EMAIL || process.env.SMTP_USER
    const appName = process.env.APP_NAME || 'Portfolio Contact'

    const mailOptions = {
      from: `${appName} <${process.env.SMTP_USER}>`,
      to: toEmail,
      replyTo: { address: email.trim(), name: '' },
      subject: `[Contact] ${subject.trim()}`,
      text: `Name: ${name.trim()}\nEmail: ${email.trim()}\n\nMessage:\n${message}`,
    }

    await transporter.sendMail(mailOptions)

    if (currentEngine === 'mongo') {
      try {
        await ContactMessage.create({ name: name.trim(), email: email.trim(), subject: subject.trim(), message,
          expiresAt: new Date(Date.now() + 180 * 86_400_000) })
      } catch {
        console.warn('Contact message copy unavailable')
      }
    }

    return res.json({ ok: true })
  } catch {
    console.warn('Contact form delivery failed')
    return res.status(500).json({ error: 'Failed to send message' })
  }
})

export default router


