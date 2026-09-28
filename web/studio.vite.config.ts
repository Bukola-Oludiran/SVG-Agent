import { defineConfig } from 'vite'
import { browserCompilerPlugin } from './browser-compiler-plugin'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  plugins: [browserCompilerPlugin()],
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { port: 5175 },
  build: {
    outDir: '../dist-studio',
    emptyOutDir: true,
    rollupOptions: {
      input: { studio: fileURLToPath(new URL('./studio.html', import.meta.url)), film: fileURLToPath(new URL('./film.html', import.meta.url)) },
    },
  },
})
