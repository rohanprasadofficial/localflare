import { test, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const cli = fileURLToPath(new URL('../../packages/cli/dist/index.js', import.meta.url))
const run = promisify(execFile)
let root
let cwd

test.beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'localflare-doctor-'))
  cwd = join(root, 'nested', 'apps', 'web')
  await mkdir(cwd, { recursive: true })
  await writeFile(join(root, 'pnpm-workspace.yaml'), 'packages: []')
})
test.afterEach(async () => { await rm(root, { force: true, recursive: true }) })

async function doctor(...args) {
  const { stdout } = await run(process.execPath, [cli, 'doctor', '--json', ...args], {
    cwd, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: 'other-account' },
  })
  return JSON.parse(stdout)
}

test('diagnoses competing workspace roots, remote AI and account conflicts without writes or secret values', async () => {
  await mkdir(join(root, '.wrangler/state'), { recursive: true })
  await writeFile(join(cwd, 'wrangler.jsonc'), JSON.stringify({
    name: 'web', account_id: 'example-account', vars: { PRIVATE_KEY: 'not-for-output' },
    ai: { binding: 'MODEL' }, vectorize: [{ binding: 'SEARCH', index_name: 'private-index' }],
    r2_buckets: [{ binding: 'FILES', remote: true, bucket_name: 'private-files' }],
    env: { test: { d1_databases: [{ binding: 'DB', database_id: 'private-id' }] } },
  }))
  const before = await readdir(cwd)
  const report = await doctor()
  expect(report.status).toBe('review')
  expect(report.hints.map(h => h.code)).toEqual(expect.arrayContaining(['MULTIPLE_ROOTS', 'REMOTE_ONLY', 'ACCOUNT_CONFLICT', 'CHECK_TARGET']))
  expect(report.bindings.filter(b => b.target === 'remote-only').map(b => b.name)).toEqual(['MODEL', 'SEARCH'])
  expect(JSON.stringify(report)).not.toMatch(/PRIVATE_KEY|not-for-output|other-account|example-account|private-/)
  const selected = await doctor('--env', 'test', '--persist-to', '../../../.wrangler/state')
  expect(selected.bindings.map(b => b.name)).toEqual(['DB'])
  expect(selected.state).toMatchObject({ source: 'explicit', exists: true })
  expect(await readdir(cwd)).toEqual(before)
})

test('built assets are resolved relative to the selected config rather than the shell directory', async () => {
  const config = join(root, 'wrangler.toml')
  await writeFile(config, 'name = "app"\n[assets]\ndirectory = "./dist/client"\n')
  const missing = await doctor(config)
  expect(missing.hints.map(h => h.code)).toContain('ASSETS_NOT_BUILT')
  await mkdir(join(root, 'dist/client'), { recursive: true })
  const built = await doctor(config)
  expect(built.hints.map(h => h.code)).not.toContain('ASSETS_NOT_BUILT')
})

test('malformed configuration and unavailable environments return a single redacted error', async () => {
  for (const [config, args] of [
    ['{"vars":{"KEY":"private-value"', []],
    ['{"name":{"KEY":"private-value"}}', []],
    ['{"env":{}}', ['--env', 'constructor']],
  ]) {
    await writeFile(join(cwd, 'wrangler.jsonc'), config)
    const failure = await doctor(...args).catch(error => error)
    expect(failure.code).toBe(1)
    expect(JSON.parse(failure.stdout)).toMatchObject({ schemaVersion: 1, status: 'error' })
    expect(failure.stdout + failure.stderr).not.toContain('private-value')
    expect(failure.stdout).not.toContain(root)
  }
})

