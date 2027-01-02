import { test, expect } from '@playwright/test'
import { execFile, execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { parseWranglerConfig } from '../../packages/core/dist/index.js'
import { demo, fixtureParent, freePort, linkFixtureDependencies, withServer, workspace, wrangler } from './server.mjs'

const require = createRequire(import.meta.url)
const published060 = require.resolve('localflare-060/dist/index.js')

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
  { version: '0.6.0', cli: published060, format: 'jsonc', customState: true, network: true },
  { version: 'workspace', cli: workspace, format: 'json', customState: true, network: true },
]

async function withWorker(project, cli, attach, use) {
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  const options = `--port ${port} --no-open${project.state ? ` --persist-to "${project.state}"` : ''}`
  const args = attach ? `attach ${options}${project.environment ? ` --env ${project.environment}` : ''}` : `${options} --no-tui --verbose -- --local --ip 127.0.0.1`
  const ready = async () => (await (await fetch(`${base}/__localflare/health`)).json()).status === 'ok'
  await withServer(project, `node "${cli}" ${args}`, ready, async () => {
    const manifest = await fetch(`${base}/__localflare/bindings`).then(r => r.json())
    expect(manifest.name).toBe(project.name)
    const health = await fetch(`${base}/__localflare/health`)
    const discovery = health.headers.get('x-localflare-agent')
    if (cli === workspace || cli === published060) {
      expect(discovery).toBe('/__localflare/agent')
      const response = await fetch(base + discovery, { redirect: 'error' })
      expect(response.headers.get('cache-control')).toBe('no-store')
      const session = await response.json()
      expect(session).toMatchObject({
        schemaVersion: 1, worker: project.name, mode: attach ? 'attach' : 'launch', targetsVerified: false,
      })
      expect(session.environment).toBe(project.environment)
      expect(session.bindings.map(b => b.name).sort()).toEqual(project.expectedBindings ?? [
        'BACKUPS', 'CACHE', 'COUNTER', 'DB', 'SESSIONS', 'STORAGE', 'TASKS', 'UPLOADS',
      ])
      expect(JSON.stringify(session)).not.toMatch(/vars|ENVIRONMENT|LOCALFLARE_PLAYGROUND|TEST_VALUE|local-only|playground-|task-queue|aaaaaaa/)
    } else {
      expect(discovery).toBeNull()
    }
    await use({ base, port })
  })
}

