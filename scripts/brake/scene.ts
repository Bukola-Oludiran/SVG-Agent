import { z } from 'zod'
import {
  intervalDecision,
  replacement,
  resolveDrawings,
  protectedTiming,
  approveDrawing,
} from '../../src/characters/breakdowns'
import { contourSpan } from '../../src/characters/drawing-interval'
import { compileExposures, exposureBook } from '../../src/characters/exposures'
import {
  emptyMotion,
  sampleKeys,
  type PropertyTrack,
} from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import { fingerprint } from '../../src/film/continuity/schema'
import type { FilmAudio } from '../../src/film/audio'
import type { MouthCue } from '../../src/film/voice'
import {
  g,
  finish,
  faces,
  head,
  handle,
  sleeve,
  station,
  smear,
  defs,
  cabBody,
  type P,
} from './art'

const scale = z.number().min(0.3).max(1.65)
const weight = z
  .object({ head: scale, shoulder: scale, sleeve: scale })
  .strict()
const schema = z
  .object({
    version: z.literal(1),
    cadence: z.union([z.literal(1), z.literal(2)]),
    interrupt: z.number().int().min(17).max(29),
    smear: z
      .object({
        start: z.number().int().min(62),
        end: z.number().int().max(66),
      })
      .strict(),
    takes: z
      .object({ restrained: weight, intended: weight, pushed: weight })
      .strict(),
    intervals: z.array(intervalDecision),
    drawings: z.array(replacement),
  })
  .strict()
export type Plan = z.infer<typeof schema>
export type Sound = { audio: FilmAudio; speech: MouthCue[] }
export type Take = keyof Plan['takes']
export const takes: Take[] = ['restrained', 'intended', 'pushed']
export const locked = [0, 29, 39, 61, 66, 82, 94, 119]
const pins = ['cab', 'draw', 'rail', 'rail', 'rail', 'rail', 'glance', 'glance']
export function review(raw: unknown) {
  const plan = schema.parse(raw)
  const { start, end } = plan.smear
  if (end <= start || end - start > 2)
    throw Error('Expose a smear for one or two frames after impact')
  protectedTiming(locked, 120)
  const sheet = resolveDrawings(
    faces,
    plan.intervals,
    plan.drawings,
    120,
    locked,
    plan.cadence,
  )
  locked.forEach((f, i) => {
    if (
      sheet[f]!.view !== pins[i] ||
      (sheet[f]!.outline && sheet[f]!.outline !== outlines[pins[i]!])
    )
      throw Error('Protected drawing at ' + f)
  })
  return { plan, sheet, revision: fingerprint(plan) }
}
export function revise(
  raw: unknown,
  revision: string,
  at: number,
  view: string,
  ink: P[][],
) {
  const r = review(raw)
  if (r.revision !== revision) throw Error('Stale drawing revision')
  r.plan.drawings = r.plan.drawings.filter((d) => d.frame !== at)
  r.plan.drawings.push(approveDrawing({ frame: at, view, ink }))
  return review(r.plan)
}
const sample = (f: number, keys: P[]) =>
  sampleKeys(
    keys.map(([time, value]) => ({ time, value, ease: 'sine.inOut' })),
    f,
  )
