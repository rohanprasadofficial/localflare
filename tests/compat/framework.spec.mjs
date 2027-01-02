import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fixtureParent, freePort, linkFixtureDependencies, withServer, workspace as cli, wrangler } from './server.mjs'

const state = '../shared state'
const client = label => `document.querySelector('h1').textContent = '${label}'
if (import.meta.hot) import.meta.hot.accept()`
const html = `<!doctype html><title>Local app</title>
<style>body{font:16px system-ui;margin:10%;color:#242321}small{color:#a84710}</style>
<small>Localflare / Framework fixture</small><h1></h1>
<p id="route"></p><script>document.querySelector('#route').textContent=location.pathname</script>
<script type="module" src="/app.js"></script>`
const worker = `
import { Hono } from 'hono'
const app = new Hono()
app.get('/api/marker', async c => c.json({ marker: await c.env.CACHE.get('marker') }))
app.put('/api/marker', async c => {
  await c.env.CACHE.put('marker', 'created by app')
  return c.json({ saved: true })
})
app.get('/api/missing', c => c.json({ error: 'app 404' }, 404))
`

async function fixture(kind, run) {
  const root = await mkdtemp(join(fixtureParent, 'localflare-framework-'))
  const cwd = join(root, 'Example App')
  const env = {
    HOME: root, XDG_CONFIG_HOME: root, WRANGLER_SEND_METRICS: 'false', npm_config_offline: 'true',
    CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_API_KEY: '', CLOUDFLARE_ACCOUNT_ID: '',
  }
  const pages = kind === 'pages'
  const vite = kind === 'vite'
  const name = `fixture-${root.slice(-6).toLowerCase()}`
  const entry = pages ? 'dist/_worker.js' : 'worker.js'
  const dir = vite ? '' : pages ? 'dist/' : 'dist/client/'
  const config = {
    name, compatibility_date: '2025-04-01',
    kv_namespaces: [{ binding: 'CACHE', id: 'test-cache' }],
    ...(pages ? { pages_build_output_dir: './dist' }
      : { main: entry, assets: { not_found_handling: 'single-page-application' } }),
  }
  const files = {
    // Pages resolves its temporary Worker and bindings from the nearest package root.
    'package.json': JSON.stringify({ name, private: true, type: 'module' }),
    ...(!vite && !pages ? {
      'wrangler.toml': `name = "${name}"
main = "worker.js"
compatibility_date = "2025-04-01"
[[kv_namespaces]]
binding = "CACHE"
id = "test-cache"
[assets]
binding = "ASSETS"
directory = "./dist/client"
not_found_handling = "single-page-application"
`,
    } : { 'wrangler.jsonc': JSON.stringify(config) }),
    '.gitignore': '.wrangler/\n.localflare/\n',
    '.dev.vars': 'LOCAL_TEST=synthetic\n',
    [entry]: worker + (pages ? `app.all('*', c => c.env.ASSETS.fetch(c.req.raw))\n`
      : vite ? '' : `app.get('/api/asset', c => c.env.ASSETS.fetch(new URL('/app.js', c.req.url)))\n`) + 'export default app\n',
    [`${dir}index.html`]: html,
    [`${dir}app.js`]: client('Local app'),
    ...(vite && { 'vite.config.mjs': `import {cloudflare} from '@cloudflare/vite-plugin'
      export default {plugins:[cloudflare({inspectorPort:false, remoteBindings:false, persistState:{path:'${state}'}})]}` }),
  }
  try {
    await mkdir(join(cwd, dir), { recursive: true })
    await linkFixtureDependencies(cwd)
    for (const [file, content] of Object.entries(files)) await writeFile(join(cwd, file), content)
    await run({ cwd, env, name })
    for (const [file, content] of Object.entries(files)) expect(await readFile(join(cwd, file), 'utf8')).toBe(content)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

async function appServer(project, kind, run, preferredPort) {
  const port = await freePort(preferredPort)
  const base = `http://127.0.0.1:${port}`
  const args = `--ip 127.0.0.1 --inspector-port 0 --port ${port}${preferredPort ? '' : ` --persist-to "${state}"`}`
  const command = kind === 'vite'
    ? `node "${join(process.env.LOCALFLARE_TEST_PROJECTS ?? project.cwd, 'node_modules/vite/bin/vite.js')}" --host 127.0.0.1 --strictPort --port ${port}`
    : `node "${wrangler}" ${kind === 'pages' ? 'pages dev' : 'dev --local'} ${args}`
  await withServer(project, command, async () => (await fetch(`${base}/api/marker`)).ok, () => run(base))
}

async function localflare(project, mode, run, defaultPort) {
  const port = await freePort(defaultPort)
  const base = `http://127.0.0.1:${port}`
  const args = defaultPort ? '--no-open' : `--no-open --persist-to "${state}" --port ${port}`
  const command = `node "${cli}" ${mode === 'attach' ? `attach ${args}` : `${args} --no-tui --verbose -- --local --ip 127.0.0.1`}`
  await withServer(project, command, async () => (await (await fetch(`${base}/__localflare/health`)).json()).status === 'ok', async output => {
    if (mode === 'attach') {
      await expect.poll(output).toContain(`https://studio.localflare.dev?port=${port}`)
      expect(output()).toContain(`http://localhost:${port}/__localflare/`)
    }
    const report = await (await fetch(`${base}/__localflare/agent`)).json()
    expect(report).toMatchObject({ mode, worker: project.name, bindings: [{ type: 'kv', name: 'CACHE' }] })
    await run(base)
  })
}

async function checkApp(page, base, stage) {
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
  for (const path of ['/', '/orders/1048']) {
    const response = await page.goto(base + path)
    expect(response.status(), `${stage} ${path}`).toBe(200)
    await expect(page.getByRole('heading', { name: 'Local app' })).toBeVisible()
    await expect(page.locator('#route')).toHaveText(path)
  }
  await page.screenshot({ path: test.info().outputPath(`${stage}.png`) })
  const missing = await page.request.get(`${base}/api/missing`)
  expect(missing.status()).toBe(404)
  expect(await missing.json()).toEqual({ error: 'app 404' })
  await page.unrouteAll({ behavior: 'wait' })
}

test('built SPA launch preserves Wrangler asset routing and application 404s', async ({ page }) => {
  await fixture('built', async project => {
    await appServer(project, 'built', async base => {
      await checkApp(page, base, 'standalone')
      expect(await (await page.request.get(`${base}/api/asset`)).text()).toBe(client('Local app'))
      await page.goto('about:blank')
    })
    await localflare(project, 'launch', async base => {
      await checkApp(page, base, 'launch')
      expect(await (await page.request.get(`${base}/api/asset`)).text()).toBe(client('Local app'))
      await page.goto('about:blank')
    })
  })
})

for (const kind of ['vite', 'pages']) {
  test(`${kind} rejects direct launch with actionable attach instructions before generating a sidecar`, async () => {
    await fixture(kind, async project => {
      const result = execFileSync(process.execPath, [cli, 'doctor', '--json'], {
        cwd: project.cwd, env: { ...process.env, ...project.env }, encoding: 'utf8',
      })
      const failure = await localflare(project, 'launch', () => {}).catch(error => error)
      expect(failure?.message).toContain('localflare attach')
      expect(failure.message).toContain(kind === 'pages' ? 'wrangler pages dev' : 'assets.directory')
      await expect(readFile(join(project.cwd, '.localflare/wrangler.toml'))).rejects.toMatchObject({ code: 'ENOENT' })
      expect(JSON.parse(result).hints.map(h => h.code)).toContain(kind === 'pages' ? 'PAGES_ATTACH' : 'ASSETS_DIRECTORY')
    })
  })

  test(`${kind} keeps serving assets, deep links and shared KV before, during and after attach`, async ({ page, request }) => {
    await fixture(kind, project => appServer(project, kind, async base => {
      await checkApp(page, base, 'before')
      expect((await request.put(`${base}/api/marker`)).ok()).toBe(true)
      await localflare(project, 'attach', async api => {
        await checkApp(page, base, 'during')
        const key = `${api}/__localflare/kv/CACHE/keys/marker`
        expect((await (await request.get(key)).json()).value).toBe('created by app')
        expect((await request.put(key, { data: { value: 'updated by sidecar' } })).ok()).toBe(true)
        if (kind === 'vite') {
          await page.evaluate(() => { window.sessionMarker = 'still here' })
          await writeFile(join(project.cwd, 'app.js'), client('Hot update'))
          await expect(page.getByRole('heading', { name: 'Hot update' })).toBeVisible()
          expect(await page.evaluate(() => window.sessionMarker)).toBe('still here')
          // Vite's watcher coalesces changes to the same path within 50 ms.
          await delay(100)
          await writeFile(join(project.cwd, 'app.js'), client('Local app'))
          await expect(page.getByRole('heading', { name: 'Local app' })).toBeVisible()
          expect(await page.evaluate(() => window.sessionMarker)).toBe('still here')
        }
      })
      await checkApp(page, base, 'after')
      expect((await (await request.get(`${base}/api/marker`)).json()).marker).toBe('updated by sidecar')
      await page.goto('about:blank')
    }))
  })
}

test('Pages using its default port 8788 does not collide with default attach', async ({ page, request }) => {
  await fixture('pages', project => appServer(project, 'pages', async base => {
    const failure = await withServer(project, `node "${cli}" attach --no-open --port 8788`, async () => false, () => {}).catch(error => error)
    expect(failure.message).toContain('Already in use: 8788')
    expect(failure.message).not.toContain('API is running')
    expect(failure.message).not.toContain('studio.localflare.dev')
    await expect(readFile(join(project.cwd, '.localflare/wrangler.toml'))).rejects.toMatchObject({ code: 'ENOENT' })
    expect((await request.put(`${base}/api/marker`)).ok()).toBe(true)
    await localflare(project, 'attach', async api => {
      expect((await request.get(`${base}/api/marker`)).status()).toBe(200)
      expect((await request.get(`${api}/__localflare/health`)).status()).toBe(200)
      const busy = await withServer(project, `node "${cli}" attach --no-open`, async () => false, () => {}).catch(error => error)
      expect(busy.message).toContain('Already in use: 8788, 8789')
      await page.route('**/*', route => {
        const { origin } = new URL(route.request().url())
        return ['http://localhost:5174', 'http://localhost:8789'].includes(origin) ? route.continue() : route.abort()
      })
      await page.goto('/?port=8789')
      const main = page.getByRole('main')
      await expect(main.getByRole('heading', { name: project.name })).toBeVisible()
      await page.getByRole('navigation', { name: 'Studio' }).getByRole('link', { name: 'KV Namespaces' }).click()
      await main.getByRole('button', { name: 'CACHE', exact: true }).click()
      await main.getByRole('button', { name: 'marker', exact: true }).click()
      await expect(main.getByText('created by app', { exact: true })).toBeVisible()
      await page.goto('about:blank')
    }, 8789)
    expect((await request.get(`${base}/api/marker`)).status()).toBe(200)
  }, 8788))
})

test('default attach still uses 8788 when it is free', async () => {
  await fixture('pages', project => localflare(project, 'attach', async () => {}, 8788))
})
