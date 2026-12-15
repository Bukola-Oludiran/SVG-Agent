import { build } from 'vite'
import { writeFileSync } from 'node:fs'
import { browserCompilerPlugin } from '../web/browser-compiler-plugin'
const result = await build({
  configFile: false,
  plugins: [browserCompilerPlugin()],
  logLevel: 'error',
  build: {
    write: false,
    rollupOptions: { input: 'web/drawing-review.ts', output: { format: 'iife', inlineDynamicImports: true } },
  },
})
if (!('output' in result)) throw Error('Expected a single editor bundle')
const code = result.output.find((c) => c.type === 'chunk')!.code
writeFileSync(
  process.argv[2] ?? 'drawing-review.html',
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Drawing intervals · SVG-Agent</title><body><script>' +
    code.replaceAll(/<\/script/gi, '<\\/script') +
    '</script>',
  { flag: 'wx' },
)
