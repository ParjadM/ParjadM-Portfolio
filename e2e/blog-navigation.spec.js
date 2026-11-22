import { test, expect } from '@playwright/test'

test('French mobile readers can follow article anchors and return to the French blog', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const post = {
    id: 'navigation',
    title: 'Navigation test',
    content: '## First *step*\n\n## Using `code`\n\n```md\n## Example only\n```\n\n### First step',
    tags: [],
    featured: true,
    category: 'technology',
  }
  await page.route('**/api/blog?*', route => route.fulfill({ json: { posts: [post] } }))
  await page.route('**/api/blog/navigation', route => route.fulfill({ json: { post } }))
  await page.route('**/api/blog/navigation/related?*', route => route.fulfill({ json: { posts: [] } }))
  await page.route('**/api/blog/missing', route => route.fulfill({ status: 404, json: {} }))
  await page.goto('/fr/blog')
  await page.getByRole('link', { name: post.title }).click()
  await expect(page).toHaveURL(/\/fr\/blog\/navigation$/)

  const contents = page.getByRole('navigation', { name: 'Table des matières' })
  const toggle = contents.getByRole('button', { name: 'Sur cette page' })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(contents.getByRole('link')).toHaveCount(3)
  await contents.getByRole('link', { name: 'Using code' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Using code' })).toBeFocused()
  await expect(page).toHaveURL(/#using-code$/)

  await page.getByRole('link', { name: /Retour au Blog/ }).click()
  await expect(page).toHaveURL(/\/fr\/blog$/)
  await page.goto('/fr/blog/missing')
  await expect(page.getByRole('heading', { name: 'Article introuvable' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Retour au Blog/ })).toHaveAttribute('href', '/fr/blog')
})
