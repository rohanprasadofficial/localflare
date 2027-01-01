# Localflare Studio

The browser interface for [Localflare](https://localflare.dev). Inspect a Worker's bindings, follow requests, and check what your local tests changed.

[Open Studio](https://studio.localflare.dev) · [Docs](https://localflare.dev/docs) · [CLI](https://www.npmjs.com/package/localflare)

## Open a local project

Run `npx localflare` in a Wrangler project and use the Studio URL printed by the CLI. If the app is already running, see [attach mode](https://localflare.dev/docs/cli-attach-mode).

For development, run `pnpm playground` from the repository root. Wait for `Playground ready` and open `http://127.0.0.1:5175`. Run `pnpm -s playground:check` in another terminal to exercise the local bindings. The playground uses disposable Worker state and mock analytics, not your cloud account.

## Features

### D1 Database Explorer

**Data Browser**
- Paginated table data with customizable page sizes (25, 50, 100, 250)
- Resizable columns with drag handles (max 400px width)
- Column visibility toggle - show/hide columns
- Global search across all columns
- Column-level filtering with operators:
  - Equals / Not equals
  - Contains / Starts with
  - Is null / Is not null
- Sorting modes:
  - Client-side sorting (current page only)
  - Server-side sorting via ORDER BY (sort all data)
- Inline cell editing with auto-save
- Row actions: Edit (dialog), Copy as JSON, Delete
- Bulk row selection and bulk delete
- Add new row via form dialog
- **Generate Dummy Data** - Insert 1-100 rows of realistic fake data using Faker.js
  - Supports all SQLite/D1 types: INTEGER, REAL, TEXT, DATE, DATETIME, TIMESTAMP, TIME, BOOLEAN, NUMERIC, DECIMAL, BLOB
  - Auto-skips auto-increment primary keys

**SQL Query Editor**
- Syntax highlighting with CodeMirror
- SQL autocomplete for table names, column names, and keywords
- Execute with keyboard shortcut (Cmd/Ctrl + Enter)
- Results displayed in table format
- Query history with re-run capability (stored in localStorage)

**Schema Viewer**
- View table structure with columns
- Column types, primary key indicators
- Row count per table

### KV Browser
- View all key-value pairs
- Edit values with JSON support
- Bulk delete operations
- Search and filter keys

### R2 File Manager
- Browse objects in buckets
- Upload and download files
- View object metadata
- Delete objects

### Queue Inspector
- Inspect producer and consumer configuration
- Send a test message and verify the consumer's output separately

### Durable Objects
- List all DO namespaces
- Open an instance by name and revisit IDs opened during the session
- Send requests to routes implemented by your object

### Network and Tail Logs
- Inspect requests proxied through the Localflare API
- Review recent log entries and follow incoming events

## Tech Stack

- **React 19** - Latest React with concurrent features
- **TypeScript** - Full type safety
- **Tailwind CSS 4** - Modern utility-first CSS
- **Radix UI** - Accessible component primitives
- **TanStack Query** - Powerful data fetching
- **TanStack Table** - Flexible table component
- **Vite** - Fast build tooling

## Related Packages

| Package | Description |
|---------|-------------|
| [`localflare`](https://www.npmjs.com/package/localflare) | CLI tool (main package) |
| [`localflare-core`](https://www.npmjs.com/package/localflare-core) | Config parser and utilities |
| [`localflare-api`](https://www.npmjs.com/package/localflare-api) | Dashboard API worker |

## License

MIT
