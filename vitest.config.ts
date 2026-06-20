import { defineConfig } from 'vitest/config'

// Scope vitest to the unit suite (test/**/*.test.ts). Without this, vitest's default glob also picks
// up the Playwright browser specs (e2e/**/*.spec.ts), which use @playwright/test's runner and fail
// under vitest. The e2e specs run via `npm run e2e` (playwright) instead.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
  },
})
