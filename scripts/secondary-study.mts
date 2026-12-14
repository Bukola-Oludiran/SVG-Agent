import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { emptyMotion, parseProject } from '../src/motion/core'
import {
  compileSecondary,
  secondarySchema,
  type SecondaryPlan,
} from '../src/motion/secondary'
import { parseFilm } from '../src/film/core'
import { inspectSvg } from '../src/project/exchange'
import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'

const out = process.argv[2]
if (!out) throw Error('Supply a new output directory')
mkdirSync(out)
const read = (name: string) =>
  readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8')
const save = (id: string, data: unknown) =>
  writeFileSync(join(out, id + '.json'), JSON.stringify(data, null, 2))
execFileSync(process.execPath, [
  '--import',
  'tsx',
  fileURLToPath(new URL('swim-study.mts', import.meta.url)),
  join(out, 'spine'),
])
const ascent = parseProject(
  JSON.parse(readFileSync(join(out, 'spine/ascent.project.json'), 'utf8')),
)
if (ascent.asset.kind !== 'svg') throw Error('Expected vector whale')
const plan = secondarySchema.parse(JSON.parse(read('secondary/breeze.json')))
const art = inspectSvg(ascent.asset.source)
const point = (path: string): [number, number] => {
  const [, x, y] = /^M ([-.\d]+) ([-.\d]+)/.exec(path)!
  return [953 + 960 * Number(x), 966 - 960 * Number(y)]
}
// Keep the catalog strings attached to their exact upper ends. Each original
// tassel becomes a child hinge, with a longer, visible silk fringe.
for (const [target, node] of art.byId) {
  if (!target.startsWith('pagoda-lamp')) continue
  const lines = node.getElementsByTagName('path'),
    cord = lines.item(0)!,
    thread = lines.item(lines.length - 1)!
  const parent: SecondaryPlan['swings'][number]['parents'] = [
    { target: 'leviathan', sign: 1 },
    { target: 'spine', sign: -1 },
    { target: 'shrine', sign: 1 },
  ]
  const [px, py] = point(cord.getAttribute('d')!)
  const left = px < 960
  const exposure = (807 - py) / 170
  const common = { root: 'leviathan', sign: -1 as const, damping: 0.52 }
  plan.swings.push({
    ...common,
    target,
    pivot: point(cord.getAttribute('d')!),
    parents: parent,
    frequency: (left ? 1.24 : 1.49) + 0.68 * exposure,
    limit: 38,
    windage: 0.72 + 0.38 * exposure + (left ? 0 : 0.1),
    overrides: [],
  })
  const doc = node.ownerDocument!,
    ns = 'http://www.w3.org/2000/svg',
    tassel = target + '-silk'
  const group = doc.createElementNS(ns, 'g')
  group.setAttribute('id', tassel)
  node.appendChild(group)
  group.appendChild(thread)
  const d = thread.getAttribute('d')!
  const [, x, y] = /L ([-.\d]+) ([-.\d]+)/.exec(d)!
  const silk = doc.createElementNS(ns, 'path')
  silk.setAttribute('d', `M ${x} ${y} l -.0026 -.011 l .0052 0 Z`)
  silk.setAttribute('fill', '#FFAC41')
  group.appendChild(silk)
  plan.swings.push({
    ...common,
    target: tassel,
    pivot: point(d),
    parents: [...parent, { target, sign: -1 }],
    frequency: 1.85 + 0.64 * exposure,
    limit: 52,
    windage: 1.3 + 0.58 * exposure,
    overrides: [],
  })
}
ascent.asset.source = art.serialize()
ascent.motion.previewDuration = 8
const shrine = compileSecondary(ascent, plan)
save('ornaments.secondary', plan)
save('ornaments.project', shrine.project)
save('ornaments.report', shrine.report)

const flight: SecondaryPlan = {
  ...plan,
  swings: [],
  flight: JSON.parse(read('secondary/flight.json')),
}
const crane = read('catalog/crane.svg')
const body = Array.from(inspectSvg(crane).byId.get('crane0')!.childNodes)
  .filter((node) => node.nodeType === 1 && node.nodeName !== 'g')
  .join('')
