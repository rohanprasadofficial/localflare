import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: ['studio.spec.mjs', 'doctor.spec.mjs', 'cloud-mode.spec.mjs', 'framework.spec.mjs'],
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  outputDir: 'node_modules/.cache/results',
  use: {
    baseURL: 'http://localhost:5174',
    channel: process.env.PW_CHANNEL,
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'pnpm --filter localflare-dashboard exec vite preview --host localhost --port 5174 --strictPort',
    url: 'http://localhost:5174',
    reuseExistingServer: false,
  },
})
