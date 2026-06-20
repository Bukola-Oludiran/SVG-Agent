import { defineConfig, devices } from '@playwright/test'

// Browser-only verification for kinetic typography / stroke draw-on: that the emitted SMIL animation
// actually PLAYS in a real browser (the deterministic SVG-structure + codec coverage is in vitest).
// Run: `npm run e2e` (boots/reuses the vite dev server on :5190).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5190', headless: true },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run web:e2e',
    url: 'http://localhost:5190',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
