import { test, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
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
