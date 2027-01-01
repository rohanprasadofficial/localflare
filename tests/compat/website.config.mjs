import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: 'website.spec.mjs',
  outputDir: 'node_modules/.cache/website-results',
  use: {
    baseURL: 'http://127.0.0.1:4187',
    channel: process.env.PW_CHANNEL,
  },
  webServer: {
    command: 'pnpm --dir ../../www exec vite preview --host 127.0.0.1 --port 4187 --strictPort',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: false,
  },
})
