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

The API starts separately on port `8788`. D1, KV and R2 must use the same persistence directory as the app. Sharing disk state doesn't guarantee shared request traffic or queue consumers.

```sh
# Example: from apps/web when the app uses the workspace root
npx localflare attach --persist-to ../../.wrangler/state
```

## Options

```text
localflare [configPath] [options] [-- wrangler-options]
localflare attach [configPath] [options]
```

| Option | Purpose |
| --- | --- |
| `-p, --port <number>` | App port in default mode or API port in attach mode. |
| `--persist-to <path>` | Override `.wrangler/state`. Relative paths start at the working directory. |
| `--no-open` | Print the Studio URL without opening the browser. |
| `--dev` | Use a separately running Studio dev server on `localhost:5174`. |
| `-v, --verbose` | Show additional Wrangler output in default mode. |
| `--no-tui` | Use plain output in default mode. |
| `-h, --help` | Show command help. |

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
