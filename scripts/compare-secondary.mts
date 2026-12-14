import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseProject } from '../src/motion/core'
const [dir, output] = process.argv.slice(2)
if (!dir || !output)
  throw Error('Supply the study folder and a new comparison HTML path')
const read = (name: string) =>
  JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const whale = parseProject(read('ornaments.project'))
if (whale.asset.kind !== 'svg') throw Error('Missing whale')
whale.motion.previewDuration = 6
whale.motion.tracks = whale.motion.tracks.filter(
  (t) => !t.id.startsWith('secondary:'),
)
const catalog = whale.source.text
const background = whale.asset.source.slice(
  0,
  whale.asset.source.indexOf('<g id="leviathan"'),
)
const begin = catalog.indexOf('<g transform="matrix(960 0 0 -960 865 265)">')
if (begin < 0 || !background) throw Error('Unknown whale template')
const source =
  background +
  '<g id="leviathan" data-motion-units="document">' +
  catalog
    .slice(begin, catalog.lastIndexOf('</svg>'))
    .replace('865 265', '960 960')
    .replace('id="leviathan"', 'id="original"') +
  '</g></svg>'
const original = JSON.parse(
  readFileSync(
    new URL('../examples/catalog/whale.motion.json', import.meta.url),
    'utf8',
  ),
)
const old = parseProject({
  ...whale,
  asset: { kind: 'svg', source },
  motion: {
    ...whale.motion,
    tracks: [
      ...original.tracks.filter(
        (t: { target: string }) => t.target !== 'leviathan',
      ),
      ...whale.motion.tracks.filter((t) => t.target === 'leviathan'),
    ],
  },
})
const data = {
  old,
  whale,
  swim: read('spine/ascent.swim'),
  wind: read('ornaments.secondary'),
  koi: read('spine/transfer.project'),
  transfer: read('spine/transfer.swim'),
}
const js = await build({
  entryPoints: [
    fileURLToPath(new URL('secondary/compare.ts', import.meta.url)),
  ],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2022',
})
const html = readFileSync(
  new URL('secondary/compare.html', import.meta.url),
  'utf8',
)
  .replace(
    'type="application/json">',
    () =>
      'type="application/json">' +
      JSON.stringify(data).replaceAll('<', '\\u003c'),
  )
  .replace(
    '<script id="code">',
    () =>
      '<script id="code">' +
      js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script'),
  )
writeFileSync(output, html, { flag: 'wx' })
