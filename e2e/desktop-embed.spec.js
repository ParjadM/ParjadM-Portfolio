import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const documentCsp = vercel.headers.find(rule => rule.source === '/(.*)').headers
  .find(header => header.key === 'Content-Security-Policy').value.replace('; upgrade-insecure-requests', '')
const embedCsp = vercel.headers.find(rule => rule.source.includes('desktop-embed') && rule.source.includes('html')).headers
  .find(header => header.key === 'Content-Security-Policy').value

test('desktop web view embeds an HTTPS site through an opaque constrained document', async ({ page }) => {
  await page.route('https://desktop-fixture.invalid/', route => route.fulfill({
    contentType: 'text/html', body: '<p>Community app fixture</p>',
  }))
  await page.route('**/desktop-embed', async route => {
    const response = await route.fetch({ url: new URL('/desktop-embed.html', route.request().url()).href })
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': embedCsp } })
  })
  await page.route('**/desktop-fixture', route => route.fulfill({
    contentType: 'text/html',
    headers: { 'content-security-policy': documentCsp },
    body: '<iframe title="Desktop web view" sandbox="allow-scripts allow-forms" src="/desktop-embed#https%3A%2F%2Fdesktop-fixture.invalid%2F"></iframe>',
  }))

  await page.goto('/desktop-fixture')
  const view = page.frameLocator('iframe[title="Desktop web view"]')
  await expect(view.locator('html')).toHaveAttribute('lang', 'en')
  await expect(view.frameLocator('iframe[title="External site"]').getByText('Community app fixture')).toBeVisible()
  await expect(view.locator('iframe')).toHaveAttribute('referrerpolicy', 'no-referrer')
})
