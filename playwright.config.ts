import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 240000,
  expect: { timeout: 70000 },
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8000',
    channel: process.env.BROWSER_CHANNEL,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  reporter: 'list',
})
