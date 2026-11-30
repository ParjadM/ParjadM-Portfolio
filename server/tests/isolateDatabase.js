// Tests opt into mocked MongoDB with a non-routable URI in their fixtures.
delete process.env.MONGODB_URI
delete process.env.VERCEL
process.env.NODE_ENV = 'test'
