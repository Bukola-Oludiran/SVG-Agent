// From the project root, run node --import tsx examples/construction/lab/build.mts <output-folder>.
// Embed the path-only Study engine, lesson cards and local vector previews.
import { build, type Plugin } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'
import { examples, example, constructDrawing, studyLessons } from '../../../src/construction/index.ts'
import { compileToSvg } from '../../../src/compile/resolve.ts'
const dir = dirname(fileURLToPath(import.meta.url))
const out = resolve(process.argv[2] || 'out/drawing-lab')
mkdirSync(out, { recursive: true })
// Study never contains text outlines. Fail closed if a future Study emits one.
const onlyPaths: Plugin = {
  name: 'study-paths',
  setup(api) {
    api.onResolve({ filter: /^\.\/font-loader$/ }, (a) =>
      a.importer.endsWith('/type/glyphs.ts') ? { path: a.path, namespace: 'path-art' } : null,
    )
    api.onLoad({ filter: /.*/, namespace: 'path-art' }, () => ({
      contents:
        "export function loadVendoredFont(){throw Error('Text outlines are unavailable in path studies')} export const vendoredFontPath=loadVendoredFont",
    }))
  },
}
async function bundle(name: string) {
  const result = await build({
    entryPoints: [join(dir, name + '.ts')],
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    bundle: true,
    write: false,
    plugins: [onlyPaths],
    minify: true,
    legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  return result.outputFiles[0]!.text
}
// Resolve every example link before replacing an existing offline lab.
for (const id of Object.keys(examples)) studyLessons(id)
const worker = await bundle('worker')
console.log('Engine worker', worker.length)
if (process.argv.includes('--worker-only')) process.exit(0)
const app = await bundle('lab')
const assets: Record<string, string> = {}
const cache = process.env.STUDY_CACHE
// Optional transient thumbnail cache for iterating on the UI.
if (cache) mkdirSync(cache, { recursive: true })
function preview(id: string, size: number) {
  const plan = example(id).plan
  const key = createHash('sha256')
    .update(worker)
    .update(JSON.stringify(plan))
    .update(String(size))
    .digest('hex')
  const file = cache ? join(cache, key + '.png') : ''
  if (file && existsSync(file)) return readFileSync(file)
  const { document } = constructDrawing(plan, 'study-')
  const { svg } = compileToSvg(document)
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } })
    .render()
    .asPng()
  if (file) writeFileSync(file, png)
  return png
}
for (const id of Object.keys(examples))
  assets[id] = 'data:image/png;base64,' + preview(id, 204).toString('base64')
const poster = 'data:image/png;base64,' + preview('relay', 1120).toString('base64')
const embed = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
const get = (name: string) => readFileSync(join(dir, name), 'utf8')
const html = get('lab.html')
  .replace('/*STYLE*/', () => get('lab.css'))
  .replace('/*DATA*/', () => embed({ worker, assets, poster }))
  .replace('/*APP*/', () => app.replace(/<\/script/gi, '<\\/script'))
const file = join(out, 'Drawing Lab.html')
writeFileSync(file, html)
console.log('Wrote', file, Buffer.byteLength(html), 'bytes')
