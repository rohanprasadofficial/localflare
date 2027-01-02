import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { NodeHtmlMarkdown } from 'node-html-markdown'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { createServer } from 'vite'

const output = resolve('dist/client')
const markdown = new NodeHtmlMarkdown({ ignore: ['button', 'svg'] })
const template = await readFile(resolve(output, 'index.html'), 'utf8')
const root = '<div id="root"></div>'
if (!template.includes(root)) throw new Error('Missing root in the client HTML template')

// Load the same TSX routes as the client, without starting a listener or a Worker.
const vite = await createServer({
  configFile: false,
  appType: 'custom',
  resolve: { alias: { '@': resolve('src') } },
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})

try {
  const { App } = await vite.ssrLoadModule('/src/App.tsx')
  const { pages } = await vite.ssrLoadModule('/src/components/wiki/sections.ts')
  await mkdir(resolve(output, 'docs'), { recursive: true })

  for (const location of ['/', '/docs', ...pages.map(page => `/docs/${page.id}`)]) {
    const markup = renderToString(createElement(StaticRouter, { location }, createElement(App)))
    // React 19 hoists the route's title ahead of the rendered fragment.
    const title = markup.match(/^<title>.*?<\/title>/)?.[0]
    if (!title) throw new Error(`Missing title for ${location}`)
    const html = template
      .replace(/<title>.*?<\/title>/, () => title)
      .replace(root, () => `<div id="root">${markup.slice(title.length)}</div>`)
    const file = location === '/' ? 'index.html' : `${location.slice(1)}.html`
    await writeFile(resolve(output, file), html)
    if (location !== '/') {
      const article = markup.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1]
      if (!article) throw new Error(`Missing article for ${location}`)
      const text = markdown.translate(article).trim()
      if (!text.startsWith('# ')) throw new Error(`Missing Markdown heading for ${location}`)
      await writeFile(resolve(output, `${location.slice(1)}.md`), `${text}\n`)
    }
  }
  console.log(`Prerendered home, /docs and ${pages.length} guides`)
} finally {
  await vite.close()
}
