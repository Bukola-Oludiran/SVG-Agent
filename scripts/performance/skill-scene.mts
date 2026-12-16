import { z } from 'zod'
import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'node:fs'
import { emptyMotion, parseProject } from '../../src/motion/core'
import { cameraAt, cameraRect, parseFilm } from '../../src/film/core'
import { parseTrace } from '../../src/film/trace'
import { group, keyTrack } from './switch.mts'
import type contract from '../../skillopt_bench/motion-contract.json'

const limits: typeof contract = JSON.parse(
  readFileSync(
    new URL('../../skillopt_bench/motion-contract.json', import.meta.url),
    'utf8',
  ),
)
const num = z
  .number()
  .finite()
  .min(-limits.maxMagnitude)
  .max(limits.maxMagnitude)
const frame = z
  .number()
  .int()
  .min(0)
  .max(limits.frames - 1)
const point = z.tuple([num, num])
const layer = z
  .array(
    z.tuple([
      z.string().regex(new RegExp(limits.idPattern)),
      z.string().regex(/^#[a-fA-F0-9]{6}$/),
      z
        .string()
        .max(limits.maxPathLength)
        .regex(new RegExp(limits.pathPattern)),
    ]),
  )
  .min(1)
  .max(limits.maxPaths)
const ordered = (a: number[][]) =>
  a.every(([f], i) => (i ? f! > a[i - 1]![0]! : f === 0))
const camera = z
  .array(
    z.tuple([
      frame,
      num,
      num,
      z.number().min(limits.minZoom).max(limits.maxZoom),
    ]),
  )
  .min(1)
  .max(limits.frames)
  .refine(ordered, 'Start at frame 0 and increase frame numbers strictly')
const keys = z
  .array(z.tuple([frame, num]))
  .min(1)
  .max(limits.frames)
  .refine(ordered, 'Start at frame 0 and increase frame numbers strictly')
const editable = {
  draw: layer,
  rig: point,
  animate: z.object({ x: keys, y: keys, rotation: keys }).strict(),
  direct: camera,
}
const scene = z
  .object({
    ...editable,
    back: layer,
    support: layer,
    tip: point,
    mark: point,
    contact: z
      .tuple([frame, z.number().int().min(1).max(limits.frames)])
      .refine(([a, b]) => a < b, 'Contact must have start < end'),
  })
  .strict()

const taskSchema = z.object({
  role: z.enum(['draw', 'rig', 'animate', 'direct']),
  scene,
})
function paths(items: z.infer<typeof layer>) {
  return items
    .map(([id, fill, d]) => `<path id="${id}" fill="${fill}" d="${d}"/>`)
    .join('')
}

// Render the owning layer alone. A coincident foreground or background must
// never supply the missing paint. Four samples per drawing unit on each axis.
function interior(
  items: z.infer<typeof layer>,
  [x, y]: [number, number],
  name: string,
) {
  const r = limits.inset
  const size = r * 8
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${x - r} ${y - r} ${2 * r} ${2 * r}">${paths(items)}</svg>`
  const pixels = new Resvg(svg, { font: { loadSystemFonts: false } }).render()
    .pixels
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] !== 255)
      throw Error(
        `${name} at (${x}, ${y}) needs a fully painted square extending ${r} unit on each side`,
      )
  }
}

// An author may replace a placeholder. Inspect fixed geometry before issue
// and inspect all geometry on submission, including ensemble replacements.
export function study(input: unknown, edit?: unknown, ensemble = false) {
  const task = taskSchema.parse(input)
  const supplied = edit !== undefined
  const changes = !supplied
    ? {}
    : ensemble
      ? z.object(editable).strict().parse(edit)
      : { [task.role]: edit }
  const data = scene.parse({ ...task.scene, ...changes })
  const fixed = (role: keyof typeof editable) =>
    supplied || (!ensemble && task.role !== role)
  const seen = new Set(limits.reservedIds)
  for (const layer of ['back', 'support', 'draw'] as const)
    for (const [id] of data[layer]) {
      if (seen.has(id)) throw Error(`${layer}: duplicate or reserved id ${id}`)
      seen.add(id)
    }
  interior(data.support, data.mark, 'support.mark')
  if (fixed('draw')) interior(data.draw, data.tip, 'draw.tip')
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">' +
    group('back', paths(data.back)) +
    group('support', paths(data.support)) +
    group('subject', paths(data.draw)) +
    '</svg>'
  const tracks = (['x', 'y', 'rotation'] as const).map((name) =>
    keyTrack(
      'subject',
      name,
      data.animate[name],
      name === 'rotation' ? data.rig : undefined,
    ),
  )
  const project = parseProject({
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: { ...emptyMotion(), previewDuration: 2, tracks },
  })
  const film = parseFilm({
    version: 1,
    id: 'study',
    title: 'Study',
    width: 480,
    height: 270,
    fps: 24,
    background: '#132138',
    projects: { study: project },
    shots: [
      {
        id: 'shot',
        project: 'study',
        durationFrames: limits.frames,
        camera: data.direct.map(([frame, x, y, scale]) => ({
          frame,
          x,
          y,
          scale,
          ease: 'sine.inOut',
        })),
      },
    ],
  })
  const plan = parseTrace(
    {
      version: 1,
      start: 0,
      end: limits.frames,
      pairs: [
        {
          id: 'contact',
          subject: { target: 'subject', point: data.tip },
          support: { target: 'support', point: data.mark },
          contacts: [data.contact],
          tolerance: limits.tolerance,
        },
      ],
    },
    film,
  )

  if (fixed('direct')) {
    const [x, y] = data.mark
    for (let f = data.contact[0]; f < data.contact[1]; f++) {
      const rect = cameraRect(film, cameraAt(film.shots[0]!, f))
      if (
        x < rect.x ||
        y < rect.y ||
        x >= rect.x + rect.width ||
        y >= rect.y + rect.height
      )
        throw Error(`direct: support.mark outside camera on contact frame ${f}`)
    }
  }
  return { film, plan }
}
