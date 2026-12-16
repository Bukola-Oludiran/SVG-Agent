import { z } from 'zod'
import { blinkEvent, blinkPlan, type EyeTimeline } from './eyelids'
import { drawingKeys, eyeDrawings, validateEyeDrawings } from './eye-drawings'
import { inspectSvg } from '../project/artwork'
import {
  sampleKeys,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import type { MouthCue } from '../film/voice'

const frame = z.number().int().min(0).max(14399)
export const instant = z.union([
  frame,
  z.object({ end: z.number().int().min(-14399).max(14399) }).strict(),
])
const value = z.number().finite().min(-8192).max(8192)
const pair = z.tuple([value, value])
const keys = z
  .array(z.tuple([instant, value]))
  .min(1)
  .max(4096)
const limit = z.tuple([value.positive(), value.positive()])
const view = z.tuple([limit, limit])
export const listeningRig = z
  .object({
    prefix: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/),
    pivot: pair,
    bounds: z.object({ front: view, turned: view }).strict(),
    preferred: z
      .object({ pose: z.string().min(1), look: z.tuple([frame, frame]) })
      .strict(),
  })
  .strict()
export const listeningCues = z
  .object({
    thought: z.array(z.tuple([instant, z.string().min(1)])),
    look: z
      .array(z.tuple([instant, pair]))
      .min(1)
      .max(1024),
    blinks: z.array(z.tuple([instant, z.number().int().positive().max(120)])),
    brow: keys,
    head: keys,
    turn: keys,
    posture: keys,
    jaw: keys,
  })
  .strict()
export type Instant = z.infer<typeof instant>
export function resolveInstant(
  t: Instant,
  end: number,
  length: number,
  label: string,
) {
  const f = typeof t === 'number' ? t : end + t.end
  if (f < 0 || f >= length)
    throw Error(label + ' falls outside the cut at frame ' + f)
  return f
}
export function ordered<T>(
  rows: [Instant, T][],
  end: number,
  length: number,
  label: string,
) {
  let last = -1
  return rows.map(([t, value]) => {
    const frame = resolveInstant(t, end, length, label)
    if (frame <= last)
      throw Error(label + ' crosses another key at frame ' + frame)
    last = frame
    return { frame, value }
  })
}

