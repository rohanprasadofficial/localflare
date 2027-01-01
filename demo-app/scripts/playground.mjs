import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import concurrently from 'concurrently'
import { parseWranglerConfig } from 'localflare-core'

const require = createRequire(import.meta.url)
mkdirSync('.wrangler', { recursive: true })
const state = mkdtempSync('.wrangler/playground-')

try {
  // CLI --var only reaches the primary Worker, not the demo behind the sidecar.
  const config = parseWranglerConfig('wrangler.toml')
  writeFileSync(`${state}/wrangler.json`, JSON.stringify({
    ...config, main: resolve(config.main), vars: { ...config.vars, LOCALFLARE_PLAYGROUND: '1' },
  }))
  execFileSync(process.execPath, [
    require.resolve('wrangler/bin/wrangler.js'), 'd1', 'migrations', 'apply', 'DB',
    '--local', '--persist-to', state,
  ], { stdio: ['ignore', 'inherit', 'inherit'] })

  const { result } = concurrently([
    {
      name: 'worker',
      command: `node ../packages/cli/dist/index.js ${state}/wrangler.json --port 8799 --persist-to ${state} --no-open --no-tui -- --local --ip 127.0.0.1`,
    },
    {
      name: 'studio',
      command: 'pnpm --filter localflare-dashboard dev --mode playground --host 127.0.0.1 --port 5175 --strictPort',
    },
    { name: 'fixtures', command: 'node scripts/check.mjs --seed' },
  ], { killOthersOn: ['failure'], successCondition: 'all' })
  await result.catch(() => { process.exitCode = 1 })
} finally {
  rmSync(state, { recursive: true, force: true })
}
