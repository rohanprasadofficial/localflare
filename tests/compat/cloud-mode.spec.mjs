import { test, expect } from '@playwright/test'

test('hosted Studio explains the missing proxy before asking for a token', async ({ page }) => {
  const calls = []
  await page.route('**/*', async route => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== 'https://studio.localflare.dev') return route.abort()
    if (pathname.startsWith('/cf-api')) {
      calls.push(pathname)
      return route.abort()
    }
    const response = await route.fetch({ url: `http://localhost:5174${pathname}` })
    await route.fulfill({ response })
  })
  await page.goto('https://studio.localflare.dev/')
  await page.getByRole('button', { name: 'Cloud', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Cloud Mode is unavailable')
  await expect(page.locator('input[type=password]')).toHaveCount(0)
  await page.evaluate(() => {
    localStorage.setItem('localflare-datasource-mode', 'remote')
    localStorage.setItem('localflare-cf-credentials', JSON.stringify({ accountId: 'test', apiToken: 'mock-only' }))
  })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Switch to Local' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('localflare-datasource-mode'))).toBe('remote')
  await page.goto('about:blank')
  await page.unrouteAll({ behavior: 'wait' })
  expect(calls).toEqual([])
})

test('the local connector selects the right token endpoint and never describes HTML as invalid credentials', async ({ page }) => {
  const calls = []
  await page.route('http://localhost:8788/**', route => route.abort())
  await page.route('**/cf-api/**', route => {
    calls.push(new URL(route.request().url()).pathname)
    return route.fulfill({ contentType: 'text/html', body: '<html>Studio</html>' })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Cloud', exact: true }).click()
  await page.locator('#account-id').click()
  await page.locator('#account-id').fill('fixture')
  await page.locator('#api-token').click()
  await page.locator('#api-token').fill('mock-only')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByText(/Check the Studio API proxy/)).toBeVisible()
  await page.locator('#token-kind').selectOption('account')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect.poll(() => calls).toEqual(['/cf-api/user/tokens/verify', '/cf-api/accounts/fixture/tokens/verify'])
  expect(await page.evaluate(() => localStorage.getItem('localflare-cf-credentials'))).toBeNull()
})

test('a verified token connects on the first click and changing accounts replaces cached resources', async ({ page }) => {
  const unexpected = []
  await page.route('**/*', route => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin === 'http://localhost:8788') return route.abort()
    if (origin === 'http://localhost:5174') {
      if (!pathname.startsWith('/cf-api')) return route.continue()
      if (pathname === '/cf-api/user/tokens/verify') {
        return route.fulfill({ json: { success: true, result: { status: 'active' } } })
      }
      const account = pathname.match(/^\/cf-api\/accounts\/(first|second)\//)?.[1]
      if (account && route.request().method() === 'GET') {
        const result = pathname.endsWith('/d1/database') ? [{ name: `${account}-db`, uuid: account }]
          : pathname.endsWith('/r2/buckets') ? { buckets: [] } : []
        return route.fulfill({ json: { success: true, result } })
      }
    }
    unexpected.push(pathname)
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Cloud', exact: true }).click()
  await page.locator('#account-id').click()
  await page.locator('#account-id').fill('first')
  await page.locator('#api-token').click()
  await page.locator('#api-token').fill('mock-only')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByRole('link', { name: /D1 Databases.*first-db/ })).toBeVisible()
  await page.getByRole('button', { name: 'Remote settings' }).click()
  await page.locator('#account-id').click()
  await page.locator('#account-id').fill('second')
  await page.getByRole('button', { name: 'Update', exact: true }).click()
  await expect(page.getByRole('link', { name: /D1 Databases.*second-db/ })).toBeVisible()
  await expect(page.getByText('first-db')).toHaveCount(0)
  expect(unexpected).toEqual([])
})