function socket(id: string) {
  return eyeDrawings.parse({
    poses: ['Open', 'Half', 'Shut'].map((name, i) => {
      const target = id + name
      return {
        target,
        closure: i / 2,
        ...(i === 2
          ? {}
          : { pupil: target + 'Dot', interior: target + 'Inside' }),
      }
    }),
  })
}
export type LookFrame = { x: number; y: number; closed: boolean }[]
// Each view specifies the safe horizontal and vertical radii of pupil travel.
// Coordinates are screen directions. Convert Y to motion space only on output.
export function animateListener(
  project: StudioProject,
  rig: z.infer<typeof listeningRig>,
  cues: z.infer<typeof listeningCues>,
  fps: number,
  end: number,
  length: number,
  speech: MouthCue[] = [],
) {
  if (project.asset.kind !== 'svg') throw Error('Expected a layered SVG')
  const { byId } = inspectSvg(project.asset.source)
  const { prefix, pivot } = rig
  const tracks: PropertyTrack[] = []
  function add(
    target: string,
    property: PropertyTrack['property'],
    rows: { frame: number; value: number }[],
    hold = false,
  ) {
    if (!byId.has(target)) throw Error('Missing drawing ' + target)
    if (rows[0]?.frame !== 0) throw Error('Start ' + target + ' at frame zero')
    const track: PropertyTrack = {
      id: 'acting:' + target + ':' + property,
      target,
      property,
      keys: rows.map(({ frame, value }) => ({
        time: frame / fps,
        value,
        ease: hold ? 'hold' : 'sine.inOut',
      })),
      ...(property === 'rotation'
        ? {
            pivot: {
              kind: 'point',
              space: 'document',
              x: pivot[0],
              y: pivot[1],
            },
          }
        : {}),
    }
    tracks.push(track)
    return track.keys
  }
  const lane = (key: 'brow' | 'turn' | 'head' | 'posture' | 'jaw') =>
    ordered(cues[key], end, length, prefix + ' ' + key)
  add(prefix + 'brows', 'y', lane('brow'))
  add(prefix + 'tilt', 'rotation', lane('head'))
  add(prefix + 'head', 'y', lane('posture'))
  const turn = add(prefix + 'turn', 'x', lane('turn'))
  const jaw = lane('jaw')
  if (jaw[0]?.frame !== 0) throw Error('Start jaw at frame zero')
  const accents = jaw.map((k) => ({
    time: k.frame,
    value: k.value,
    ease: 'sine.inOut' as const,
  }))
  const drops = { rest: 0, seal: 0, teeth: 1, round: 4, open: 6 }
  let drop = 0,
    index = 0
  add(
    prefix + 'jaw',
    'y',
    Array.from({ length }, (_, frame) => {
      while (speech[index] && speech[index]!.frame <= frame)
        drop = drops[speech[index++]!.shape]
      return { frame, value: -(drop + sampleKeys(accents, frame)) }
    }),
  )
  const looks = ordered(cues.look, end, length, prefix + ' look')
  if (looks[0]?.frame !== 0) throw Error('Start gaze at frame zero')
  const sheet: EyeTimeline = {
    compiler: 3,
    blocking: false,
    protect: 0,
    beats: [{ frame: 0, transition: 0, expression: 'alert' }],
    blinks: ordered(cues.blinks, end, length, 'blink').map((k) =>
      blinkEvent.parse({ frame: k.frame, holdFrames: k.value }),
    ),
  }
  const { active } = blinkPlan(sheet, length)
  const frames = Array.from({ length }, (): LookFrame => [])
  for (const side of [0, 1] as const) {
    const id = prefix + (side ? 'R' : 'L'),
      bank = socket(id)
    validateEyeDrawings(byId, id, bank)
    const { channels, changes } = drawingKeys(sheet, active, side, length, bank)
    for (const c of channels)
      add(
        c.target,
        'visible',
        c.keys.map((k) => ({ frame: k.time, value: k.value })),
        true,
      )
    let gaze = 0,
      lid = 0
    const xs: { frame: number; value: number }[] = [],
      ys: typeof xs = []
    for (let frame = 0; frame < length; frame++) {
      if (looks[gaze + 1]?.frame === frame) gaze++
      if (changes[lid + 1]?.frame === frame) lid++
      const [dx, dy] = looks[gaze]!.value
      const view =
        Math.abs(sampleKeys(turn, frame / fps)) >= 8 ? 'turned' : 'front'
      const [rx, ry] = rig.bounds[view][side]
      const scale = Math.max(1, Math.hypot(dx / rx, dy / ry))
      const x = dx / scale,
        y = dy / scale
      if (xs.at(-1)?.value !== x) xs.push({ frame, value: x })
      if (ys.at(-1)?.value !== -y) ys.push({ frame, value: -y })
      frames[frame]!.push({
        x,
        y,
        closed: changes[lid]!.target === id + 'Shut',
      })
    }
    for (const pose of bank.poses)
      if (pose.pupil) {
        add(pose.pupil, 'x', xs, true)
        add(pose.pupil, 'y', ys, true)
      }
  }
  project.motion.tracks.push(...tracks)
  return {
    frames,
    thought: ordered(cues.thought, end, length, 'thought'),
    looks,
    posture: lane('posture'),
  }
}

export function compareLooks(a: LookFrame[], b: LookFrame[]) {
  if (a.length !== b.length) throw Error('Compare looks over the same take')
  const visible: number[] = [],
    hidden: number[] = []
  a.forEach((eyes, f) => {
    let changed = false,
      seen = false
    eyes.forEach((eye, i) => {
      const other = b[f]![i]!
      if (eye.closed !== other.closed)
        throw Error('Keep lid timing fixed to compare looks')
      if (eye.x !== other.x || eye.y !== other.y) {
        changed = true
        seen ||= !eye.closed
      }
    })
    if (changed) (seen ? visible : hidden).push(f)
  })
  return { visible, hidden }
}