test('workspace inventory keeps siblings and repeated bindings separate without following links or starting Workers', async () => {
  const apps = join(root, 'nested', 'apps')
  const db = name => [{ binding: 'DB', database_name: `private-${name}`, database_id: `private-id-${name}` }]
  await writeFile(join(cwd, 'wrangler.json'), JSON.stringify({
    name: 'web', services: [{ binding: 'API', service: 'jobs' }], d1_databases: db('web'),
    vars: { PASSWORD: 'private-value' }, env: { test: { name: 'web-qa', kv_namespaces: [{ binding: 'TEST' }] } },
  }))
  for (const dir of ['jobs', 'duplicate', 'node_modules/pkg', '.wrangler/tmp', 'dist', 'broken']) {
    await mkdir(join(apps, dir), { recursive: true })
    await writeFile(join(apps, dir, 'wrangler.jsonc'), dir === 'broken' ? '{"private-value":' : JSON.stringify({
      name: 'jobs', d1_databases: db(dir), durable_objects: { bindings: [{ name: 'COUNTER', script_name: 'web', class_name: 'Counter' }] },
    }))
  }
  await symlink(apps, join(cwd, 'loop'), 'junction')
  await writeFile(join(apps, 'cloudflare.config.ts'), 'throw Error("must not execute")')
  const before = await readdir(cwd)
  const report = await doctor('--workspace', '..')
  expect(report.status).toBe('review')
  expect(report.workspace.projects.map(p => p.worker)).toEqual(['jobs', 'jobs', 'web'])
  expect(report.workspace.projects.map(p => p.references)).toEqual([['web'], ['web'], ['jobs']])
  expect(report.workspace.projects.every(p => p.bindings.some(b => b.name === 'DB'))).toBe(true)
  expect(report.workspace.duplicateWorkers).toEqual(['jobs'])
  expect(report.workspace.sharedBindings).toContain('DB')
  expect(report.hints.map(h => h.code)).toEqual(expect.arrayContaining(['INVALID_CONFIG', 'DYNAMIC_CONFIG', 'SELECT_CONFIG']))
  expect(JSON.stringify(report)).not.toMatch(/PASSWORD|private-|node_modules|\.wrangler|\/Users\//)
  const selected = await doctor('--workspace', '..', '--env', 'test')
  expect(selected.workspace.projects).toHaveLength(1)
  expect(selected.workspace.projects[0]).toMatchObject({ worker: 'web-qa', bindings: [{ name: 'TEST' }] })
  expect(selected.hints.map(h => h.code)).toContain('ENV_NOT_FOUND')
  await expect(doctor('--workspace', '..', '--url', 'http://localhost:8787')).rejects.toMatchObject({ code: 1 })
  expect(await readdir(cwd)).toEqual(before)
})

test('named attach rejects unknown environments, account conflicts and remote storage before writing a sidecar', async () => {
  await writeFile(join(cwd, 'wrangler.json'), JSON.stringify({
    name: 'app', env: { live: { r2_buckets: [{ binding: 'FILES', remote: true }] }, other: { account_id: 'other' } },
  }))
  for (const [name, reason] of [['missing', 'does not exist'], ['constructor', 'does not exist'], ['live', 'local bindings only'], ['other', 'disagree']]) {
    const failure = await run(process.execPath, [cli, 'attach', '--env', name, '--no-open'], {
      cwd, timeout: 5000, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: 'fixture', npm_config_offline: 'true' },
    }).catch(error => error)
    expect(failure.code).toBe(1)
    expect(failure.stdout).toContain(reason)
  }
  expect(await readdir(cwd)).toEqual(['wrangler.json'])
})

test('only reads a selected self Worker from the registry; never imports TypeScript or follows redirects', async () => {
  await writeFile(join(cwd, 'cloudflare.config.ts'), 'throw Error("must not execute")')
  const config = await doctor('cloudflare.config.ts')
  expect(config.hints.map(h => h.code)).toContain('DYNAMIC_CONFIG')
  expect(config.state.path).toBe('.cloudflare/state')
  const paths = []
  let redirect = false
  const server = createServer((req, res) => {
    paths.push(`${req.method} ${req.url}`)
    if (redirect) return res.writeHead(302, { Location: '/elsewhere' }).end()
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ result: [
      { isSelf: false, name: 'peer' },
      { isSelf: true, name: 'web', bindings: { d1: [{ bindingName: 'DB', id: 'hidden' }] } },
      { isSelf: true, name: 'jobs' },
    ] }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const url = `http://127.0.0.1:${server.address().port}`
    expect((await doctor('--url', url)).live).toBeNull()
    expect((await doctor('--url', url, '--worker', 'peer')).live).toBeNull()
    const report = await doctor('--url', url, '--worker', 'web')
    expect(report.live).toEqual({ name: 'web', bindings: [{ type: 'd1', name: 'DB' }] })
    redirect = true
    await expect(doctor('--url', url)).rejects.toMatchObject({ code: 1 })
    await expect(doctor('--url', 'https://example.invalid')).rejects.toMatchObject({ code: 1 })
    expect(paths).toEqual(Array(4).fill('GET /cdn-cgi/local/explorer/api/local/workers'))
    expect(await readdir(cwd)).toEqual(['cloudflare.config.ts'])
  } finally {
    server.close()
  }
})
