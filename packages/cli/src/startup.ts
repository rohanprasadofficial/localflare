import { stripVTControlCharacters } from 'node:util'

export const missingEntry = {
  code: 'ENTRYPOINT_NOT_FOUND',
  message: 'Check the main entry relative to the Wrangler file, or build the app before launching.',
}

// Only retain a category for the exit summary. Wrangler output can include source and variables.
function startupFailure(line: string) {
  if (!line.includes('[ERROR]')) return
  if (/entry-point file .* was not found/i.test(line)) return missingEntry
  if (/Address already in use|EADDRINUSE/i.test(line)) {
    return { code: 'PORT_IN_USE', message: 'The address is already in use. Choose a free --port without stopping the existing app.' }
  }
  if (/Uncaught (?:\w*Error|exception)/i.test(line)) {
    return { code: 'WORKER_EXCEPTION', message: 'A Worker threw during startup. Check its module initialization and the first exception above.' }
  }
  if (/Build failed|Could not resolve/i.test(line)) {
    return { code: 'BUILD_FAILED', message: 'Check the app build, imports and dependencies with the project dev command.' }
  }
}

export function trackStartup() {
  let failure: ReturnType<typeof startupFailure>
  const partial = { stdout: '', stderr: '' }
  return {
    read(stream: keyof typeof partial, chunk: string) {
      const lines = (partial[stream] + chunk).split(/[\r\n]/)
      partial[stream] = lines.at(-1)!.slice(-1024)
      for (const line of lines) {
        const text = stripVTControlCharacters(line)
        failure ??= startupFailure(text)
        // A binding value can contain "Ready" before Wrangler attempts to listen.
        if (stream === 'stdout' && /^\s*(?:\[[^\]]+\]\s*)?(?:Ready on|Listening (?:on|at)) https?:\/\//i.test(text)) {
          partial.stdout = partial.stderr = ''
          return true
        }
      }
      return false
    },
    summary() {
      const hint = failure ?? {
        code: 'WRANGLER_STARTUP_FAILED',
        message: 'Check the first Wrangler error and run localflare doctor --json. A metrics debug message alone does not explain the exit.',
      }
      return `${hint.code}: ${hint.message}`
    },
  }
}