const outlines = Object.fromEntries(
  Object.entries(faces).map(([key, v]) => [
    key,
    contourSpan({
      id: 'chin',
      kind: 'closed',
      keys: [0, 1].map((frame) => ({
        frame,
        view: v.topology,
        nodes: v.nodes,
      })),
    })[0]!,
  ]),
)
export function study(raw: unknown, take: Take, sound: Sound) {
  const { plan, sheet, revision } = review(raw)
  const weights = plan.takes[take]
  const layers = ['body', 'face', 'arm'].map((id) => ({
    id,
    drawings: [] as string[],
    ranges: [] as { start: number; end: number; drawing: string }[],
    svg: [] as string[],
    known: new Map<string, string>(),
  }))
  function expose(layer: number, frame: number, markup: string) {
    const l = layers[layer]!
    const key = finish(markup)
    let drawing = l.known.get(key)
    if (!drawing) {
      drawing = l.id + l.drawings.length
      l.known.set(key, drawing)
      l.drawings.push(drawing)
      l.svg.push(g(key.replaceAll('TOKEN', drawing), '', drawing))
    }
    l.ranges.push({ start: frame, end: frame + 1, drawing })
    return drawing
  }
  const rows = sheet.map((row) => {
    const f = row.frame,
      t = row.sample
    const { start, end } = plan.smear
    const streak = f >= start && f < end
    const wave = sample(t, [
      [0, 0],
      [61, 0],
      [66, 1],
      [73, -0.26],
      [78, 0.1],
      [82, 0],
      [119, 0],
    ])
    const lean = sample(t, [
      [0, 0],
      [12, 6],
      [19, 0],
      [29, -14],
      [42, 19],
      [50, 16],
      [61, 37],
      [82, 0],
      [119, 0],
    ])
    const sx = 470 + lean - wave * weights.shoulder * 39
    const sy = 412 - wave * weights.shoulder * 11
    const hx =
      505 +
      lean +
      sample(t, [
        [0, 0],
        [11, -9],
        [22, 0],
        [29, -20],
        [39, 32],
        [48, 20],
        [61, 43],
        [82, 14],
        [94, -10],
        [119, -10],
      ]) -
      wave * weights.head * 58
    const hy =
      261 +
      sample(t, [
        [0, 0],
        [12, -9],
        [17, 4],
        [28, 10],
        [35, 21],
        [41, -8],
        [53, 4],
        [61, 15],
        [82, 2],
        [95, 10],
        [102, 0],
        [110, 5],
      ]) -
      wave * weights.head * 19
    const tilt =
      sample(t, [
        [0, -6],
        [12, 2],
        [20, -4],
        [29, -11],
        [40, 5],
        [49, 0],
        [61, 9],
        [82, 1],
        [94, -7],
        [103, -5],
        [119, -4],
      ]) -
      wave * weights.head * 12
    const angle = sample(t, [
      [0, -12],
      [13, -12],
      [plan.interrupt, -5],
      [33, -11],
      [48, -11],
      [55, -14],
      [61, 12],
      [119, 12],
    ])
    const lever = handle('TOKEN', angle)
    const elbow: P = [
      655 + lean * 0.68 + wave * weights.sleeve * 27,
      566 + wave * weights.sleeve * 31,
    ]
    const fold = f >= 64 && f < 69
    const cloth = sleeve(
      'TOKEN',
      sx + 13,
      sy + 81,
      elbow,
      lever.wrist,
      wave * weights.sleeve,
      fold,
    )
    const shape =
      sound.speech.filter((c) => c.frame <= f).at(-1)?.shape ?? 'rest'
    const look = f < 26 ? -15 : f < 85 ? 16 : -14
    const blink = (f >= 18 && f <= 20) || (f >= 62 && f <= 64)
    const wide = f >= 48
    const face = head(
      'TOKEN',
      row.view,
      row.outline ?? outlines[row.view]!,
      shape,
      look,
      blink,
      wide,
      row.ink,
      sample(t, [
        [0, 0],
        [30, 0],
        [37, -16],
        [43, 4],
        [49, 0],
        [61, 0],
        [66, 28],
        [70, -16],
        [76, 5],
        [82, 0],
      ]),
    )
    const body = expose(0, f, cabBody('TOKEN', hx, hy, sx, sy))
    const drawing = expose(
      1,
      f,
      (streak ? smear(hx, hy, 0.91 + 0.32 * wave) : '') +
        g(
          face,
          'translate(' + hx + ' ' + hy + ') rotate(' + tilt + ')',
          'TOKENHead',
        ),
    )
    const arm = expose(2, f, lever.back + cloth.svg + lever.front)
    return {
      frame: f,
      view: row.view,
      mode: row.mode,
      approval: row.approval,
      shape,
      look,
      blink,
      fold,
      streak,
      body,
      drawing,
      arm,
      hx,
      hy,
      sx,
      sy,
      tilt,
      angle,
      grip: lever.grip,
      stripe: cloth.stripe,
    }
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720" stroke-linecap="round" stroke-linejoin="round">${defs}${finish(station())}${layers.map((l) => g(l.svg.join(''), '', l.id)).join('')}</svg>`
  const tracks: PropertyTrack[] = []
  function track(target: string, property: 'x' | 'rotation', values: P[]) {
    tracks.push({
      target,
      property,
      id: target + '-' + property,
      keys: values.map(([f, value]) => ({
        time: f / 24,
        value,
        ease: f === 0 ? 'linear' : 'sine.inOut',
      })),
      ...(property === 'rotation'
        ? { pivot: { kind: 'point', space: 'document', x: 1172, y: 560 } }
        : {}),
    })
  }
  track('skyline', 'x', [
    [0, 90],
    [61, -60],
    [75, -75],
  ])
  track('roofs', 'x', [
    [0, 250],
    [61, -218],
    [75, -259],
  ])
  track('needle', 'rotation', [
    [0, -38],
    [53, -18],
    [61, 12],
    [68, 115],
    [75, 83],
    [82, 99],
  ])
  const base = {
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: 5, tracks },
  }
  const compiled = compileExposures(
    exposureBook(base, {
      version: 1,
      fps: 24,
      frames: 120,
      layers: layers.map(({ id, drawings, ranges }) => ({
        id,
        drawings,
        ranges,
      })),
    }),
  )
  const film = parseFilm({
    version: 1,
    id: 'last-stop',
    title: 'Last Stop',
    fps: 24,
    width: 1280,
    height: 720,
    background: '#201632',
    projects: { cab: compiled.project },
    shots: [
      {
        id: 'ride',
        project: 'cab',
        durationFrames: 120,
        camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
      },
    ],
    audio: sound.audio,
  })
  return { plan, revision, rows, film, sheet: compiled.resolved }
}
