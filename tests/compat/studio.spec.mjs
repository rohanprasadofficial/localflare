import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import concurrently from 'concurrently'
import { parseWranglerConfig } from '../../packages/core/dist/index.js'

const require = createRequire(import.meta.url)
const demo = fileURLToPath(new URL('../../demo-app/', import.meta.url))
const wrangler = createRequire(join(demo, 'package.json')).resolve('wrangler/bin/wrangler.js')
const workspace = fileURLToPath(new URL('../../packages/cli/dist/index.js', import.meta.url))

test('the built CLI reports its own package version from a Worker directory', () => {
  const { name, version } = require('../../packages/cli/package.json')
  const output = execFileSync(process.execPath, [workspace, '--version'], { cwd: demo, encoding: 'utf8' })
  expect(output.trim().split(/\s+/)[0]).toBe(`${name}/${version}`)
})

const clients = [
  { version: '0.2.0', cli: require.resolve('localflare-020/dist/index.js'), format: 'toml' },
  { version: '0.3.1', cli: require.resolve('localflare-031/dist/index.js'), format: 'jsonc' },
  { version: '0.4.2', cli: require.resolve('localflare-042/dist/index.js'), format: 'toml', customState: true, network: true },
  { version: '0.5.0', cli: require.resolve('localflare-050/dist/index.js'), format: 'jsonc', customState: true, network: true },
  { version: '0.5.1', cli: require.resolve('localflare-051/dist/index.js'), format: 'jsonc', customState: true, network: true },
  { version: 'workspace', cli: workspace, format: 'json', customState: true, network: true },
]

async function freePort() {
  const server = createServer()
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}

async function withWorker(project, cli, attach, use) {
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  const options = `--port ${port} --no-open${project.state ? ` --persist-to "${project.state}"` : ''}`
  const args = attach ? `attach ${options}` : `${options} --no-tui -- --local --ip 127.0.0.1`
  const { commands: [worker], result } = concurrently([{
    command: `node "${cli}" ${args}`,
    cwd: project.cwd,
    env: project.env,
  }], { hide: [0] })
  const stopped = result.catch(() => {})
  let output = ''
  worker.stdout.subscribe(chunk => { output += chunk })
  worker.stderr.subscribe(chunk => { output += chunk })
  try {
    await expect.poll(async () => {
      if (worker.exited) throw Error(output)
      return fetch(`${base}/__localflare/health`).then(r => r.json()).then(r => r.status).catch(() => '')
    }, { timeout: 20_000 }).toBe('ok')
    const manifest = await fetch(`${base}/__localflare/bindings`).then(r => r.json())
    expect(manifest.name).toBe(project.name)
    await use({ base, port })
  } finally {
    if (!worker.exited) worker.kill('SIGTERM')
    await stopped
  }
}

