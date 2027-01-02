import { expect } from '@playwright/test'
import { mkdir, symlink } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import concurrently from 'concurrently'

export const demo = fileURLToPath(new URL('../../demo-app/', import.meta.url))
export const fixtureParent = process.env.LOCALFLARE_TEST_PROJECTS ?? tmpdir()
export const workspace = process.env.LOCALFLARE_TEST_CLI ?? fileURLToPath(new URL('../../packages/cli/dist/index.js', import.meta.url))
export const wrangler = join(demo, 'node_modules/wrangler/bin/wrangler.js')

export async function linkFixtureDependencies(cwd) {
  // Packaged Windows CI provides a real npm install above the fixture.
  if (process.env.LOCALFLARE_TEST_PROJECTS) return
  const modules = join(cwd, 'node_modules')
  if (process.platform === 'win32') return symlink(join(demo, 'node_modules'), modules, 'junction')
  // pnpm shims can contain relative paths to the workspace's virtual store.
  await mkdir(join(modules, '.bin'), { recursive: true })
  await symlink(wrangler, join(modules, '.bin/wrangler'))
  for (const name of ['wrangler', 'hono', 'vite', '@cloudflare']) {
    await symlink(join(demo, 'node_modules', name), join(modules, name), 'dir')
  }
}

export async function freePort(preferred = 0) {
  const server = createServer()
  await new Promise((resolve, reject) => server.once('error', reject).listen(preferred, '127.0.0.1', resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}

export async function withServer(project, command, ready, use) {
  let output = ''
  const outputStream = new Writable({
    write(chunk, _, done) {
      output = (output + chunk).slice(-4000)
      done()
    },
  })
  const { commands: [worker], result } = concurrently([{
    command, cwd: project.cwd, env: project.env,
  }], { outputStream })
  const stopped = result.catch(() => {})
  try {
    await expect.poll(async () => {
      if (worker.state === 'exited' || worker.state === 'errored') throw Error('Process exited before readiness')
      return ready().catch(() => false)
    }, { timeout: 20_000 }).toBe(true).catch(error => {
      throw new Error(`${error.message}\nFixture startup output:\n${output}`)
    })
    await use(() => output)
  } finally {
    if (worker.state === 'started') worker.kill('SIGTERM')
    await stopped
  }
}