async function startupFixture(config, source, run) {
  const cwd = await mkdtemp(join(fixtureParent, 'localflare-startup-'))
  const env = {
    HOME: cwd, XDG_CONFIG_HOME: cwd, WRANGLER_SEND_METRICS: 'false', npm_config_offline: 'true',
    CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_API_KEY: '', CLOUDFLARE_ACCOUNT_ID: '',
  }
  const file = join(cwd, 'wrangler.jsonc')
  const text = JSON.stringify({ main: 'worker.js', compatibility_date: '2025-04-01', ...config })
  try {
    await linkFixtureDependencies(cwd)
    await writeFile(file, text)
    await writeFile(join(cwd, 'worker.js'), source)
    await run({ cwd, env, name: config.name ?? 'worker', expectedBindings: [] })
    expect(await readFile(file, 'utf8')).toBe(text)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}

for (const name of [undefined, 'localflare-api']) {
  test(`built CLI routes requests to ${name ?? 'an unnamed Worker'} without confusing the API and app`, async () => {
    const source = `export default { fetch() { return new Response('from the app') } }`
    await startupFixture({ name }, source, async project => {
      await withWorker(project, workspace, false, async ({ base }) => {
        const response = await fetch(`${base}/app`)
        expect(response.status).toBe(200)
        expect(await response.text()).toBe('from the app')
      })
      await withWorker(project, workspace, true, async ({ base }) => {
        expect((await fetch(`${base}/app`)).status).toBe(404)
      })
    })
  })
}

test('built CLI retains the first startup cause without mistaking a binding for readiness', async () => {
  const config = { name: 'startup-test', vars: { LABEL: 'Ready', OTHER: 'private-fixture-value' } }
  const source = `throw Error('fixture exception'); export default { fetch() { return new Response('unreachable') } }`
  await startupFixture(config, source, async ({ cwd, env }) => {
    const port = await freePort()
    const failure = await promisify(execFile)(process.execPath, [
      workspace, 'wrangler.jsonc', '--no-open', '--no-tui', '--port', String(port), '--', '--local', '--ip', '127.0.0.1',
    ], { cwd, env: { ...process.env, ...env }, timeout: 25000 }).catch(error => error)
    expect(failure.code).toBe(1)
    expect(failure.stdout).toContain('WORKER_EXCEPTION')
    expect(failure.stdout + failure.stderr).not.toMatch(/environment is running|studio\.localflare\.dev|private-fixture-value/)
  })
})

async function fixture(root, format, customState, workspaceBuild = false) {
  const cwd = join(root, workspaceBuild ? 'Example App' : 'app')
  const name = `compat-${root.slice(-6).toLowerCase()}`
  const env = {
    HOME: root, XDG_CONFIG_HOME: root, WRANGLER_SEND_METRICS: 'false',
    CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_API_KEY: '', CLOUDFLARE_ACCOUNT_ID: '', npm_config_offline: 'true',
  }
  await mkdir(cwd)
  await cp(join(demo, 'src/worker'), join(cwd, 'src/worker'), { recursive: true })
  await cp(join(demo, 'migrations'), join(cwd, 'migrations'), { recursive: true })
  await linkFixtureDependencies(cwd)
  const config = join(demo, 'wrangler.toml')
  const configData = { ...parseWranglerConfig(config), name }
  if (workspaceBuild) {
    configData.account_id = 'a'.repeat(32)
    configData.vars.LOCALFLARE_PLAYGROUND = '1'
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
    const root = await mkdtemp(join(fixtureParent, 'localflare-compat-'))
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
        if (cli === workspace) {
          for (const origin of ['http://127.0.0.1:5174', 'http://[::1]:5174', 'http://127.0.0.1:5176']) {
            const preflight = await request.fetch(`${base}/__localflare/bindings`, {
              method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
            })
            expect(preflight.headers()['access-control-allow-origin']).toBe(origin.endsWith(':5174') ? origin : undefined)
          }
          const chat = await request.get(`${base}/api/ai/chat`)
          expect(chat.headers()['x-localflare-fixture']).toBe('workers-ai')
          const frames = await (await request.get(`${base}/api/ai/stream`)).text()
          expect(frames.trim().split('\n\n').at(-1)).toBe('data: [DONE]')
          expect((await (await request.get(`${base}/api/ai/embedding`)).json()).shape).toEqual([2, 384])
          expect((await request.get(`${base}/api/ai/rate-limit`)).status()).toBe(429)
          expect((await request.get(`${base}/api/ai/timeout`)).status()).toBe(504)
        } else if (version === '0.5.1') {
          const app = await (await request.get(`${base}/api`)).json()
          expect(app).not.toHaveProperty('workersAI')
          expect(app.endpoints).not.toHaveProperty('aiFixtures')
          expect((await request.get(`${base}/api/ai/chat`)).status()).toBe(404)
          expect((await request.get(`${base}/api/counter/compat/storage`)).status()).toBe(404)
        }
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
        const snapshot = main.getByRole('region', { name: 'Storage snapshot' })
        await button('Inspect storage').click()
        await expect(snapshot.locator('pre')).toContainText('"value": 1')
        await button('Hide').click()
        await expect(snapshot.locator('pre')).toHaveCount(0)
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

test('an agent can discover and exercise the disposable project without a browser', async ({ request }) => {
  const root = await mkdtemp(join(fixtureParent, 'localflare-agent-'))
  try {
    const project = await fixture(root, 'json', true, true)
    const report = JSON.parse(execFileSync(process.execPath, [workspace, 'doctor', '--json', '--persist-to', project.state], {
      cwd: project.cwd, env: { ...process.env, ...project.env, CLOUDFLARE_ACCOUNT_ID: '' }, encoding: 'utf8',
    }))
    expect(report.status).toBe('ok')
    await withWorker(project, workspace, false, async ({ base }) => {
      const session = await (await request.get(`${base}/__localflare/agent`)).json()
      expect(session.worker).toBe(report.worker)
      const inventory = bindings => bindings.map(b => `${b.type}:${b.name}`).sort()
      expect(inventory(session.bindings)).toEqual(inventory(report.bindings))
      for (const binding of session.bindings) {
        expect(binding.get).toMatch(/^\/__localflare\//)
        const response = await request.get(base + binding.get, { maxRedirects: 0 })
        expect(response.ok()).toBe(true)
        const data = await response.json()
        if (binding.type === 'd1') expect(data.tables.map(t => t.name)).toContain('users')
        if (binding.type === 'kv') expect(data.keys).toEqual([])
        if (binding.type === 'r2') expect(data.objects).toEqual([])
        if (binding.type === 'do') {
          expect(binding.storage.requiresAppHandler).toBe(true)
          const lookup = await request.post(`${base}/__localflare/do/COUNTER/id`, { data: { name: 'agent-check' } })
          const { id } = await lookup.json()
          const snapshot = await request.get(base + binding.storage.get.replace('{id}', id))
          expect(await snapshot.json()).toEqual({ value: 0 })
        }
      }
      const app = await (await request.get(`${base}/api`)).json()
      expect(app.workersAI.mocked).toBe(true)
      expect(app.workersAI.scenarios).toHaveLength(8)
      for (const scenario of app.workersAI.scenarios) {
        const path = app.endpoints.aiFixtures.replace(':scenario', scenario.name)
        const response = await request.get(base + path, { maxRedirects: 0 })
        expect(response.status()).toBe(scenario.status)
        expect(response.headers()['x-localflare-fixture']).toBe('workers-ai')
        if ('complete' in scenario) expect((await response.text()).includes('[DONE]')).toBe(scenario.complete)
        if (scenario.validArguments === false) expect((await response.json()).tool_calls[0].arguments).not.toHaveProperty('orderId')
      }
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('named attach matches a separately running staging Worker and never mixes default storage', async ({ request }) => {
  const root = await mkdtemp(join(fixtureParent, 'localflare-env-'))
  try {
    const project = await fixture(root, 'json', true, true)
    const file = join(project.cwd, 'wrangler.json')
    const config = parseWranglerConfig(file)
    config.env = { staging: { kv_namespaces: [{ binding: 'CACHE', id: 'staging-cache' }] } }
    const text = JSON.stringify(config)
    await writeFile(file, text)
    const port = await freePort()
    const app = `http://127.0.0.1:${port}`
    const command = `node "${wrangler}" dev --env staging --local --ip 127.0.0.1 --port ${port} --inspector-port 0 --persist-to "${project.state}"`
    await withServer(project, command, async () => (await fetch(`${app}/api`)).ok, async () => {
      const staging = { ...project, environment: 'staging', name: `${project.name}-staging`, expectedBindings: ['CACHE'] }
      await withWorker(staging, workspace, true, async ({ base }) => {
        const sidecar = parseWranglerConfig(join(project.cwd, '.localflare/wrangler.toml'))
        expect(sidecar.account_id).toBe(config.account_id)
        expect(JSON.parse(sidecar.vars.LOCALFLARE_MANIFEST).vars).toEqual([])
        expect((await request.put(`${base}/__localflare/kv/CACHE/keys/marker`, { data: { value: 'staging-only' } })).ok()).toBe(true)
        expect((await (await request.get(`${app}/api/kv/marker`)).json()).value).toBe('staging-only')
      })
    })
    await withWorker(project, workspace, true, async ({ base }) => {
      expect((await request.get(`${base}/__localflare/kv/CACHE/keys/marker`)).status()).toBe(404)
    })
    expect(await readFile(file, 'utf8')).toBe(text)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('attach selects the explicit D1 root, not another local copy of the same database', async ({ request }) => {
  const root = await mkdtemp(join(fixtureParent, 'localflare-roots-'))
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

test('storage inspection is opt-in, scoped to the selected instance and never retried automatically', async ({ page }) => {
  const calls = []
  const ids = ['1'.repeat(64), '2'.repeat(64)]
  const object = { name: 'COUNTER', binding: 'COUNTER', class_name: 'Counter' }
  await page.route('http://localhost:17894/**', route => {
    const request = route.request()
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }
    const json = (data, status = 200) => route.fulfill({ headers, json: data, status })
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const path = new URL(request.url()).pathname
    if (path === '/__localflare/bindings') return json({ name: 'sample', bindings: { durableObjects: [object] } })
    if (path === '/__localflare/do/COUNTER/id') {
      return json({ id: ids[request.postDataJSON().name === 'first' ? 0 : 1], class_name: 'Counter' })
    }
    calls.push([request.method(), path])
    if (path === `/__localflare/do/COUNTER/${ids[0]}/storage`) return json({ value: calls.length })
    return json({ error: 'Not implemented' }, 501)
  })
  await page.goto('/do?port=17894')
  const main = page.getByRole('main')
  async function open(name) {
    await main.getByRole('button', { name: 'Open instance' }).click()
    const dialog = page.getByRole('dialog')
    if (name === 'first') {
      await dialog.getByRole('combobox').click()
      await page.getByRole('option', { name: /COUNTER/ }).click()
    }
    await dialog.getByPlaceholder(/my-counter/).fill(name)
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
  }
  await open('first')
  expect(calls).toEqual([])
  const panel = main.getByRole('region', { name: 'Storage snapshot' })
  await panel.getByRole('button', { name: 'Inspect storage' }).click()
  await expect(panel.locator('pre')).toContainText('"value": 1')
  await panel.getByRole('button', { name: 'Refresh snapshot' }).click()
  await expect(panel.locator('pre')).toContainText('"value": 2')
  await open('second')
  await expect(panel.locator('pre')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Inspect storage' }).click()
  await expect(panel.getByRole('alert')).toContainText('Snapshot unavailable')
  expect(calls).toEqual([ids[0], ids[0], ids[1]].map(id => ['GET', `/__localflare/do/COUNTER/${id}/storage`]))
})

test('Studio preserves the explicit IPv4 or IPv6 loopback host and API port', async ({ page }) => {
  const unexpected = []
  for (const host of ['127.0.0.1', '[::1]']) {
    const studio = `http://${host}:5174`
    const api = `http://${host}:17899`
    await page.route('**/*', async route => {
      const { origin, pathname } = new URL(route.request().url())
      if (origin === studio && !pathname.startsWith('/__localflare/')) {
        const response = await route.fetch({ url: `http://localhost:5174${pathname}` })
        return route.fulfill({ response })
      }
      if (origin === api && pathname === '/__localflare/bindings') {
        const headers = { 'Access-Control-Allow-Origin': studio, 'Access-Control-Allow-Headers': 'Content-Type' }
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
        const bindings = { d1: [], kv: [], r2: [], durableObjects: [], queues: { producers: [], consumers: [] }, vars: [] }
        return route.fulfill({ headers, json: { name: 'loopback', bindings } })
      }
      unexpected.push(origin + pathname)
      return route.abort()
    })
    await page.goto(`${studio}/?port=17899`)
    await expect(page.getByText(`Local session · ${host}:17899`)).toBeVisible()
    await page.goto('about:blank')
    await page.unrouteAll({ behavior: 'wait' })
  }
  expect(unexpected).toEqual([])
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

test.describe('R2', () => {
  test('can reach nested objects beyond page two and keep bucket cursors separate', async ({ page }) => {
    const base = 'http://localhost:17895'
    const cursors = []
    const keys = Array.from({ length: 204 }, (_, i) => `item-${i}.txt`)
    keys.push('archive/final.txt')
    await page.route(`${base}/**`, route => {
      const { pathname, searchParams } = new URL(route.request().url())
      const headers = {
        'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const json = data => route.fulfill({ json: data, headers })
      if (pathname === '/__localflare/bindings') return json({ name: 'pagination', bindings: {} })
      if (pathname === '/__localflare/r2') return json({ buckets: [{ binding: 'FIRST' }, { binding: 'SECOND' }] })
      if (pathname.endsWith('/SECOND/objects')) return json({ objects: [{ key: 'other.txt', size: 8 }], truncated: false })
      const key = decodeURIComponent(pathname.split('/FIRST/objects/')[1] ?? '')
      if (key && route.request().method() === 'DELETE' && keys.includes(key)) {
        keys.splice(keys.indexOf(key), 1)
        return json({ success: true })
      }
      if (key && route.request().method() === 'PUT') {
        keys.push(key)
        return json({ success: true })
      }
      if (key.endsWith('/meta')) return json({ key: key.slice(0, -5), size: 1, uploaded: '2026-01-01' })
      if (keys.includes(key)) return route.fulfill({ headers, body: `Preview: ${key}` })
      if (!pathname.endsWith('/FIRST/objects')) return route.abort()
      const cursor = searchParams.get('cursor')
      cursors.push(cursor)
      const offset = cursor ? Number(cursor.split(':')[1]) : 0
      const objects = keys.slice(offset, offset + 100).map(key => ({ key, size: 1 }))
      return json({ objects, truncated: offset < 200, cursor: offset < 200 ? `next:${offset + 100}` : undefined })
    })
    await page.goto('/r2?port=17895')
    const more = page.getByRole('button', { name: /Load more/ })
    await expect(page.getByText('item-99.txt')).toBeVisible()
    await more.click({ timeout: 3000 })
    await page.getByText('item-199.txt').click()
    await expect(page.getByText('Preview: item-199.txt')).toBeVisible()
    await page.getByRole('button', { name: 'SECOND' }).click()
    await expect(page.getByText('other.txt')).toBeVisible()
    await expect(more).toHaveCount(0)
    await page.getByRole('button', { name: 'FIRST' }).click()
    await more.click()
    await page.getByText('archive', { exact: true }).click()
    await page.getByText('final.txt', { exact: true }).click()
    await expect(page.getByText('Preview: archive/final.txt')).toBeVisible()
    await expect(more).toHaveCount(0)
    expect(cursors).toEqual([null, 'next:100', 'next:200'])
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByText('final.txt', { exact: true })).toHaveCount(0)
    await page.locator('input[type=file]').setInputFiles({
      name: 'replacement.txt', mimeType: 'text/plain', buffer: Buffer.from('A'),
    })
    await expect(page.getByText('replacement.txt', { exact: true })).toBeVisible()
    expect(keys.at(-1)).toBe('archive/replacement.txt')
  })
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
