import { test, expect } from '@playwright/test'

/**
 * Critical-path E2E suite (QA risk-based selection).
 * Prefer fewer high-value journeys over click-soup coverage.
 * Flaky assertions are defects — keep selectors role-based and deterministic.
 */

test.describe('Intro cinematic', () => {
  test('home stays on home and does not force intro', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/(\?|$)/)
    await expect(page.locator('#main-content')).toBeVisible()
    await expect(page).not.toHaveURL(/\/intro\/?$/)
  })

  test('intro remains reachable from its route and skip returns home', async ({ page }) => {
    await page.goto('/intro')
    await expect(page.getByRole('button', { name: /skip/i }).first()).toBeVisible()
    await page.getByRole('button', { name: /skip/i }).first().click()
    await expect(page).toHaveURL(/\/(\?|$)/)
    await expect(page.locator('#main-content')).toBeVisible()
  })
})

test.describe('Critical journeys', () => {
  test('home renders brand and primary navigation', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('header').first()).toBeVisible()
    await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible()
    await expect(page.locator('#main-content')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Parjad Minooei — Home' })).toBeVisible()
  })

  test('header navigation reaches projects without a blank route', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /projects|projets/i }).first().click()
    await expect(page).toHaveURL(/\/projects\/?$/)
    await expect(page.locator('#main-content')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(/page not found|page introuvable/i)
  })

  test('the home scroll link reaches localized featured projects with no CMS images', async ({ page }) => {
    await page.route('**/api/projects?*', route => route.fulfill({ json: { projects: [] } }))
    await page.goto('/fr')
    await page.getByTestId('consent-reject-all').click()
    await page.getByRole('link', { name: 'Défiler' }).click()
    await expect(page.getByRole('heading', { name: 'Projets en vedette' })).toBeInViewport()
    const demo = page.getByRole('main').getByRole('link', { name: 'Camera FX' })
    await expect(demo).toHaveAttribute('href', '/fr/projects/cameraFx')
    await demo.click()
    await expect(page).toHaveURL(/\/fr\/projects\/cameraFx$/)
  })

  test('projects index is reachable and lists content region', async ({ page }) => {
    await page.goto('/projects')
    await expect(page.locator('header').first()).toBeVisible()
    await expect(page.locator('#main-content')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(/page not found|page introuvable/i)
  })

  test('Camera FX project page loads without crashing', async ({ page }) => {
    await page.goto('/projects/cameraFx')
    await expect(page.getByRole('heading', { name: /camera fx/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /start camera/i }).first()).toBeVisible()
  })

  test('QA Lab showcase page loads with pyramid evidence', async ({ page }) => {
    await page.goto('/projects/qaLab')
    await expect(page.getByRole('heading', { name: /quality engineering/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /test pyramid/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /risk/i }).first()).toBeVisible()
    await expect(page.locator('pre')).toContainText('npm run test:e2e')
    await expect(page.locator('pre')).toContainText('npm run test:server')
  })

  test('Explore surfaces QA Lab as a discoverable project', async ({ page }) => {
    await page.goto('/explore')
    const qaLink = page.getByRole('link', { name: /qa engineering lab|labo qa/i }).first()
    await expect(qaLink).toBeVisible()
    await qaLink.click()
    await expect(page).toHaveURL(/\/projects\/qaLab/)
    await expect(page.getByRole('heading', { name: /quality engineering|ingénierie qualité/i })).toBeVisible()
  })

  test('French locale keeps primary chrome and contact form', async ({ page }) => {
    await page.goto('/fr/contact')
    await expect(page.locator('header').first()).toBeVisible()
    await expect(page.locator('form').first()).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', /fr/i)
  })

  test('404 page is intentional and offers recovery', async ({ page }) => {
    await page.goto('/this-route-should-not-exist-qa')
    await expect(page.getByRole('heading', { name: /page not found|page introuvable/i })).toBeVisible()
    await expect(page.locator('main').getByRole('link', { name: /home|accueil/i })).toHaveAttribute('href', '/')
  })
})

test.describe('Accessibility smoke', () => {
  test('theme choices stay reachable by keyboard in a short viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 350 })
    await page.goto('/')
    const trigger = page.getByRole('button', { name: 'Theme palette' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const options = page.getByRole('menuitemradio')
    await expect(options.first()).toBeFocused()
    await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(2)
    await page.keyboard.press('End')
    await expect(options.last()).toBeFocused()
    await expect(options.last()).toBeInViewport({ ratio: 0.9 })
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  })

  test('switching language updates the page and its navigation destinations', async ({ page }) => {
    await page.goto('/?source=portfolio#main-content')
    const french = page.getByRole('link', { name: 'Français' })
    await expect(french).toHaveAttribute('href', '/fr?source=portfolio#main-content')
    await french.click()
    await expect(page).toHaveURL(/\/fr\?source=portfolio#main-content$/)
    await expect(page.getByRole('link', { name: 'Parjad Minooei — Accueil' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Principale', exact: true })
      .getByRole('link', { name: 'Projets', exact: true })).toHaveAttribute('href', '/fr/projects')
  })

  test('Tab and Shift+Tab leave the More menu in header order', async ({ page }) => {
    await page.goto('/')
    const trigger = page.getByRole('button', { name: 'More pages' })
    const firstItem = page.getByRole('menuitem').first()
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(firstItem).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'English' })).toBeFocused()
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(firstItem).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('navigation', { name: 'Primary', exact: true })
      .getByRole('link', { name: 'Contact', exact: true })).toBeFocused()
  })

  test('skip link is present and can receive focus', async ({ page }) => {
    await page.goto('/')
    const skip = page.locator('a[href="#main-content"]').first()
    await expect(skip).toBeAttached()
    await skip.focus()
    await expect(skip).toBeFocused()
    await expect(page.locator('#main-content')).toBeVisible()
  })
})
