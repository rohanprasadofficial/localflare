import { cac } from 'cac'
import pc from 'picocolors'
import spawn from 'cross-spawn'
import { findWranglerConfig, parseWranglerConfig, WRANGLER_CONFIG_FILES } from 'localflare-core'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname, join, relative } from 'node:path'
import open from 'open'
import { version } from '../package.json'
import { diagnose } from './doctor.js'
import { launchHint, pagesAttachPort } from './framework.js'
import { trackStartup } from './startup.js'
import { setupLocalflareDir, formatBindings } from './shadow-config.js'
import { startTui, type TuiInstance } from './tui/index.js'

const cli = cac('localflare')

// Parse raw args to extract passthrough args after '--'
// Usage: npx localflare [options] -- [wrangler options]
const rawArgs = process.argv.slice(2)
const dashDashIndex = rawArgs.indexOf('--')
const wranglerPassthrough = dashDashIndex >= 0 ? rawArgs.slice(dashDashIndex + 1) : []

function startWrangler(config: string, args: string[]) {
  // Yarn injects workspace binaries into PATH. npx cannot discover its PnP cache.
  const pnp = Boolean(process.versions.pnp)
  let command = pnp ? 'wrangler' : 'npx'
  let argv = pnp ? args : ['wrangler', ...args]
  if (process.platform === 'win32' && !pnp) {
    // Avoid resolving a relative .cmd shim from the Worker's working directory.
    try {
      const entry = createRequire(config).resolve('wrangler/bin/wrangler.js')
      command = process.execPath
      argv = [entry, ...args]
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'MODULE_NOT_FOUND' && code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error
    }
  }
  const child = spawn(command, argv, {
    cwd: dirname(config),
    stdio: ['inherit', 'pipe', 'pipe'],
  })
  child.on('error', error => console.error(`Could not start Wrangler: ${error.message}`))
  return child
}

