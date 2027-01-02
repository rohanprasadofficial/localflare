# Localflare CLI

**Local development and testing for Cloudflare Workers.**

Start a Worker and inspect its bindings in [Localflare Studio](https://studio.localflare.dev), or attach alongside an existing local dev server.

[Website](https://localflare.dev) · [Docs](https://localflare.dev/docs) · [GitHub](https://github.com/rohanprasadofficial/localflare) · [Agent guide](https://github.com/rohanprasadofficial/localflare/blob/main/www/public/llms.txt)

## Quick start

From a Worker project with `wrangler.toml`, `wrangler.json` or `wrangler.jsonc`:

```sh
npx localflare
```

The CLI starts Wrangler, runs the Localflare API alongside your Worker, and opens Studio. Your app and API share port `8787` by default. Use the printed Studio URL if you change the port.

To install the CLI globally, run `npm install -g localflare` or `pnpm add -g localflare`. You can then use `localflare` directly.

## Attach mode

If your framework already runs a Wrangler-compatible dev server, keep it running and use a second terminal:

```sh
npx localflare attach
```

The API starts separately, normally on port `8788`. D1, KV and R2 must use the same persistence directory as the app. Sharing disk state doesn't guarantee shared request traffic or queue consumers.

### Vite and Cloudflare Pages

- **Cloudflare Vite plugin:** run the project's dev script and keep using the Vite URL for pages, assets and hot updates. Use `localflare attach` in another terminal. For direct Worker launch, `assets.directory` must point at an existing build; the CLI never builds or serves Vite source on your behalf.
- **Hono on Pages:** start `wrangler pages dev` in the package with `pages_build_output_dir` and a built Pages app. In a monorepo, check that the nearest `package.json` belongs to the Pages app if bindings are missing before attach. Use `localflare attach --port 8789` if Pages owns `8788`. With this config and no explicit port, Localflare tries `8789` if `8788` is occupied. An explicit port is never silently changed. If both ports are busy, choose another free one.

Open the **app** on the original development server, not the attach API port. Open **Studio** with the exact printed `?port=`. Localflare reads binding declarations from the Wrangler file, not `vite.config.ts`, dashboard-only settings or command-line `--kv` arguments.

```sh
# Example: from apps/web when the app uses the workspace root
npx localflare attach --persist-to ../../.wrangler/state
```

For a named environment, start the app with that environment in its own terminal. If `localflare attach --help` lists `--env`, run `localflare attach --env staging --no-open` with the same persistence directory. Named attach uses only that environment's bindings and variables. It rejects unknown environments, conflicting account selections and remote sidecar bindings before writing configuration. It does not start the app.

Do not use `localflare -- --env staging` to select application bindings: Wrangler passthrough applies to the primary sidecar, not reliably to the secondary Worker.

## Options

```text
localflare [configPath] [options] [-- wrangler-options]
localflare attach [configPath] [options]
```

| Option | Purpose |
| --- | --- |
| `-p, --port <number>` | App port in default mode or API port in attach mode. |
| `--persist-to <path>` | Override `.wrangler/state`. Relative paths start at the working directory. |
| `-e, --env <name>` | In attach mode, select the running app's local Wrangler environment. |
| `--no-open` | Print the Studio URL without opening the browser. |
| `--dev` | Use a separately running Studio dev server on `localhost:5174`. |
| `-v, --verbose` | Show additional Wrangler output in default mode. |
| `--no-tui` | Use plain output in default mode. |
| `-h, --help` | Show command help. |

## Diagnose a project

```sh
localflare doctor --json
localflare doctor --workspace ./apps --json
localflare doctor ./apps/web/wrangler.jsonc --env test --persist-to .wrangler/state
localflare doctor --url http://localhost:5173 --worker web --json
```

`doctor` reads configuration without starting Wrangler, writing a shadow file, running TypeScript or opening `.dev.vars`. It reports the expected persistence path, account conflicts and supported bindings, including remote-only Workers AI and Vectorize. Use `--env` for a specific Wrangler environment. The selected environment's bindings replace top-level bindings.

`PAGES_ATTACH` means Pages owns the app server. `ASSETS_DIRECTORY` means the source config declares assets without a directory. Check whether Vite provides the directory, or fix the path in a standalone Worker. `ASSETS_NOT_BUILT` means the configured directory was not found relative to the Wrangler file. These hints are not instructions to run an untrusted dev script.

`--workspace <directory>` is a separate, read-only inventory. It searches below an explicit root, skipping links, hidden directories, dependencies and build output. Each project retains its own relative config path, Worker, binding names and referenced Workers. Duplicate names and repeated bindings are reported, never merged. With `--env`, projects missing that environment are skipped with a hint. The result always requires review: select a specific config before attaching.

With `--url`, the CLI requests **only** the supplied loopback server's [Local Explorer](https://developers.cloudflare.com/workers/local-development/local-explorer/) Worker registry. It ignores peer projects and does not follow redirects. This requires Wrangler 4.118.0+ or Cloudflare Vite plugin 1.50.0+, including when launched by `cf dev`. Static checks do not need a running server.

`--json` prints one report (`schemaVersion: 1`). `review` means inspect the hints, `error` exits nonzero, and `ok` means no issue was detected by these checks. The CLI cannot prove a running app's exact persistence path or guarantee that all network requests are local. Do not use `ok` as permission to make changes.

### When Wrangler fails to start

Run `localflare doctor --json` from the Worker package. `ENTRYPOINT_NOT_FOUND` means the file named by `main` was missing relative to the Wrangler file. The check skips projects with a custom build command and never runs the build.

If launch exits, look for the first Wrangler error. `PORT_IN_USE`, `BUILD_FAILED` and `WORKER_EXCEPTION` identify common startup failures. For a trusted project, `localflare --no-tui --no-open -- --local` leaves errors in the terminal. Do not share raw logs or variable values.

Launch passes two configs to Wrangler. Some versions log `configPath.endsWith is not a function` while disabling metrics even when the app starts successfully. If the app works with its own dev command, leave it running and use `localflare attach` from a second terminal. Check a real app route as well as the Localflare health endpoint. Do not use `ok` as permission to make changes.

## Local checks with an agent

For a standard Wrangler project without a running server:

```sh
npx localflare --no-open --no-tui -- --local
```

Pass Localflare options **before** `--`. In default mode, the remaining arguments go to Wrangler. `--local` disables remote binding connections, not outbound requests from your code. Review targets before sending requests or changing data.

Verify that `/__localflare/health` on the printed port returns JSON. Check the Worker name and binding names before running the project's local smoke test. Don't share raw binding responses or secrets with an agent.

For a disposable example, try the [repository playground](https://github.com/rohanprasadofficial/localflare#development). If your project uses only `cloudflare.config.ts`, use [Local Explorer](https://developers.cloudflare.com/workers/local-development/local-explorer/) with `cf dev` instead.

## License

[MIT](https://github.com/rohanprasadofficial/localflare/blob/main/LICENSE)
