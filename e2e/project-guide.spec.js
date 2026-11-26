import { test, expect } from '@playwright/test'

test('the French guide links to each lab and opens the relevant section from a tool', async ({ page }) => {
  await page.goto('/fr/guides/browser-labs')
  const article = page.locator('main article')
  await expect(article.getByRole('heading', { level: 1 })).toHaveText('Guide des labos dans le navigateur')
  for (const path of ['/fr/algorithm-memorizer', '/fr/projects/lqftBenchmark', '/fr/projects/cameraFx']) {
    await expect(article.locator(`a[href="${path}"]`)).toBeVisible()
  }
  await expect(article.locator('ol > li')).toHaveCount(9)
  await article.getByRole('link', { name: 'Ouvrir Camera FX' }).click()
  await page.getByRole('link', { name: 'Distinguer le suivi des mains des effets de mouvement' }).click()
  await expect(page).toHaveURL(/\/fr\/guides\/browser-labs#camera-fx$/)
  await expect(page.locator('#camera-fx')).toBeFocused()
})

test('the benchmark guide matches a key update and the measured/estimated comparison rows', async ({ page }) => {
  await page.goto('/projects/lqftBenchmark')
  await page.getByLabel('Key', { exact: true }).fill('city')
  await page.getByLabel('Value', { exact: true }).fill('Toronto')
  await page.getByRole('button', { name: 'Insert', exact: true }).click()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByText('Current: search(city) -> "Toronto"', { exact: true })).toBeVisible()
  await page.getByLabel('Value', { exact: true }).fill('Ottawa')
  await page.getByRole('button', { name: 'Insert', exact: true }).click()
  await expect(page.getByText('Store size:')).toHaveText('Store size: 1')
  await page.getByLabel('Compare N', { exact: true }).fill('100')
  await page.getByRole('button', { name: 'Run Comparison' }).click()
  const table = page.getByRole('table')
  await expect(table.getByText('(Browser timing)', { exact: true })).toHaveCount(4)
  await expect(table.getByText('(Model estimate)', { exact: true }).first()).toBeVisible()
})
