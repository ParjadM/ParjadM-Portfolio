import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { BlogPost } from '../src/db/mongo.js';
import { cacheInvalidate } from '../src/utils/microCache.js';

async function withServer(fn) {
  const app = await createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve, reject) => server.close(err => (err ? reject(err) : resolve())));
  }
}

test('GET /api/health returns ok', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.status, 'ok');
    assert.ok(json.service);
  });
});

test('GET /api/clickup returns count, availability, and Postman docs', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/clickup`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(typeof json.count === 'number');
    assert.ok('available' in json);
    assert.equal(json.limit, 5);
    assert.equal(json.method, 'POST');
    assert.match(json.url, /\/api\/clickup$/);
    assert.match(String(json.postman || ''), /Postman/i);
  });
});

test('GET /api/blog returns posts array', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/blog`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json.posts));
  });
});

test('GET /feed.xml returns RSS', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/feed.xml`);
    assert.equal(res.status, 200);
    const ct = res.headers.get('content-type') || '';
    assert.ok(ct.includes('rss') || ct.includes('xml'));
    const text = await res.text();
    assert.ok(text.includes('<rss'));
    assert.ok(text.includes('<channel>'));
  });
});

test('sitemap and both RSS endpoints publish canonical URLs for released posts', async (t) => {
  const previous = process.env.MONGODB_URI;
  process.env.MONGODB_URI = 'mongodb://test.invalid/sitemap';
  t.after(() => {
    if (previous === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous;
    cacheInvalidate('blog');
  });
  cacheInvalidate('blog');
  t.mock.method(mongoose, 'connect', async () => {});
  const articleId = '507f1f77bcf86cd799439011';
  const post = { _id: articleId, title: 'Symbols & XML', publishAt: new Date('2026-01-01') };
  t.mock.method(BlogPost, 'find', (filter) => {
    assert.equal(filter.status, 'published');
    assert.ok(filter.publishAt.$lte instanceof Date);
    const query = { sort: () => query, limit: () => query, lean: async () => [post] };
    return query;
  });

  await withServer(async (base) => {
    const sitemap = await fetch(base + '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type'), /^application\/xml/);
    assert.match(sitemap.headers.get('vercel-cdn-cache-control'), /\bstale-if-error=60\b/);
    const xml = await sitemap.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url));
    const paths = urls.map(url => url.pathname);
    assert.ok(urls.every(url => url.origin === 'https://www.parjadm.ca' && !url.search));
    assert.equal(new Set(paths).size, paths.length);
    for (const enPath of paths.filter(path => !path.startsWith('/fr') && !path.startsWith('/blog/'))) {
      assert.ok(paths.includes(enPath === '/' ? '/fr' : '/fr' + enPath), enPath);
    }
    assert.ok(paths.includes('/about'));
    assert.ok(paths.includes('/blog/' + articleId));
    for (const path of ['/intro', '/fr/intro', '/tech-news', '/fr/tech-news', '/admin', '/fr/blog/' + articleId]) {
      assert.ok(!paths.includes(path), path);
    }

    const feed = await fetch(base + '/feed.xml');
    const apiFeed = await fetch(base + '/api/blog/rss');
    assert.match(feed.headers.get('vercel-cdn-cache-control'), /\bstale-if-error=60\b/);
    for (const response of [feed, apiFeed]) {
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /^application\/rss\+xml/);
    }
    const rss = await feed.text();
    assert.equal(await apiFeed.text(), rss);
    assert.ok(rss.includes('<title>Symbols &amp; XML</title>'));
    assert.ok(rss.includes(`<guid isPermaLink="true">https://www.parjadm.ca/blog/${articleId}</guid>`));
  });
});
