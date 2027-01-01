import { existsSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { findWranglerConfig, parseWranglerConfig, type WranglerConfig } from 'localflare-core'

interface DoctorOptions {
  env?: string
  persistTo?: string
  url?: string
  worker?: string
}

type Hint = { code: string; message: string }
type Binding = { name: string; type: string; target: 'local-default' | 'remote' | 'remote-only' | 'unknown' }

function isDirectory(path: string) {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false
}

function inventory(config: WranglerConfig) {
  const bindings: Binding[] = []
  function add(type: string, item: { binding: string; remote?: boolean }) {
    bindings.push({ type, name: item.binding, target: item.remote ? 'remote' : 'local-default' })
  }
  for (const db of config.d1_databases ?? []) add('d1', db)
  for (const kv of config.kv_namespaces ?? []) add('kv', kv)
  for (const bucket of config.r2_buckets ?? []) add('r2', bucket)
  for (const producer of config.queues?.producers ?? []) add('queue', producer)
  for (const workflow of config.workflows ?? []) add('workflow', workflow)
  for (const object of config.durable_objects?.bindings ?? []) {
    bindings.push({ name: object.name, type: 'do', target: object.script_name ? 'unknown' : 'local-default' })
  }
  if (config.ai) bindings.push({ name: config.ai.binding, type: 'ai', target: 'remote-only' })
  for (const index of config.vectorize ?? []) {
    bindings.push({ name: index.binding, type: 'vectorize', target: 'remote-only' })
  }
  return bindings
}

interface ExplorerWorker {
  name: string
  isSelf: boolean
  bindings?: Record<string, { bindingName: string }[]>
}

function otherStateRoot(root: string): string | undefined {
  for (let dir = root; ; dir = dirname(dir)) {
    for (const folder of ['.wrangler', '.cloudflare']) {
      if (dir === root && folder === '.wrangler') continue
      const candidate = join(dir, folder, 'state')
      if (isDirectory(candidate)) return candidate
    }
    if (dir === dirname(dir) || existsSync(join(dir, '.git')) || existsSync(join(dir, 'pnpm-workspace.yaml'))) return
  }
}

async function liveWorker(input: string, requested: string | undefined, hints: Hint[]) {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new Error('Supply a loopback dev server origin, for example http://localhost:5173.')
  }
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Only a local HTTP dev server origin is supported, without credentials, paths or query parameters.')
  }
  // The registry includes unrelated peers. Never fall back to one by name.
  const response = await fetch(new URL('/cdn-cgi/local/explorer/api/local/workers', url), {
    redirect: 'error', signal: AbortSignal.timeout(3000),
  }).catch(() => null)
  if (!response?.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The dev server did not return a Local Explorer registry. Check its port and runtime version.')
  }
  const data = await response.json().catch(() => ({})) as { result?: ExplorerWorker[] }
  if (!Array.isArray(data?.result) || data.result.some(worker => typeof worker?.name !== 'string')) {
    throw new Error('Unexpected Local Explorer registry response.')
  }
  const matches = data.result.filter(worker => worker.isSelf === true && (!requested || worker.name === requested))
  if (matches.length !== 1) {
    hints.push({ code: 'WORKER_SELECTION', message: 'Could not identify a single local Worker. Check --url and select the exact name with --worker.' })
    return null
  }
  const worker = matches[0]
  const bindings = Object.entries(worker.bindings ?? {}).flatMap(([type, entries]) =>
    Array.isArray(entries) ? entries.filter(entry => typeof entry?.bindingName === 'string')
      .map(entry => ({ type, name: entry.bindingName })) : [])
  return { name: worker.name, bindings }
}

