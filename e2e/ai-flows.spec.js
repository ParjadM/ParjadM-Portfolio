import { expect, test } from '@playwright/test'

test('French phone assistant keeps the unsent question after a rate limit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const requests = []
  await page.route('**/api/ai/chat', route => {
    requests.push(route.request().postDataJSON())
    if (requests.length === 1) return route.fulfill({ status: 429, contentType: 'text/html', body: 'Busy' })
    return route.fulfill({ json: { reply: 'Voici la réponse.' } })
  })
  await page.goto('/fr/os')
  await page.getByTestId('consent-reject-all').click()
  await page.locator('.os-pins [data-pin="assistant"]').click()
  const app = page.locator('[data-os-window="assistant"]')
  const input = app.getByRole('textbox')
  const question = 'Comment fonctionne cette démo ?'
  await input.fill(question)
  await input.press('Enter')
  await expect(app.getByRole('log')).toContainText(/limite|occupé/i)
  await expect(input).toHaveValue(question)
  await input.press('Enter')
  await expect(app.getByRole('log')).toContainText('Voici la réponse.')
  expect(requests).toHaveLength(2)
  expect(requests[1]).toMatchObject({
    locale: 'fr', pageContext: { pathname: '/os' },
    messages: [{ role: 'user', parts: [{ text: question }] }],
  })
})

test('tablet interview sends only completed exchanges for debrief', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  let transcript
  await page.route('**/api/ai/interview', route => route.fulfill({
    json: { reply: 'Yes.', debriefMinTurns: 2 },
  }))
  await page.route('**/api/ai/interview/debrief', route => {
    transcript = route.request().postDataJSON()
    return route.fulfill({ json: {
      overallSummary: 'Ask for specific examples.', strengths: ['Focused questions'],
      areasToImprove: [], standoutAnswers: [], weakAnswers: [], followUpQuestions: [],
    } })
  })
  await page.goto('/interview')
  await page.getByTestId('consent-reject-all').click()
  await page.getByRole('button', { name: /here to practice/ }).click()
  const input = page.getByRole('textbox', { name: 'Your message' })
  const debrief = page.getByRole('button', { name: 'Get debrief' })
  for (const question of ['Do you use React?', 'And Python?']) {
    await expect(debrief).toBeDisabled()
    await input.fill(question)
    await input.press('Enter')
    await expect(page.getByRole('log')).toHaveAttribute('aria-busy', 'false')
  }
  await debrief.click()
  await expect(page.getByRole('region', { name: 'Interview debrief' })).toContainText('Ask for specific examples.')
  expect(transcript.messages.map(m => m.parts[0].text)).toEqual(['Do you use React?', 'Yes.', 'And Python?', 'Yes.'])
})

test('a malformed job fit response can be retried without losing the description', async ({ page }) => {
  const description = 'Build and test interfaces with JavaScript and React for a software team.'
  let calls = 0
  await page.route('**/api/ai/job-fit', route => route.fulfill({ json: ++calls === 1
    ? { matchScore: 110, matchingSkills: [null] }
    : { matchScore: 80, summary: 'Relevant JavaScript experience.', matchingSkills: ['React'], gaps: [], talkingPoints: [], relevantProjects: [] },
  }))
  await page.goto('/about')
  await page.getByTestId('consent-reject-all').click()
  const input = page.getByLabel('Job description', { exact: true })
  await input.fill(description)
  const check = page.getByRole('button', { name: 'Check Fit' })
  await check.click()
  await expect(page.getByText(/Could not analyze this job/)).toBeVisible()
  await expect(input).toHaveValue(description)
  await check.click()
  await expect(page.getByText('Relevant JavaScript experience.')).toBeVisible()
  expect(calls).toBe(2)
})