async function fixture(root, format, customState, workspaceBuild = false) {
  const cwd = join(root, workspaceBuild ? 'Example App' : 'app')
  const name = `compat-${root.slice(-6).toLowerCase()}`
  const env = {
    HOME: root, XDG_CONFIG_HOME: root, WRANGLER_SEND_METRICS: 'false',
    CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_API_KEY: '', npm_config_offline: 'true',
  }
  await mkdir(cwd)
  await cp(join(demo, 'src/worker'), join(cwd, 'src/worker'), { recursive: true })
  await cp(join(demo, 'migrations'), join(cwd, 'migrations'), { recursive: true })
  await symlink(join(demo, 'node_modules'), join(cwd, 'node_modules'), 'junction')
  const config = join(demo, 'wrangler.toml')
  const configData = { ...parseWranglerConfig(config), name }
  if (workspaceBuild) {
    configData.account_id = 'a'.repeat(32)
  }
  const text = format === 'toml'
    ? (await readFile(config, 'utf8')).replace('name = "demo-app"', `name = "${name}"`)
    : `${format === 'jsonc' ? '// Worker configuration\n' : ''}${JSON.stringify(configData)}`
  const files = {
    [`wrangler.${format}`]: text,
    '.gitignore': '.wrangler/\n.localflare/\n',
    '.dev.vars': 'TEST_VALUE=local-only\n',
    'src/worker/index.ts': await readFile(join(demo, 'src/worker/index.ts'), 'utf8'),
  }
  for (const [file, contents] of Object.entries(files)) await writeFile(join(cwd, file), contents)
  const state = customState ? (workspaceBuild ? '../shared state' : '../shared-state') : null
  const args = [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local']
  if (state) args.push('--persist-to', state)
  execFileSync(process.execPath, args, {
    cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000,
  })
  return { cwd, env, name, files, state }
}

for (const { version, cli, format, customState, network } of clients) {
  test(`${version}: launch, inspect and reattach without replacing project data`, async ({ page, request }) => {
    const root = await mkdtemp(join(tmpdir(), 'localflare-compat-'))
    const unexpected = []
    let apiOrigin
    // Never let a lost ?port silently connect to a developer's other running project.
    await page.route('**/*', route => {
      const { origin, pathname } = new URL(route.request().url())
      if (origin === apiOrigin) return route.continue()
      if (origin === 'http://localhost:5174' && !/^\/(api|cf-api)\//.test(pathname)) return route.continue()
      unexpected.push(origin + pathname)
      return route.abort()
    })
    page.on('pageerror', error => unexpected.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400) unexpected.push(`${response.status()} ${response.url()}`)
    })
    const main = page.getByRole('main')
    const button = name => main.getByRole('button', { name, exact: true })
    const visit = name => page.getByRole('navigation', { name: 'Studio' }).getByRole('link', { name, exact: true }).click()
    async function openStudio(port) {
      apiOrigin = `http://localhost:${port}`
      await page.goto(`/?port=${port}`)
      await expect(main.getByRole('heading', { name: project.name })).toBeVisible()
      await expect(main.getByText(`Local session · localhost:${port}`, { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Cloud', exact: true })).toBeVisible()
    }
    async function browseData() {
      await visit('D1 Databases')
      await button('DB').click()
      await button('users').click()
      await expect(main.getByText('Alice Johnson', { exact: true })).toBeVisible()
      await visit('KV Namespaces')
      await button('CACHE').click()
      await button('compat-key').click()
      await expect(main.getByText(`saved-${version}`, { exact: true })).toBeVisible()
      await visit('R2 Buckets')
      await expect(main.getByText('compat.txt', { exact: true })).toBeVisible()
    }
    let project
    try {
      project = await fixture(root, format, customState, cli === workspace)
      await withWorker(project, cli, false, async ({ base, port }) => {
        expect((await request.put(`${base}/api/kv/compat-key`, { data: { value: `saved-${version}` } })).ok()).toBe(true)
        expect((await request.put(`${base}/api/files/compat.txt`, { data: 'Local fixture' })).ok()).toBe(true)
        await openStudio(port)
        await browseData()
        await visit('Durable Objects')
        await button('Open instance').click()
        const dialog = page.getByRole('dialog')
        await dialog.getByRole('combobox').click()
        await page.getByRole('option', { name: /COUNTER/ }).click()
        await dialog.getByPlaceholder(/my-counter/).fill('compat')
        await dialog.getByRole('button', { name: 'Create', exact: true }).click()
        await main.getByPlaceholder('/path').fill('/increment')
        await button('Send').click()
        await expect.poll(async () => (await (await request.get(`${base}/api/counter/compat`)).json()).value).toBe(1)
        await visit('Queues')
        await main.getByRole('button', { name: /TASKS/ }).click()
        await button('Send Message').click()
        await expect.poll(async () => {
          const response = await request.post(`${base}/__localflare/d1/DB/query`, {
            data: { sql: 'SELECT payload FROM queue_receipts' },
          })
          return (await response.json()).results?.length
        }).toBe(1)
        // The requests API and captured request logs shipped after 0.3.1.
        if (network) {
          await visit('Network')
          await expect(main.getByText('/api/files/compat.txt', { exact: true })).toBeVisible()
          await visit('Tail Logs')
          await expect(main.getByText(/PUT \/api\/files\/compat.txt/).first()).toBeVisible()
        }
        await visit('Overview')
        await visit('Durable Objects')
        await expect(main.getByText('Instances opened this session')).toBeVisible()
        await expect(main.getByRole('row', { name: /^COUNTER Counter [0-9a-f]{16}/ })).toBeVisible()
        expect(unexpected).toEqual([])
        await page.goto('about:blank')
      })

      await withWorker(project, cli, true, async ({ port }) => {
        if (cli === workspace) {
          expect(parseWranglerConfig(join(project.cwd, '.localflare/wrangler.toml')).account_id).toBe('a'.repeat(32))
        }
        await openStudio(port)
        await expect(main.getByRole('link', { name: /D1 Databases/ })).toHaveAttribute('href', `/d1?port=${port}`)
        await main.getByRole('link', { name: /Analytics Explorer/ }).click()
        await page.getByRole('link', { name: 'Back to Localflare Studio' }).click()
        await expect(page).toHaveURL(`http://localhost:5174/?port=${port}`)
        await browseData()
        await expect(page).toHaveURL(`http://localhost:5174/r2?port=${port}`)
        await page.reload()
        await expect(main.getByText('compat.txt', { exact: true })).toBeVisible()
        await page.goto('about:blank')
      })
      if (cli !== workspace) {
        await withWorker(project, workspace, true, async ({ port }) => {
          await openStudio(port)
          await browseData()
          await page.goto('about:blank')
        })
      }
      expect(unexpected).toEqual([])
      for (const [file, contents] of Object.entries(project.files)) {
        expect(await readFile(join(project.cwd, file), 'utf8')).toBe(contents)
      }
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
}

test('attach selects the explicit D1 root, not another local copy of the same database', async ({ request }) => {
  const root = await mkdtemp(join(tmpdir(), 'localflare-roots-'))
  try {
    const project = await fixture(root, 'json', true)
    const query = async (base, sql) => {
      const response = await request.post(`${base}/__localflare/d1/DB/query`, { data: { sql } })
      expect(response.ok()).toBe(true)
      return (await response.json()).results
    }
    await withWorker({ ...project, state: null }, workspace, true, async ({ base }) => {
      await query(base, "CREATE TABLE users AS SELECT 'Package copy' AS name")
    })
    await withWorker(project, workspace, true, async ({ base }) => {
      expect(await query(base, 'SELECT name FROM users ORDER BY id LIMIT 1')).toEqual([{ name: 'Alice Johnson' }])
    })
    await withWorker({ ...project, state: null }, workspace, true, async ({ base }) => {
      expect(await query(base, 'SELECT name FROM users')).toEqual([{ name: 'Package copy' }])
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a missing local server does not switch accounts or overwrite a saved theme', async ({ page }) => {
  const unexpected = []
  await page.addInitScript(() => localStorage.setItem('localflare-theme', 'dark'))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === 'http://localhost:8788') return route.abort()
    if (url.origin === 'http://localhost:5174' && !url.pathname.startsWith('/cf-api')) return route.continue()
    unexpected.push(url.pathname)
    return route.abort()
  })
  await page.goto('/')
  await expect(page.getByText('Waiting on localhost:8788')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  await page.getByRole('button', { name: 'Cloud', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => localStorage.getItem('localflare-datasource-mode'))).toBe('local')
  expect(unexpected).toEqual([])
})

test('saved cloud mode uses a mocked account, never an implicit local target', async ({ page }) => {
  const unexpected = []
  await page.addInitScript(() => {
    localStorage.setItem('localflare-datasource-mode', 'remote')
    localStorage.setItem('localflare-cf-credentials', JSON.stringify({ accountId: 'fixture', apiToken: 'mock-only' }))
  })
  await page.route('**/*', route => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin === 'http://localhost:5174') {
      if (!pathname.startsWith('/cf-api')) return route.continue()
      if (pathname.startsWith('/cf-api/accounts/fixture/') && route.request().method() === 'GET') {
        const result = pathname.endsWith('/d1/database') ? [{ name: 'example-db', uuid: 'example' }]
          : pathname.endsWith('/r2/buckets') ? { buckets: [] } : []
        return route.fulfill({ json: { success: true, result } })
      }
    }
    unexpected.push(pathname)
    return route.abort()
  })
  await page.goto('/?port=8787')
  await expect(page.getByText('Cloud · Live resources')).toBeVisible()
  await expect(page.getByRole('link', { name: /D1 Databases.*example-db/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('localflare-datasource-mode'))).toBe('remote')
  expect(unexpected).toEqual([])
})