export async function diagnose(configPath: string | undefined, options: DoctorOptions) {
  const cwd = process.cwd()
  const explicit = configPath ? resolve(configPath) : null
  const root = explicit ? dirname(explicit) : cwd
  const typed = existsSync(join(root, 'cloudflare.config.ts'))
  const typedOnly = explicit === join(root, 'cloudflare.config.ts')
  const file = typedOnly ? null : explicit ?? findWranglerConfig(root)
  const hints: Hint[] = []
  let raw: WranglerConfig = {}
  if (file) {
    try {
      raw = parseWranglerConfig(file)
    } catch {
      // Parser messages can contain complete lines from the configuration.
      throw new Error('Cannot read the Wrangler configuration. Check the path and syntax.')
    }
  } else if (!typed && !options.url) {
    throw new Error('No Worker configuration found. Run from a Worker package, pass a Wrangler file or supply --url.')
  }
  if (typed && (!explicit || typedOnly)) {
    hints.push({ code: 'DYNAMIC_CONFIG', message: 'cloudflare.config.ts was not executed. Use --url with the running server to see advertised binding names.' })
  }
  if (options.env && !Object.hasOwn(raw?.env ?? {}, options.env)) {
    throw new Error('The specified Wrangler environment does not exist.')
  }
  const selected = options.env ? raw.env?.[options.env] : raw
  if (options.worker && !options.url) throw new Error('Use --worker with --url to choose a running Worker.')
  let bindings: Binding[]
  try {
    if (!selected || typeof selected !== 'object' || Array.isArray(selected)) throw new Error()
    bindings = inventory(selected)
    if ([raw.name, selected.name].some(name => name !== undefined && typeof name !== 'string')
      || bindings.some(binding => typeof binding.name !== 'string' || !binding.name)) throw new Error()
  } catch {
    throw new Error('Invalid Worker configuration. Check the Worker name and binding definitions.')
  }
  const expectedWorker = selected.name ?? (raw.name && options.env ? `${raw.name}-${options.env}` : raw.name)
  if (bindings.some(binding => binding.target === 'remote-only')) {
    hints.push({ code: 'REMOTE_ONLY', message: 'Workers AI and Vectorize have no local simulation. Mock them for offline tests; real calls may incur charges.' })
  }
  if (bindings.some(binding => binding.target === 'remote' || binding.target === 'unknown')) {
    hints.push({ code: 'CHECK_TARGET', message: 'A binding is remote or belongs to another Worker. Verify its destination before reading or writing.' })
  }
  const account = selected.account_id ?? raw.account_id
  if (account && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_ACCOUNT_ID !== account) {
    hints.push({ code: 'ACCOUNT_CONFLICT', message: 'CLOUDFLARE_ACCOUNT_ID and the configured account disagree. Confirm the intended account.' })
  }
  const state = options.persistTo ? resolve(options.persistTo) : join(root, !file && typed ? '.cloudflare' : '.wrangler', 'state')
  const alternative = !options.persistTo && file ? otherStateRoot(root) : undefined
  if (alternative) {
    hints.push({ code: 'MULTIPLE_ROOTS', message: `Also found ${relative(cwd, alternative)}. Compare the app and migration paths before setting --persist-to.` })
  }
  const stateExists = isDirectory(state)
  if (!stateExists) hints.push({ code: 'STATE_NOT_FOUND', message: 'The expected state directory does not exist. Check custom persistence settings or start the app first.' })
  const live = options.url ? await liveWorker(options.url, options.worker ?? expectedWorker, hints) : null
  if (live && expectedWorker && live.name !== expectedWorker) {
    hints.push({ code: 'WORKER_MISMATCH', message: 'The selected running Worker does not match the declared Worker.' })
  }
  if (live) {
    const missing = bindings.filter(b => ['d1', 'kv', 'r2', 'do', 'workflow'].includes(b.type)
      && !live.bindings.some(item => item.name === b.name && item.type === (b.type === 'workflow' ? 'workflows' : b.type)))
    if (missing.length) hints.push({ code: 'BINDINGS_DIFFER', message: `Not advertised on this Worker: ${missing.map(b => b.name).join(', ')}.` })
  }
  return {
    schemaVersion: 1, status: hints.length ? 'review' : 'ok',
    config: file ? relative(cwd, file) : typed ? relative(cwd, join(root, 'cloudflare.config.ts')) : null,
    worker: expectedWorker ?? null, environment: options.env ?? null,
    state: { path: relative(cwd, state) || '.', source: options.persistTo ? 'explicit' : 'default', exists: stateExists, alternative: alternative && relative(cwd, alternative) },
    bindings, live, hints,
  }
}
