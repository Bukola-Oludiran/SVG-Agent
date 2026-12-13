import type { Element } from '@xmldom/xmldom'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../src/film/core'
import { parseProject, parseMotion } from '../src/motion/core'
import { compilePathRig } from '../src/motion/path-rig'
import { pathRestSvg } from '../src/motion/path-export'
import { inspectSvg } from '../src/project/exchange'

const out = process.argv[2]
if (!out) throw Error('Supply a new output directory')
mkdirSync(out)
const read = (file: string) =>
  readFileSync(new URL('../examples/' + file, import.meta.url), 'utf8')
const write = (id: string, data: unknown) =>
  writeFileSync(join(out, id + '.project.json'), JSON.stringify(data, null, 2))
const rig = (id: string) =>
  compilePathRig(JSON.parse(read('path-rig/' + id + '.json')))
for (const id of ['arm', 'pennant']) {
  const pathRig = rig(id).rig
  const source = pathRestSvg(pathRig)
  write(
    id,
    parseProject({
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source, pathRig },
      motion: JSON.parse(read('path-rig/bend.json')),
    }),
  )
}

const original = read('catalog/whale.svg')
const { root, byId } = inspectSvg(original)
const children = (e: Element) =>
  Array.from(e.childNodes).filter((n) => n.nodeType === 1)
const parts = children(byId.get('leviathan')!)
const jewel = children(byId.get('peduncle')!).slice(22)
const model = rig('tail')
const [tail, gilt, thread, body] = model
  .sample([])
  .paths.map(({ id, d }, i) => {
    const p = model.rig.paths[i]!
    return `<path id="${id}" d="${d}" fill="${p.fill ? 'url(#sapphire)' : 'none'}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`
  })
// The original whale uses a normalized y-up frame. The path rig uses SVG pixels.
const up = 'matrix(960 0 0 -960 960 960)'
const down = `matrix(${1 / 960} 0 0 ${-1 / 960} -1 1)`
const sky = Array.from(
  { length: 110 },
  (_, i) =>
    `<circle cx="${(i * 631) % 1920}" cy="${260 + ((i * i * 29) % 1300)}" r="${1 + (i % 4)}" fill="#bcece0" opacity="0.${1 + (i % 4)}"/>`,
).join('')
const source = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1440" viewBox="0 240 1920 1440">
${children(root)[0]}
<defs><linearGradient id="deep" x1="0" x2="0" y1="0" y2="1">
<stop offset="0" stop-color="#2a8493"/><stop offset=".49" stop-color="#185170"/><stop offset="1" stop-color="#081631"/></linearGradient></defs>
<rect x="0" y="240" width="1920" height="1440" fill="url(#deep)"/>
<g fill="#FFDF99"><circle cx="1320" cy="720" r="455" opacity=".04"/><circle cx="1320" cy="720" r="380" opacity=".08"/><circle cx="1320" cy="720" r="310" opacity=".13"/><circle cx="1320" cy="720" r="251"/></g>
${sky}
<path d="M0 1300 Q300 1550 790 1450 T1920 1290 V1680 H0Z" fill="#112b49"/>
<path d="M0 1500 Q360 1290 1050 1510 T1920 1440 V1680 H0Z" fill="#091d38"/>
<g transform="${up}"><g id="leviathan" data-motion-units="document"><g transform="${down}">
 <g id="finRig"><g transform="${up}">${byId.get('flukes')}</g></g>
 ${tail}${gilt}${thread}
 <g id="tailJewel"><g transform="${up}">${jewel.join('')}</g></g>
 <g transform="${up}">${byId.get('distantFin')}</g>
 ${body}
 <g transform="${up}">${parts.slice(3).join('')}</g>
</g></g></g></svg>`
inspectSvg(source)
const motion = parseMotion(JSON.parse(read('catalog/whale.motion.json')))
motion.tracks = motion.tracks.map((t) =>
  t.target === 'peduncle' || t.target === 'flukes'
    ? {
        id: t.id,
        target: t.target === 'peduncle' ? 'bend' : 'fan',
        property: 'angle',
        keys: t.keys,
        repeat: t.repeat,
      }
    : t,
)
const whale = parseProject({
  version: 1,
  source: { kind: 'svg', text: original },
  asset: { kind: 'svg', source, pathRig: model.rig },
  motion,
})
write('whale', whale)
write(
  'film',
  parseFilm({
    version: 1,
    id: 'undertow',
    title: 'Undertow',
    width: 1920,
    height: 1440,
    fps: 24,
    background: '#112b49',
    projects: { whale },
    shots: [
      {
        id: 'sweep',
        project: 'whale',
        durationFrames: 384,
        motionStartFrame: 0,
        camera: [{ frame: 0, x: 960, y: 720, scale: 1 }],
      },
    ],
  }),
)
