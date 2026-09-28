import { defineConfig } from 'vite'
import { browserCompilerPlugin } from './browser-compiler-plugin'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

// Minimal vite config for the Playwright e2e harness (anim-e2e.html). The main web/vite.config.ts
// imports the full SvgAgent engine for its /api seam, which transitively pulls polygon-clipping (a
// CJS module whose named exports don't resolve when vite evaluates the config under Node-ESM). The
// e2e harness only needs to serve + bundle the page (compileToSvg in the BROWSER, where vite's dep
// optimizer handles the CJS interop), so this config drops the engine import + the /api plugin.
const here = dirname(fileURLToPath(import.meta.url))
export default defineConfig({
  plugins: [browserCompilerPlugin()],
  root: here,
  resolve: { alias: { '@': resolve(here, '../src') } },
  server: { port: 5190 },
})
