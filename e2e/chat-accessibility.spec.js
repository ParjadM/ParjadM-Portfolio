import { expect, test } from '@playwright/test'

test('French project questions send once and return keyboard focus to the project', async ({ page }) => {
  const project = { id: 'camera', title: 'Camera FX', description: 'Demo', liveUrl: '/projects/cameraFx' }
  await page.route('**/api/projects?*', route => route.fulfill({ json: { projects: [project] } }))
  const requests = []
  await page.route('**/api/ai/chat/stream', route => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({ contentType: 'text/event-stream', body: 'event: token\r\ndata: {"text":"Une démo interactive."}\r\n\r\n' })
  })

  await page.goto('/fr/projects')
  const ask = page.getByRole('button', { name: 'Demander à l’IA des détails sur Camera FX' })
  await ask.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Assistant IA' })
  await expect(dialog.getByRole('log')).toContainText('Une démo interactive.')
  expect(requests).toHaveLength(1)
  expect(requests[0]).toMatchObject({ locale: 'fr', pageContext: { id: 'camera', title: 'Camera FX' } })
  await expect(dialog.getByRole('textbox', { name: 'Votre message' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ask).toBeFocused()

  const launcher = page.getByRole('button', { name: 'Ouvrir l\'assistant IA' })
  await launcher.click()
  await expect(dialog.getByRole('log')).toContainText('Une démo interactive.')
  await dialog.getByRole('button', { name: 'Fermer la discussion' }).click()
  await expect(launcher).toBeFocused()
  expect(requests).toHaveLength(1)
})

test('chat reports an unexpected HTML response and accepts a retry', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/ai/chat/stream', route => ++attempts === 1
    ? route.fulfill({ contentType: 'text/html', body: '<html></html>' })
    : route.fulfill({ json: { reply: 'The reply after retry.' } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Open AI assistant', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Assistant' })
  const message = dialog.getByRole('textbox', { name: 'Your message' })
  await message.fill('First question')
  await message.press('Enter')
  await expect(dialog.getByRole('log')).toContainText("The assistant couldn't finish its reply.")
  await message.fill('Please try again')
  await dialog.getByRole('button', { name: 'Send message' }).click()
  await expect(dialog.getByRole('log')).toContainText('The reply after retry.')
})

test('a follow-up waits for the current streamed reply to finish', async ({ page }) => {
  await page.addInitScript(() => {
    const fetchResource = window.fetch.bind(window)
    window.fetch = (url, options) => {
      if (url !== '/api/ai/chat/stream') return fetchResource(url, options)
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('event: token\ndata: {"text":"Part one."}\n\n'))
          window.finishTestReply = () => {
            controller.enqueue(encoder.encode('event: token\ndata: {"text":" Part two."}\n\n'))
            controller.close()
          }
        },
      })
      return Promise.resolve(new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } }))
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open AI assistant' }).click()
  const dialog = page.getByRole('dialog')
  const message = dialog.getByRole('textbox')
  await message.fill('Question one')
  await message.press('Enter')
  await expect(dialog.getByRole('log')).toContainText('Part one.')
  await message.fill('Question two')
  await expect(dialog.getByRole('button', { name: 'Send message' })).toBeDisabled()
  await page.evaluate(() => window.finishTestReply())
  await expect(dialog.getByRole('log')).toContainText('Part one. Part two.')
  await expect(dialog.getByRole('button', { name: 'Send message' })).toBeEnabled()
})
