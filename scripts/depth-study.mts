import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../src/film/core'
import { compileDepth, depthSchema } from '../src/film/depth'
import { inspectSvg } from '../src/project/artwork'
import { sampleTrack } from '../src/motion/core'
const [source, out, mode] = process.argv.slice(2)
const full = mode === '--full'
if (mode && !full) throw Error('Unknown depth study mode')
if (!source || !out)
  throw Error('Supply The Wandering Bell film.project.json and a new directory')
const film = parseFilm(JSON.parse(readFileSync(source, 'utf8')))
const project = film.projects.valley
if (
  !project ||
  project.asset.kind !== 'svg' ||
  film.fps !== 24 ||
  film.width !== 1920 ||
  film.height !== 1080
)
  throw Error('Expected the original 24 fps valley composition')
const plan = depthSchema.parse(
  JSON.parse(
    readFileSync(
      new URL('../examples/depth/valley.json', import.meta.url),
      'utf8',
    ),
  ),
)
const art = inspectSvg(project.asset.source)
const parent = art.byId.get('sun')!.parentNode as typeof art.root
const rect = parent.getElementsByTagName('rect').item(0)!
if (rect.getAttribute('fill') !== 'url(#sky)') throw Error('Unknown sky layout')
const root = art.root
root.removeChild(root.getElementsByTagName('rect').item(0)!)
root.removeChild(parent)
const doc = root.ownerDocument!
const group = () => doc.createElementNS(root.namespaceURI, 'g')
const ids = (stem: string, count: number) =>
  Array.from({ length: count }, (_, i) => stem + i)
const sets: Record<string, string[]> = {
  carrier: ['leviathan'],
  flock: ids('crane', 10),
  nearCranes: ['crane11', 'crane12'],
  embers: ids('sparks', 7),
}
// Split the MoonXML coordinate frame into independently movable planes.
// Move original nodes, including the full temple and every crane pivot.
for (const { target } of plan.layers) {
  const holder = group()
  if (sets[target] || target === 'skyPlate') holder.setAttribute('id', target)
  const frame = group()
  frame.setAttribute('transform', parent.getAttribute('transform')!)
  if (target === 'skyPlate') {
    rect.setAttribute('x', '-1.2')
    rect.setAttribute('width', '2.4')
    frame.appendChild(rect)
  } else
    for (const id of sets[target] ?? [target]) {
      const node = art.byId.get(id)!
      if (node.parentNode !== parent) throw Error('Unexpected layout of ' + id)
      if (!sets[target]) {
        node.removeAttribute('id')
        holder.setAttribute('id', id)
      }
      frame.appendChild(node)
    }
  holder.appendChild(frame)
  root.appendChild(holder)
}
if (Array.from(parent.childNodes).some((n) => n.nodeType === 1))
  throw Error('Unassigned valley artwork')
project.asset.source = art.serialize()
film.id = 'passage'
film.title = 'The High Pass'
film.notes =
  'One tracking shot. The temple rises over the pines. The flock lifts from the roof. Two cranes cross close to the lens and leave the valley in view. No cuts. Use the original second half for the action.'
const start = full ? 0 : 192,
  length = full ? 384 : 192,
  travel = full ? 2200 : 1100
film.shots = [
  {
    id: plan.shot,
    project: 'valley',
    motionStartFrame: start,
    durationFrames: length,
    visibility: [],
    notes:
      'Begin wide. Track the carrier on the reference plane. Let the foreground overtake the distant ridges. Hold the horizon level.',
    camera: [
      { frame: 0, x: 960, y: 540, scale: 1 },
      { frame: length - 1, x: 960 + travel, y: 540, scale: 1 },
    ],
  },
]
// First prove that a raw migration would double the animated scenery.
let conflict = ''
try {
  compileDepth(film, plan)
} catch (e) {
  conflict = String(e)
}
if (!conflict.includes('double parallax'))
  throw Error('Expected a migration warning')
const tracks = project.motion.tracks
const removed: string[] = []
for (const layer of plan.layers) {
  const { target } = layer
  const old = tracks.find((t) => t.target === target && t.property === 'x')
  if (old) {
    // Keep the original translation inside the reflected MoonXML frame.
    // Moving it to the outer group changes subpixel rounding on the pines.
    const node = art.byId.get(target)!
    if (
      node.hasAttribute('transform') ||
      parent.getAttribute('transform') !== 'matrix(960 0 0 -960 960 960)'
    )
      throw Error('Unexpected source coordinates')
    const x = sampleTrack(old, start / film.fps)! / 960
    node.setAttribute('transform', 'translate(' + x + ' 0)')
    removed.push(old.id)
  }
  // The carrier and flying creatures have their own world-space travel.
  if (['carrier', 'flock', 'nearCranes', 'embers'].includes(target)) {
    const distance = travel / layer.depth
    tracks.push({
      id: 'travel-' + target,
      target,
      property: 'x',
      keys: Array.from({ length }, (_, i) => ({
        time: (start + i) / film.fps,
        value: (distance * i) / (length - 1),
      })),
    })
  }
}
project.motion.tracks = tracks.filter((t) => !removed.includes(t.id))
project.asset.source = art.serialize()
project.source = { kind: 'svg', text: project.asset.source }
const result = compileDepth(film, plan)
if (full) {
  mkdirSync(out)
  for (const [name, value] of Object.entries({
    'film.project': result.film,
    depth: plan,
    coverage: result.report,
    'source.film': film,
  }))
    writeFileSync(join(out, name + '.json'), JSON.stringify(value, null, 2))
  process.exit(0)
}
const cropped = compileDepth(film, {
  ...plan,
  crop: { policy: 'center', width: 1440, height: 1080 },
})
const short = structuredClone(plan)
short.layers[0]!.overscan!.width = 2132
const negative = structuredClone(film)
const sky = negative.projects.valley!.asset
if (sky.kind !== 'svg') throw Error('Missing sky')
const small = inspectSvg(sky.source)
small.byId
  .get('skyPlate')!
  .getElementsByTagName('rect')
  .item(0)!
  .setAttribute('width', String(2132 / 960))
sky.source = small.serialize()
const bad = compileDepth(negative, short)
mkdirSync(out)
const write = (name: string, value: unknown) =>
  writeFileSync(join(out, name + '.json'), JSON.stringify(value, null, 2))
write('source.film', film)
write('migration', { conflict, removed })
write('depth', plan)
write('film.project', result.film)
write('coverage', result.report)
write('crop.depth', cropped.plan)
write('crop.film', cropped.film)
write('crop.coverage', cropped.report)
write('short.film', bad.film)
write('short.coverage', bad.report)
console.log({
  wide: result.report.coverage,
  crop: cropped.report.coverage,
  negative: bad.report.gaps[0],
})
