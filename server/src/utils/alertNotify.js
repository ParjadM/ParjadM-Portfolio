import nodemailer from 'nodemailer';
import { checkRateLimit } from './rateLimit.js';

const COOLDOWN_MS = 60 * 60 * 1000; // at most one alert per hour

function createTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : true,
    connectionTimeout: 5000,
    socketTimeout: 8000,
    auth: { user, pass },
  });
}

async function sendSlack(text) {
  const url = process.env.ERROR_ALERT_WEBHOOK;
  if (!url) return false;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok;
}

async function sendEmail(subject, text) {
  const to = process.env.ERROR_ALERT_EMAIL || process.env.TO_EMAIL || process.env.SMTP_USER;
  const transporter = createTransporter();
  if (!to || !transporter) return false;
  await transporter.sendMail({
    from: `Parjad Portfolio <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
  });
  return true;
}

/** Fire a single alert when client errors spike (rate-limited). */
export async function notifyErrorSpike({ count, windowMinutes }) {
  const threshold = Number(process.env.ERROR_ALERT_THRESHOLD || 5);
  if (count < threshold) return;
  if (!await checkRateLimit('clienterr:notification', 1, COOLDOWN_MS)) return;
  const body = [
    `Client error spike on parjadm.ca`,
    `${count} errors in the last ${windowMinutes} minutes (threshold: ${threshold}).`,
  ].join('\n');

  const results = await Promise.allSettled([sendSlack(body), sendEmail('[parjadm.ca] Client error spike', body)]);
  if (results.some(result => result.status === 'rejected')) console.warn('Client error notification delivery failed');
}
