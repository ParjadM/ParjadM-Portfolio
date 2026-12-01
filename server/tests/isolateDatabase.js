// Tests opt into mocked MongoDB with a non-routable URI in their fixtures.
for (const name of ['MONGODB_URI', 'VERCEL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'GEMINI_API_KEY', 'SMTP_USER', 'SMTP_PASS', 'ERROR_ALERT_WEBHOOK']) {
  delete process.env[name]
}
process.env.NODE_ENV = 'test'
