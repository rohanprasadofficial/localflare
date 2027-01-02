import { createServer } from 'node:net'
import type { WranglerConfig } from 'localflare-core'

export function launchHint(config: WranglerConfig) {
  if (config.pages_build_output_dir) {
    return {
      code: 'PAGES_ATTACH',
      message: 'Start Pages with wrangler pages dev, then run localflare attach in a second terminal. Keep the app on its Pages URL and match --persist-to.',
    }
  }
  if (config.assets && !config.assets.directory) {
    return {
      code: 'ASSETS_DIRECTORY',
      message: 'Direct launch needs assets.directory. If Vite manages the assets, start the project dev server and run localflare attach in a second terminal. Keep using the Vite URL.',
    }
  }
}

// Check for a listener without sending any traffic to another local project.
function inUse(port: number, host: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') resolve(true)
      else if (host === '::1' && (error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT')) resolve(false)
      else reject(error)
    })
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(false)))
  })
}

export async function pagesAttachPort(requested?: number) {
  // Wrangler Pages and the Localflare sidecar both default to 8788.
  const choices = requested === undefined ? [8788, 8789] : [requested]
  for (const port of choices) {
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Choose a port between 1 and 65535.')
    if (!(await inUse(port, '127.0.0.1')) && !(await inUse(port, '::1'))) return port
  }
  throw new Error(`Already in use: ${choices.join(', ')}. Keep Pages running and choose a free port with localflare attach --port <port>.`)
}