const movement = emptyMotion()
movement.previewDuration = 6
// Preserve the original 0.276 s flock spacing and the foreground pair's 1.10 s separation.
const formation: [string, number, number, number, number][] = [
  ['crane0', 170, 447, 1.92, 0],
  ['crane1', 445, 315, 1.7, 0.276],
  ['crane2', 1049, 407, 2.1, 0.552],
  ['crane11', 318, 718, 4.35, 2.02],
  ['crane12', 913, 936, 7.8, 3.12],
]
const birds = formation
  .map(([id, x, y, s, offset], i) => {
    const wing = (back: boolean) => {
      const fold = id + 'wing' + Number(back),
        shoulder = fold + '-shoulder',
        elbow = fold + '-elbow',
        tip = fold + '-tip'
      const k = s * (back ? 0.85 : 1),
        u = x + (back ? 4 : 0) * s
      flight.flight!.wings.push({
        fold,
        shoulder,
        elbow,
        tip,
        pivots: [
          [u, y],
          [u - 17 * k, y],
          [u - 33 * k, y],
        ],
        offset: offset + (back ? 0.105 : 0),
      })
      const ink = back ? '#482E43' : '#102538',
        light = back ? '#E98753' : '#FFF5CC',
        shade = back ? '#BB5051' : '#FFB658'
      const feathers = Array.from(
        { length: 6 },
        (_, j) =>
          `<path d="M -32 -5 Q -39 ${-11 + j} ${-61 + j * 2} ${-8 + 4 * j} Q -53 ${-2 + 4 * j} -33 7 Z" fill="${ink}" stroke="${light}" stroke-width=".35"/>`,
      ).join('')
      return `<g transform="translate(${u} ${y}) scale(${k})"><g id="${fold}"><g id="${shoulder}">
  <path d="M5 -2 Q-3 -13 -20 -7 Q-25 1 -17 8 Q-6 9 5 2Z" fill="${light}"/>
  <path d="M4 2 Q-6 5 -18 1 L-18 8 Q-7 10 4 2" fill="${shade}"/>
  <g id="${elbow}"><path d="M-14 -5 Q-21 -12 -35 -7 L-37 7 Q-22 12 -14 6Z" fill="${light}"/>
  <path d="M-14 5 L-35 2 L-36 7 Q-26 12 -14 6" fill="${shade}"/>
  <g id="${tip}">${feathers}<path d="M-29 -7 Q-38 -10 -45 -5 L-41 -3 L-44 0 L-39 1 L-42 4 L-37 4 L-39 7 Q-31 10 -29 6Z" fill="${light}"/></g>
  </g></g></g></g>`
    }
    for (const property of ['x', 'y'] as const) {
      const amount =
        property === 'x'
          ? [405, 508, 335, 360, 462][i]!
          : [96, 66, 133, 182, 119][i]!
      movement.tracks.push({
        id: id + '-' + property,
        target: id,
        property,
        keys: [
          { time: 0, value: 0 },
          { time: 6, value: amount },
        ],
      })
    }
    return `<g id="${id}" data-motion-units="document">${wing(true)}
 <g transform="translate(${x} ${y}) scale(${s})"><g transform="matrix(1720 0 0 -1720 -248.196 442.04)">${body}</g></g>
 ${wing(false)}</g>`
  })
  .join('')
const sky = compileToSvg(xmlToDocument(read('scenery/afterglow.xml'))).svg
const source = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1440" viewBox="0 0 1920 1440">
<g transform="scale(1.6)">${sky.slice(sky.indexOf('>') + 1, sky.lastIndexOf('</svg>'))}</g>
${birds}</svg>`
const flock = compileSecondary(
  parseProject({
    version: 1,
    source: { kind: 'svg', text: crane },
    asset: { kind: 'svg', source },
    motion: movement,
  }),
  flight,
)
save('cranes.secondary', flight)
save('cranes.project', flock.project)
save('cranes.report', flock.report)
const blocked = structuredClone(flock.project)
for (const track of blocked.motion.tracks)
  if (track.id.startsWith('secondary:'))
    for (const key of track.keys) key.ease = 'hold'
save('blocking.project', blocked)
save(
  'film.project',
  parseFilm({
    version: 1,
    id: 'zephyr',
    title: 'The Lantern Wind',
    width: 1920,
    height: 1440,
    fps: 24,
    background: '#112b49',
    projects: { ornaments: shrine.project, cranes: flock.project },
    shots: [
      {
        id: 'breeze',
        project: 'ornaments',
        durationFrames: 192,
        camera: [
          { frame: 0, x: 960, y: 720, scale: 1, ease: 'sine.inOut' },
          { frame: 52, x: 940, y: 566, scale: 3.6, ease: 'sine.inOut' },
          { frame: 102, x: 995, y: 416, scale: 3.45, ease: 'sine.inOut' },
          { frame: 160, x: 960, y: 720, scale: 1 },
        ],
      },
      {
        id: 'flight',
        project: 'cranes',
        durationFrames: 144,
        camera: [{ frame: 0, x: 960, y: 720, scale: 1 }],
      },
    ],
  }),
)
