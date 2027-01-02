# Localflare website and docs

[Localflare](https://localflare.dev) is local development and testing infrastructure for Cloudflare Workers. This site includes the interactive Studio preview, project guides and [coding agent instructions](public/llms.txt). The [Studio application](../packages/dashboard) is deployed separately.

## Tech Stack

| Category | Technology |
|----------|------------|
| Frontend | React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Icons | Hugeicons |
| Build | Vite 7 |
| Deployment | Cloudflare Workers |

## Development

```bash
# From the repository root, enter the standalone site package
cd www
pnpm install --ignore-workspace --frozen-lockfile

# Start development server
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview
```

The site will be available at `http://localhost:5173`

## Deployment

From `www/`, run `pnpm build` before deploying. It builds the Worker and client, then prerenders the homepage, `/docs` and each guide in `src/components/wiki/sections.ts` as HTML. Running `vite build` alone skips this last step. Use `pnpm preview` to check direct HTTP requests and unknown routes; the development server uses an SPA fallback for live editing. Confirm the target account and Worker before publishing.

```bash
pnpm build
pnpm exec wrangler whoami
pnpm exec wrangler deploy --dry-run

# Publish the website only
pnpm deploy
```

The `localflare-www` Worker serves [localflare.dev](https://localflare.dev). This command does not publish Studio or any npm packages.

## Project Structure

```
www/
├── src/
│   ├── components/
│   │   ├── landing/       # Marketing landing page
│   │   ├── wiki/          # Documentation pages
│   │   └── ui/            # Base UI components
│   ├── pages/             # Page components
│   ├── lib/               # Utilities
│   ├── App.tsx            # Root component with routing
│   └── main.tsx           # Entry point
├── worker/                # Cloudflare Worker (static server)
├── public/                # Static assets
├── index.html             # HTML template
└── wrangler.json          # Cloudflare Workers configuration
```

## Pages

| Route | Description |
|-------|-------------|
| `/` | Marketing landing page |
| `/docs` | Documentation wiki |
| `/docs/:section` | Individual documentation sections |
| `/docs.md`, `/docs/:section.md` | Static Markdown exports for agents, generated from the same guide articles as the HTML |
| `/llms.txt` | Plain-text setup instructions for coding agents |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production |
| `pnpm preview` | Preview production build |
| `pnpm deploy` | Deploy to Cloudflare Workers |
| `pnpm lint` | Run ESLint |

## License

MIT