cli
  .command('[configPath]', 'Start Localflare development server')
  .option('-p, --port <port>', 'Worker port', { default: 8787 })
  .option('-v, --verbose', 'Verbose output')
  .option('--dev', 'Open local dashboard (localhost:5174) instead of studio.localflare.dev')
  .option('--no-open', 'Do not open browser automatically')
  .option('--no-tui', 'Disable TUI, use simple console output')
  .option(
    '--persist-to <path>',
    'Persistence directory for D1/KV/R2 data (default: .wrangler/state)',
  )
  .action(async (configPath: string | undefined, options) => {
    console.log('')
    console.log(pc.bold(pc.yellow('  ◓ Localflare')))
    console.log(pc.dim('  Local development and testing for Cloudflare Workers'))
    console.log('')

    const workerPort = Number(options.port)

    // Find wrangler config (required)
    let resolvedConfig: string
    if (configPath) {
      resolvedConfig = resolve(configPath)
      if (!existsSync(resolvedConfig)) {
        console.log(pc.red(`  ✗ Could not find ${configPath}`))
        console.log(pc.dim(`    Make sure the file exists.`))
        console.log('')
        process.exit(1)
      }
    } else {
      const detectedConfig = findWranglerConfig(process.cwd())
      if (!detectedConfig) {
        console.log(pc.red(`  ✗ Could not find wrangler config file`))
        console.log(pc.dim(`    Looking for: ${WRANGLER_CONFIG_FILES.join(', ')}`))
        console.log(pc.dim(`    Make sure you're in a Cloudflare Worker project directory.`))
        console.log('')
        process.exit(1)
      }
      resolvedConfig = detectedConfig
    }

    console.log(pc.dim(`  👀 Detected: ${resolvedConfig}`))

    if (wranglerPassthrough.some(arg => /^(--env|-e)(=|$)/.test(arg))) {
      console.warn('Wrangler passthrough does not select sidecar bindings. For a named environment, start the app separately and use localflare attach --env <name>.')
    }

    try {
      const config = parseWranglerConfig(resolvedConfig)
      const hint = launchHint(config)
      if (hint) throw new Error(hint.message)
      const { shadowConfigPath, manifest } = setupLocalflareDir(resolvedConfig, config, true)

      // Display linked bindings
      const bindingLines = formatBindings(manifest)
      if (bindingLines.length > 0) {
        console.log(pc.dim(`  🔗 Linking bindings:`))
        for (const line of bindingLines) {
          console.log(pc.dim(line))
        }
      } else {
        console.log(pc.yellow(`  ⚠ No bindings found in the Wrangler configuration`))
      }

      console.log('')
      console.log(pc.dim(`  🚀 Starting Development Environment...`))
      console.log('')

      // Spawn wrangler dev with both configs
      // localflare-api is PRIMARY (first) - handles /__localflare/* and proxies rest to user's worker
      // user's worker is SECONDARY (second) - accessed via service binding
      // --persist-to ensures both workers share the same state directory
      const persistPath = options.persistTo
        ? resolve(options.persistTo)
        : join(dirname(resolvedConfig), '.wrangler', 'state')

      // Build wrangler args
      // Use passthrough args (after --) for any wrangler-specific options
      const wranglerArgs = [
        'dev',
        '-c', shadowConfigPath,  // Localflare API (primary - gets the port)
        '-c', resolvedConfig,    // User's worker (secondary - via service binding)
        '--persist-to', persistPath,
        '--port', String(workerPort),
        ...wranglerPassthrough,  // Pass through any args after '--'
      ]

      // Show passthrough args if any
      if (wranglerPassthrough.length > 0 && options.verbose) {
        console.log(pc.dim(`  📦 Wrangler args: ${wranglerPassthrough.join(' ')}`))
        console.log('')
      }

      const wranglerProcess = startWrangler(resolvedConfig, wranglerArgs)

      const startup = trackStartup()
      let started = false
      let tui: TuiInstance | null = null

      // Dashboard URL for browser and TUI
      const dashboardUrl = options.dev
        ? `http://localhost:5174?port=${workerPort}`
        : `https://studio.localflare.dev?port=${workerPort}`

      // Get worker name from manifest
      const workerName = manifest.name

      // Check if we have a proper TTY for TUI (ink requires raw mode)
      const isTTY = process.stdout.isTTY && process.stdin.isTTY
      const useTui = isTTY && options.tui !== false

      // Start TUI only if we have a TTY and --no-tui wasn't passed
      if (useTui) {
        tui = startTui({
          workerPort,
          dashboardUrl,
          workerName,
          onExit: () => {
            wranglerProcess.kill('SIGTERM')
          },
        })
      }

      // Process stdout
      wranglerProcess.stdout?.on('data', (data: Buffer) => {
        const output = data.toString()

        if (!started && startup.read('stdout', output)) {
          started = true

          if (tui) {
            tui.setStarted(true)
          } else {
            // Console fallback when no TUI
            console.log(pc.green('  ✓ Development environment is running!'))
            console.log('')
            console.log(`  ${pc.dim('YOUR APP:')}   ${pc.cyan(`http://localhost:${workerPort}`)}`)
            console.log(`  ${pc.dim('API:')}        ${pc.cyan(`http://localhost:${workerPort}/__localflare/*`)}`)
            console.log('')
            console.log(`  ${pc.dim('Open:')}       ${pc.cyan(dashboardUrl)}`)
            console.log('')
            console.log(pc.dim('  Press Ctrl+C to stop'))
            console.log('')
          }

          if (options.open !== false) {
            open(dashboardUrl)
          }
        }

        // Route output
        if (tui) {
          tui.addOutput(output)
        } else if (started) {
          // Console fallback: filter localflare noise
          const isLocalflareNoise =
            output.includes('/__localflare/') ||
            output.includes('localflare-api has access') ||
            output.includes('env.LOCALFLARE_MANIFEST') ||
            output.includes('env.USER_WORKER') ||
            output.includes('Reloading local server') ||
            (output.includes('Binding') && output.includes('Resource') && output.includes('Mode'))

          if (!isLocalflareNoise) {
            process.stdout.write(output)
          }
        } else if (options.verbose) {
          process.stdout.write(output)
        }
      })

      // Process stderr
      wranglerProcess.stderr?.on('data', (data: Buffer) => {
        const output = data.toString()
        if (!started) startup.read('stderr', output)
        if (tui) {
          tui.addOutput(output)
        } else if (options.verbose || output.includes('ERROR')) {
          process.stderr.write(pc.dim(output))
        }
      })

      // Handle wrangler exit
      wranglerProcess.on('close', (code) => {
        tui?.unmount()
        if (code !== 0 && code !== null) {
          console.log('')
          console.log(pc.red(`  ✗ Wrangler exited with code ${code}`))
          console.log('')
          if (!started) {
            console.log(pc.yellow(`  ${startup.summary()}`))
            console.log(pc.yellow(`  If the app works on its own, keep it running and use localflare attach in another terminal.`))
          } else {
            console.log(pc.yellow(`  💡 Tip: Try running 'wrangler dev' directly to debug`))
          }
          console.log('')
        }
        process.exit(code ?? 0)
      })

      // Handle shutdown
      const shutdown = () => {
        tui?.unmount()
        wranglerProcess.kill('SIGTERM')
      }

      process.on('SIGINT', shutdown)
      process.on('SIGTERM', shutdown)

    } catch (error) {
      console.log(pc.red(`  ✗ Failed to start Localflare`))
      console.log(pc.dim(`    ${error}`))
      console.log('')
      process.exit(1)
    }
  })

// Attach command - run localflare-api alongside an existing wrangler dev
cli
  .command('attach [configPath]', 'Run Localflare API alongside an existing wrangler dev server')
  .option('-e, --env <name>', 'Use the local bindings of this named Wrangler environment')
  .option('-p, --port <port>', 'Port for Localflare API (default: 8788, or 8789 if Pages occupies 8788)')
  .option('--dev', 'Open local dashboard (localhost:5174) instead of studio.localflare.dev')
  .option('--no-open', 'Do not open browser automatically')
  .option(
    '--persist-to <path>',
    'Persistence directory for D1/KV/R2 data (default: .wrangler/state)',
  )
  .action(async (configPath: string | undefined, options) => {
    console.log('')
    console.log(pc.bold(pc.yellow('  ◓ Localflare')))
    console.log(pc.dim('  Attach Mode - Run alongside existing wrangler dev'))
    console.log('')

    // Find wrangler config
    let resolvedConfig: string
    if (configPath) {
      resolvedConfig = resolve(configPath)
      if (!existsSync(resolvedConfig)) {
        console.log(pc.red(`  ✗ Could not find ${configPath}`))
        process.exit(1)
      }
    } else {
      const detectedConfig = findWranglerConfig(process.cwd())
      if (!detectedConfig) {
        console.log(pc.red(`  ✗ Could not find wrangler config file`))
        console.log(pc.dim(`    Looking for: ${WRANGLER_CONFIG_FILES.join(', ')}`))
        process.exit(1)
      }
      resolvedConfig = detectedConfig
    }

    console.log(pc.dim(`  👀 Detected: ${resolvedConfig}`))

    try {
      const config = parseWranglerConfig(resolvedConfig)
      const requested = options.port === undefined ? undefined : Number(options.port)
      const apiPort = config.pages_build_output_dir ? await pagesAttachPort(requested) : requested ?? 8788
      const { shadowConfigPath, manifest } = setupLocalflareDir(resolvedConfig, config, false, options.env)
      if (requested === undefined && apiPort !== 8788) {
        console.log(pc.yellow(`  Port 8788 is in use. Keeping Pages on its own URL and starting the API on ${apiPort}.`))
      }
      if (manifest.environment) console.log(pc.dim(`  Environment: ${manifest.environment} (${manifest.name})`))

      // Display bindings
      const bindingLines = formatBindings(manifest)
      if (bindingLines.length > 0) {
        console.log(pc.dim(`  🔗 Bindings:`))
        for (const line of bindingLines) {
          console.log(pc.dim(line))
        }
      }

      console.log('')
      console.log(pc.dim(`  🚀 Starting Localflare API on port ${apiPort}...`))
      console.log('')

      // --persist-to ensures both workers share the same state directory
      const persistPath = options.persistTo
        ? resolve(options.persistTo)
        : join(dirname(resolvedConfig), '.wrangler', 'state')

      const wranglerArgs = [
        'dev',
        '-c', shadowConfigPath,
        '--persist-to', persistPath,
        '--port', String(apiPort),
        ...(manifest.environment ? ['--local'] : []),
      ]

      const wranglerProcess = startWrangler(resolvedConfig, wranglerArgs)

      const startup = trackStartup()
      let started = false

      // Dashboard URL points to localflare-api port
      const dashboardUrl = options.dev
        ? `http://localhost:5174?port=${apiPort}`
        : `https://studio.localflare.dev?port=${apiPort}`

      wranglerProcess.stdout?.on('data', (data: Buffer) => {
        const output = data.toString()

        if (!started && startup.read('stdout', output)) {
          started = true
          console.log(pc.green('  ✓ Localflare API is running!'))
          console.log('')
          console.log(`  ${pc.dim('API:')}        ${pc.cyan(`http://localhost:${apiPort}/__localflare/*`)}`)
          console.log(`  ${pc.dim('Studio:')}  ${pc.cyan(dashboardUrl)}`)
          console.log('')
          console.log(pc.yellow('  📋 Your main worker should be running separately (wrangler dev, pnpm dev, etc.)'))
          console.log(pc.yellow(`     Verify your app also uses ${relative(process.cwd(), persistPath) || '.'} for D1/KV/R2.`))
          console.log('')
          console.log(pc.dim('  Press Ctrl+C to stop'))
          console.log('')

          if (options.open !== false) {
            open(dashboardUrl)
          }
        }
      })

      wranglerProcess.stderr?.on('data', (data: Buffer) => {
        const output = data.toString()
        if (!started) startup.read('stderr', output)
        // Only show errors, not info logs
        if (output.includes('ERROR') || output.includes('error')) {
          process.stderr.write(pc.red(output))
        }
      })

      wranglerProcess.on('close', (code) => {
        if (code !== 0 && code !== null) {
          console.log(pc.red(`  ✗ Localflare API exited with code ${code}`))
          if (!started) console.log(pc.yellow(`  ${startup.summary()}`))
        }
        process.exit(code ?? 0)
      })

      // Handle shutdown
      const shutdown = () => {
        wranglerProcess.kill('SIGTERM')
      }
      process.on('SIGINT', shutdown)
      process.on('SIGTERM', shutdown)

    } catch (error) {
      console.log(pc.red(`  ✗ Failed to start Localflare`))
      console.log(pc.dim(`    ${error}`))
      process.exit(1)
    }
  })

cli
  .command('doctor [configPath]', 'Inspect configuration, storage paths and remote binding risks without starting a Worker')
  .option('--json', 'Print structured diagnostics for coding agents')
  .option('--env <name>', 'Inspect a named Wrangler environment')
  .option('--persist-to <path>', 'Check a custom state directory')
  .option('--url <origin>', 'Check the Local Explorer registry of a running loopback server')
  .option('--worker <name>', 'Select a Worker on the supplied server')
  .option('--workspace <directory>', 'Inventory Wrangler projects without starting them or merging bindings')
  .action(async (configPath: string | undefined, options) => {
    try {
      const report = await diagnose(configPath, options)
      if (options.json) {
        console.log(JSON.stringify(report))
      } else {
        if (report.workspace) {
          console.log(`Localflare · ${report.status} · ${report.workspace.projects.length} projects`)
          for (const project of report.workspace.projects) {
            console.log(`  ${project.config} · ${project.worker ?? 'unresolved'} · ${project.bindings.map(b => b.name).join(', ')}`)
          }
        } else {
          console.log(`Localflare · ${report.status} · ${report.config ?? 'live session'}`)
          console.log(`Worker: ${report.worker ?? 'unknown'} · Expected state: ${report.state.path} (${report.state.source})`)
          for (const binding of report.bindings) console.log(`  ${binding.name} · ${binding.type} · ${binding.target}`)
          if (report.live) console.log(`Running: ${report.live.name} · ${report.live.bindings.map(b => b.name).join(', ')}`)
        }
        for (const hint of report.hints) console.log(`  ${hint.code}: ${hint.message}`)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not inspect this project.'
      if (options.json) console.log(JSON.stringify({ schemaVersion: 1, status: 'error', message }))
      else console.error(message)
      process.exitCode = 1
    }
  })

cli.help((sections) => {
  // Add examples section
  sections.push({
    title: 'Examples',
    body: `  # Basic usage (in a Cloudflare Worker project)
  $ localflare

  # Custom port
  $ localflare --port 9000

  # Attach mode: Run Localflare API separately (for custom dev workflows)
  # Terminal 1: Your dev server (wrangler dev, pnpm dev, opennext dev, etc.)
  # Terminal 2: localflare attach --port 8788
  $ localflare attach
  $ localflare attach --port 8788

  # Inspect expected storage and remote bindings without starting a Worker
  $ localflare doctor --json

  # Attach to a separately started local staging Worker
  $ localflare attach --env staging
  $ localflare doctor --workspace . --json

  # Combine localflare and wrangler options
  $ localflare --port 9000 --no-open -- --local`,
  })
  return sections
})
cli.version(version)

cli.parse()
