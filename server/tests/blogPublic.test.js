import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { initDatabase } from '../src/db/index.js'
import { BlogPost } from '../src/db/mongo.js'
import { getPublicPost, getPublicPosts, getPublicRelatedPosts } from '../src/routes/blog.js'

test('public article data excludes private fields and keeps related-post selection', async (t) => {
  process.env.MONGODB_URI = 'mongodb://test.invalid/test'
  t.after(() => { delete process.env.MONGODB_URI })
  t.mock.method(mongoose, 'connect', async () => {})
  await initDatabase()

  const id = '507f1f77bcf86cd799439011'
  const relatedId = '507f1f77bcf86cd799439012'
  const publishAt = new Date('2025-03-04T12:00:00Z')
  const fixture = {
    _id: new mongoose.Types.ObjectId(id), title: 'Public post', content: 'Visible article body',
    category: 'tutorial', tags: ['testing'], status: 'published', publishAt,
    aiExplainVersion: 'private-metadata', privateNotes: 'private fixture content', __v: 1,
  }
  const selectPost = t.mock.method(BlogPost, 'findOne', () => ({ lean: async () => fixture }))
  const relatedDocs = [{ ...fixture, _id: new mongoose.Types.ObjectId(relatedId), title: 'Related article' }]
  const readResults = () => ({ lean: async () => relatedDocs })
  const selectRelated = t.mock.method(BlogPost, 'find', () => ({
    sort: () => ({ ...readResults(), limit: readResults }),
  }))

  const { post } = await getPublicPost(id)
  const [filter, projection] = selectPost.mock.calls[0].arguments
  assert.equal(filter._id, id)
  assert.equal(filter.status, 'published')
  assert.ok(filter.publishAt.$lte instanceof Date)
  assert.equal(projection.content, 1)
  assert.equal(projection.privateNotes, undefined)
  assert.equal(post.id, id)
  assert.equal(post.content, fixture.content)
  assert.equal(post.publishAt, publishAt.toISOString())
  assert.equal(post.privateNotes, undefined)
  assert.equal(post.aiExplainVersion, undefined)
  assert.equal(post._id, undefined)
  assert.equal(post.__v, undefined)

  const { posts } = await getPublicRelatedPosts(id, 3, post)
  assert.equal(selectRelated.mock.calls[0].arguments[0]._id.$ne, id)
  assert.equal(selectRelated.mock.calls[0].arguments[0].status, 'published')
  assert.deepEqual(posts.map(article => article.id), [relatedId])

  const firstList = await getPublicPosts({ featured: 'invalid', category: ['tutorial'], search: ['Text'] })
  const ordinaryList = await getPublicPosts({})
  assert.deepEqual(ordinaryList, firstList)
  assert.equal(selectRelated.mock.callCount(), 2)
  const listFilter = selectRelated.mock.calls[1].arguments[0]
  assert.deepEqual(Object.keys(listFilter), ['status', 'publishAt'])
})
