import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

async function withServer(fn) {
  const app = await createApp()
  const server = app.listen(0)
  try {
    await fn(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('GET /api/leetcode-stats falls back to LeetCode GraphQL when proxy returns 429', async (t) => {
  const realFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const target = String(url)
    if (target.startsWith('https://alfa-leetcode-api.onrender.com/')) {
      return Response.json({ message: 'Too Many Requests' }, { status: 429 })
    }
    if (target === 'https://leetcode.com/graphql') {
      return Response.json({
        data: {
          matchedUser: {
            username: 'evergreat',
            profile: { ranking: 42000, realName: 'Parjad' },
            submitStats: {
              acSubmissionNum: [
                { difficulty: 'Easy', count: 50 },
                { difficulty: 'Medium', count: 60 },
                { difficulty: 'Hard', count: 15 },
              ],
            },
          },
        },
      })
    }
    return realFetch(url, init)
  })

  await withServer(async (base) => {
    const res = await fetch(`${base}/api/leetcode-stats?refresh=1`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.totalSolved, 125)
    assert.equal(body.easySolved, 50)
    assert.equal(body.mediumSolved, 60)
    assert.equal(body.hardSolved, 15)
    assert.equal(body.ranking, 42000)
  })
})
