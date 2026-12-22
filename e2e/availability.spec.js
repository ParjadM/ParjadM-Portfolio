import { test, expect } from '@playwright/test'

test('homepage works with storage blocked and links to the featured demo', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage is blocked', 'SecurityError') },
    })
  })
  await page.route('**/api/projects?*', route => route.fulfill({
    json: { projects: [{ id: 'demo', title: 'External demo', liveUrl: 'https://example.org/demo' }] },
  }))
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'External demo' })).toHaveAttribute('href', 'https://example.org/demo')
  await page.getByRole('button', { name: 'Open AI assistant' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('impression badge recovers from an outage without showing cached zero', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cachedVisitors', '0'))
  let attempts = 0
  await page.route('**/api/metrics?*', route => {
    attempts++
    return route.fulfill(attempts === 1
      ? { status: 503, json: { error: 'Temporary outage' } }
      : { json: { available: true, uniqueVisitors: 2034, pageviews: 10234 } })
  })
  await page.goto('/')
  await expect(page.getByText('0 Impressions', { exact: true })).toHaveCount(0)
  await expect(page.getByText('10,234 Impressions').first()).toBeVisible({ timeout: 20000 })
  expect(attempts).toBeGreaterThanOrEqual(2)
})

test('French mobile menu shows the localized lifetime impression count', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/metrics?*', route => route.fulfill({
    json: { available: true, uniqueVisitors: 2034, pageviews: 10234 },
  }))
  await page.goto('/fr')
  await page.getByTestId('consent-reject-all').click()
  await page.getByRole('button', { name: 'Ouvrir le menu', exact: true }).click()
  const badge = page.getByRole('dialog').getByText(/10\s234 impressions/)
  await expect(badge).toBeVisible()
  await expect(badge).toHaveAttribute('title', 'Nombre total de pages vues sur le site')
})

for (const type of ['projects', 'blog']) {
  test(`${type} recovers after a failed initial load`, async ({ page }) => {
    let attempts = 0
    const item = { id: 'test-recovered', title: `Recovered ${type}`, description: 'Test content', excerpt: 'Test excerpt', content: 'Test content', tags: [], category: 'technology', date: '2026-10-20', readTime: '1 min', featured: false }
    await page.route(`**/api/${type}?*`, route => {
      attempts++
      return route.fulfill(attempts === 1
        ? { status: 503, json: { error: 'Temporary outage' } }
        : { json: { [type === 'blog' ? 'posts' : 'projects']: [item], pagination: { page: 1, totalPages: 1, totalItems: 1 }, featuredPost: null } })
    })
    await page.goto(`/${type}`)
    await expect(page.getByRole('alert')).toContainText(type === 'projects' ? 'Failed to load projects' : 'Failed to load posts')
    await expect(page.getByText(type === 'projects' ? 'No projects yet.' : 'No articles found.')).toHaveCount(0)
    await expect(page.getByText(`Recovered ${type}`, { exact: true }).first()).toBeVisible({ timeout: 20000 })
    expect(attempts).toBeGreaterThanOrEqual(2)
  })
}

test('article outages show an error and recover, rather than claiming deletion', async ({ page }) => {
  let available = false
  await page.route('**/api/blog/test-article', route => route.fulfill(available
    ? { json: { post: { id: 'test-article', title: 'Recovered article', content: 'The article is still here.', tags: [], date: '2026-10-20' } } }
    : { status: 503, json: { error: 'Temporary outage' } }))
  await page.route('**/api/blog/test-article/related?*', route => route.fulfill({ json: { posts: [] } }))
  await page.goto('/blog/test-article')
  await expect(page.getByText(/post not found/i)).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/failed|error|unable|try again/i)
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.parjadm.ca/blog/test-article')
  available = true
  await expect(page.getByRole('heading', { name: 'Recovered article', exact: true })).toBeVisible({ timeout: 20000 })
})
