import { test, expect } from '@playwright/test'

test.describe('documentation without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('each linked guide serves its own HTML to browsers and HTTP clients', async ({ page, request }) => {
    const index = await page.goto('/docs')
    expect(index.status()).toBe(200)
    await expect(page.locator('article [data-topic="getting-started"]')).toBeVisible()
    const links = await page.locator('#topics a').evaluateAll(items => items.map(a => a.getAttribute('href')))
    expect(links).toContain('/docs/cli-doctor')
    for (const href of links) {
      const response = await request.get(href, { maxRedirects: 0 })
      expect(response.status(), href).toBe(200)
      expect(response.headers()['content-type']).toContain('text/html')
      expect(await response.text()).toContain(`data-topic="${href.split('/').pop()}"`)
      const markdown = await request.get(`${href}.md`, { maxRedirects: 0 })
      expect(markdown.status(), href).toBe(200)
      const article = await markdown.text()
      expect(article).toMatch(/^# .+/)
      expect(article).not.toMatch(/<html|<script|Link to section|Copy Markdown|Find a topic/)
    }
    await page.getByRole('link', { name: 'Project diagnostics' }).first().click()
    await expect(page).toHaveTitle('Project diagnostics | Localflare Docs')
    await expect(page.locator('article pre')).toContainText('localflare doctor --json')
    await expect(page.getByRole('link', { name: 'View Markdown' })).toHaveAttribute('href', '/docs/cli-doctor.md')
    expect(await (await request.get('/docs.md')).text()).toContain('# Local development with Localflare')
    expect((await request.get('/docs/not-a-real-guide.md')).status()).toBe(404)
    expect((await request.head('/docs/cli-doctor?source=agent')).status()).toBe(200)
    expect((await request.get('/docs/not-a-real-guide')).status()).toBe(404)
    expect((await page.goto('/docs/not-a-real-guide')).status()).toBe(404)
    expect(await (await request.get('/api/health')).json()).toMatchObject({ status: 'ok' })
  })
})

test('Markdown copy follows client-side navigation and never copies an HTML fallback', async ({ page, request }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text } } })
  })
  await page.goto('/docs/cli-doctor')
  const guide = await (await request.get('/docs/cli-doctor.md')).text()
  expect(guide).toContain('```\nlocalflare doctor --json')
  expect(guide).toContain('| Status')
  expect(guide).toContain('[sample fixtures](/docs/playground)')
  await page.getByRole('button', { name: 'Copy Markdown' }).click()
  await expect.poll(() => page.evaluate(() => window.copied)).toBe(guide)
  await page.getByRole('link', { name: 'sample fixtures' }).click()
  await expect(page.getByRole('link', { name: 'View Markdown' })).toHaveAttribute('href', '/docs/playground.md')
  await page.route('**/docs/playground.md', route => route.fulfill({ contentType: 'text/html', body: '<html>Fallback</html>' }))
  await page.getByRole('button', { name: 'Copy Markdown' }).click()
  await expect(page.getByRole('button', { name: 'Could not load' })).toBeVisible()
  expect(await page.evaluate(() => window.copied)).toBe(guide)
})

test('agent tasks copy exactly the visible prompt, with a readable setup guide', async ({ page, request }) => {
  const guide = await request.get('/llms.txt')
  expect(guide.ok()).toBe(true)
  expect(guide.headers()['content-type']).toContain('text/plain')
  const instructions = await guide.text()
  expect(instructions).toContain('npx localflare attach --no-open')
  expect(instructions).toContain('X-Localflare-Agent')
  expect(instructions).toContain('GET /__localflare/agent')
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text } },
    })
  })
  await page.goto('/')
  const prompts = []
  for (const task of ['My Worker', 'Sample project', 'Remote review']) {
    await page.getByRole('button', { name: task }).click()
    await page.getByRole('button', { name: 'Copy prompt' }).click()
    const copied = await page.evaluate(() => window.copied)
    expect(copied).toBe(await page.locator('.lf-prompt').textContent())
    prompts.push(copied)
  }
  expect(prompts[0]).toContain('llms.txt')
  expect(prompts[0]).toContain('doctor --json if available')
  expect(prompts[1]).toContain('pnpm playground:check')
  expect(prompts[2]).toContain('read-only')
})

test('existing docs URLs, anchors and mobile topic navigation still work', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('localflare-theme', 'dark'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/docs/cli-attach-mode#options')
  await expect(page.locator('.lf-site')).toHaveClass(/dark/)
  await expect(page.getByRole('heading', { name: 'Attach Mode', level: 1 })).toBeVisible()
  await expect(page.locator('#options')).toBeInViewport()
  await page.getByRole('button', { name: 'Attach Mode' }).click()
  await page.getByRole('searchbox').fill('SQL Editor')
  await page.getByRole('link', { name: 'SQL Editor' }).click()
  await expect(page).toHaveURL(/\/docs\/d1-sql-editor$/)
  await expect(page.getByRole('heading', { name: 'SQL Editor', level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Documentation' })).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.goto('/docs/cli-doctor')
  await expect(page.getByRole('heading', { name: 'Project diagnostics', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'sample fixtures' }).click()
  await expect(page).toHaveURL(/\/docs\/playground$/)
  await expect(page.getByRole('heading', { name: 'Test AI responses without inference' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('link', { name: 'Home', exact: true }).click()
  await expect(page).toHaveTitle(/Local development and testing for Cloudflare Workers/)
  expect(errors).toEqual([])
})
