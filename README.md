<div align="center">
  <a href="https://localflare.dev"><img src="www/public/favicon.svg" width="64" height="64" alt="" /></a>
  <h1>Localflare</h1>
  <a href="https://github.com/rohanprasadofficial/localflare/actions/workflows/studio-compat.yml"><img src="https://github.com/rohanprasadofficial/localflare/actions/workflows/studio-compat.yml/badge.svg?branch=main" alt="Studio compatibility CI" /></a>
  <p><strong>Local development and testing for Cloudflare Workers.</strong></p>
  <p>
    <a href="https://localflare.dev">Website</a> ·
    <a href="https://localflare.dev/docs">Docs</a> ·
    <a href="https://studio.localflare.dev">Studio</a> ·
    <a href="https://www.npmjs.com/package/localflare">npm</a> ·
    <a href="www/public/llms.txt">Agent guide</a> ·
    <a href="LICENSE">MIT</a>
  </p>
</div>

Run your Worker locally and see what it did. Open **Localflare Studio** to inspect a D1 row, check a cached value, preview an R2 file, or follow a request through your app. Your coding agent can check the same local session from the terminal.

**[Start with an agent](#start-with-an-agent)** · **[Run it yourself](#quick-start)** · **[Try the sample project](#development)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="www/public/studio-dark.png" />
  <img src="www/public/dashboard.png" width="1350" alt="Localflare Studio showing the sample Worker, its D1 database, KV namespaces, R2 buckets, Durable Object and queue." />
</picture>

## Start with an agent

Open a trusted Worker project in your coding agent and give it this prompt:

```text
Set up Localflare for this Worker. Check the Wrangler configuration and
local state directory first. Stop if the target is unclear or remote.

Start npx localflare --no-open --no-tui -- --local, or use
npx localflare attach --no-open alongside my running dev server.
Match the app's persistence directory. Verify the local API and binding
names, then run an existing safe local smoke test if available.

Share the Studio URL and what passed, failed or was skipped. Leave the
server running. Do not deploy, read secrets or change application data.
```

The [agent guide](www/public/llms.txt) explains how to choose a mode, verify the target and distinguish a working connection from a passing application test. No MCP server is required.

**Headless discovery (0.6.0+):** run `npx localflare doctor --json` before launch. Then check `GET /__localflare/health` on the printed loopback port. If the `X-Localflare-Agent` header is `/__localflare/agent`, GET that exact path on the same origin. Its versioned JSON describes the Worker, launch or attach mode, and binding names with inspection paths. It omits variables and resource IDs. Discovery does not authorize data access or verify remote targets. On older versions, follow the legacy checks in the agent guide.

## Quick start

From the directory containing `wrangler.toml`, `wrangler.json` or `wrangler.jsonc`, run:

```sh
npx localflare
```

Localflare starts your app and a small API Worker in the same Wrangler process. By default your app is at `http://localhost:8787`. Open the **Studio URL printed by the CLI** so the browser connects to the right port. Stop with `Ctrl+C`.

Use an active Node.js LTS version supported by your project's Wrangler. If you only have `cloudflare.config.ts`, use Cloudflare's [Local Explorer](https://developers.cloudflare.com/workers/local-development/local-explorer/) with `cf dev`. Localflare does not read that configuration yet.

### Already running a dev server?

Keep it running. In a second terminal, from the Worker package, run:

```sh
npx localflare attach
```

Attach starts the Localflare API separately without restarting your app. Keep using the app's original URL and open the Studio link printed by Localflare. The API defaults to `8788`. In Pages projects, Localflare 0.7.0+ tries `8789` if `8788` is busy. An explicit `npx localflare attach --port 8789` also works with 0.6.0.

With the Cloudflare Vite plugin, keep Vite running for hot updates. Use direct launch for a Worker with an existing `assets.directory`, not a Vite config where the plugin supplies that directory at build time.

Attach shares **persisted storage**, not necessarily live requests or in-memory queues. If your app uses a custom state directory, point both tools at the same location. For example, from `apps/web`:

```sh
npx localflare attach --persist-to ../../.wrangler/state
```

> [!IMPORTANT]
> A locally running Worker can still access remote bindings or external services. Check the project, bindings and environment before editing data. Cloud Mode is separate and can affect live resources.

## Features

| Studio view | What to try |
| --- | --- |
| D1 | Browse tables, edit rows, run SQL, inspect schemas and generate test data. |
| KV | Filter keys by prefix, inspect metadata and edit values. |
| R2 | Browse nested objects, preview files and upload or download content. |
| Durable Objects | Open a known instance and send requests to routes implemented by your class. |
| Queues | Send a test message. Verify processing in consumer logs or the resulting data. |
| Network and Tail Logs | Inspect proxied requests, responses, timings and recent log entries. |
| Analytics | Explore the sample dashboard with mock data or configure a separate data source. |

## Development

### Try the sample project

No Worker of your own? The playground starts the real Studio and a local Worker with disposable fixtures. It does not require a Cloudflare account.

```sh
git clone https://github.com/rohanprasadofficial/localflare.git
cd localflare
pnpm install --frozen-lockfile
pnpm playground
```

Wait for `Playground ready`, then open [Studio on port 5175](http://127.0.0.1:5175). The sample Worker runs on `127.0.0.1:8799`. Leave the launcher running and use a second terminal at the repository root:

```sh
pnpm -s playground:check
```

The command prints JSON and exits nonzero on failure. It checks D1, KV, R2, Durable Objects, Queues, Network and Tail Logs. It intentionally requests a missing user to exercise error reporting. Analytics and Workers AI use mock data; these checks do **not** exercise a cloud account.

In the playground overview, try **Workers AI** to see chat, streaming text, tool calls and 384-dimensional embeddings. Test failure handling with a `429`, a `504`, missing tool arguments or an interrupted stream. These are fixed response shapes, not local inference. For a project-level preflight, see [the CLI diagnostics guide](packages/cli/README.md#diagnose-a-project).

**Follow a message through the playground:** send a message to `TASKS` in Studio. Open **D1 → DB → SQL Query** and run:

```sql
SELECT payload, received_at
FROM queue_receipts
ORDER BY received_at DESC
LIMIT 10;
```

The row confirms that the consumer processed the message, not just that the producer accepted it. Stop with `Ctrl+C`. Each new launch starts with fresh Worker storage. Studio preferences remain in your browser.

## Usage

| Goal | Command |
| --- | --- |
| Pick a specific config | `npx localflare ./apps/api/wrangler.jsonc` |
| Change the app port | `npx localflare --port 9000` |
| Change the attach API port | `npx localflare attach --port 9000` |
| Keep the browser closed | `npx localflare --no-open` |
| Use plain terminal output | `npx localflare --no-tui` |
| Forward flags to Wrangler in default mode | `npx localflare -- --local` |
| See all CLI options | `npx localflare --help` |

### How it works

The CLI generates a sidecar configuration in `.localflare/` and may add that directory to `.gitignore`. No application SDK is required. In default mode, the sidecar handles `/__localflare/*` and forwards other requests to your Worker. In attach mode, your existing dev server continues to handle application requests.

### Browser troubleshooting

Hosted Studio connects from `studio.localflare.dev` to your local API. If the connection fails, check the printed port, confirm that the CLI is still running, and review the browser's local network permission for Studio. See the [browser guide](https://localflare.dev/docs/browser-issues) for details.

## Packages

| Project | Purpose |
| --- | --- |
| [Localflare CLI](packages/cli) | Start a Worker or attach to an existing development setup. |
| [Localflare Core](packages/core) | Parse Wrangler configuration and discover bindings. |
| [Localflare API](packages/api) | Expose local bindings through the sidecar Worker. |
| [Localflare Studio](packages/dashboard) | Inspect local data and requests in the browser. |
| [Sample Worker](demo-app) | Seed fixtures and check behavior end to end. |
| [Website and docs](www) | Maintain the project site and agent instructions. |

## Contributing

Read the [contributing guide](CONTRIBUTING.md) for development and fixture conventions. For bugs, [open an issue](https://github.com/rohanprasadofficial/localflare/issues) with a minimal reproduction and no credentials or private data. For ideas, start a [discussion](https://github.com/rohanprasadofficial/localflare/discussions).

## Sponsorship

[Sponsor Localflare](https://github.com/sponsors/rohanprasadofficial) to support maintenance, compatibility testing and the hosted website and Studio.

## License

[MIT](LICENSE). Localflare is an independent open-source project, not an official Cloudflare product.
