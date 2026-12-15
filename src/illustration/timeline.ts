import { z } from 'zod'
import type { Document, Shape } from '../ir/types'
import { sampleKeys } from '../motion/core'
import { easingNames } from '../motion/schema'
import { designSchema, type Design } from './design'
import { finite, unit } from './art'

const id = z.string().regex(/^[a-zA-Z][\w-]{0,54}$/)
const key = z
  .object({ time: finite.nonnegative(), value: finite, ease: z.enum(easingNames).optional() })
  .strict()
const property = z.enum([
  'turn',
  'pitch',
  'openness',
  'mouthOpen',
  'smile',
  'browTilt',
  'gazeX',
  'gazeY',
  'lightX',
  'lightY',
  'lightZ',
  'tick',
  'phase',
])
const track = z.object({ target: id, property, keys: z.array(key).min(1).max(512) }).strict()
export const illustrationTimeline = z
  .object({
    version: z.literal(1),
    duration: finite.positive().max(30),
    fps: finite.int().min(1).max(60).default(24),
    tracks: z.array(track).min(1).max(128),
  })
  .strict()
export type IllustrationTimeline = z.input<typeof illustrationTimeline>
type Track = z.infer<typeof track>
function update(r: Design, p: Track['property'], v: number): Design {
  const data = { ...r }
  if (p === 'tick' && 'tick' in data) data.tick = Math.round(v)
  else if ((p === 'gazeX' || p === 'gazeY') && 'gaze' in data)
    data.gaze = p === 'gazeX' ? [v, data.gaze[1]] : [data.gaze[0], v]
  else if (p.startsWith('light') && 'key' in data) {
    const dir: [number, number, number] = [...data.key]
    dir[p === 'lightX' ? 0 : p === 'lightY' ? 1 : 2] = v
    data.key = dir
  } else if (data.type === 'Portrait' && p in data) Object.assign(data, { [p]: v })
  else throw Error('Unsupported ' + p + ' on ' + r.type)
  return designSchema.parse(data)
}

// Parse once. Each seek rebuilds from the authored document, never the last pose.
export function prepareIllustration(source: Document, input: unknown) {
  const spec = illustrationTimeline.parse(input)
  const byId = new Map<string, Design>(),
    tracks = new Map<string, Track[]>()
  const contours = new Set<string>()
  function scan(s: Shape) {
    if (s.kind === 'path' && s.morphTo && s.id) contours.add(s.id)
    if (s.kind === 'group' && s.design && s.id) {
      if (byId.has(s.id)) throw Error('Duplicate timeline component ' + s.id)
      byId.set(s.id, s.design)
    }
    if ('children' in s) s.children.forEach(scan)
    if ('child' in s) scan(s.child)
  }
  source.root.children.forEach(scan)
  for (const t of spec.tracks) {
    const r = byId.get(t.target)
    if (!r && !(t.property === 'phase' && contours.has(t.target)))
      throw Error('Missing timeline component ' + t.target)
    const list = tracks.get(t.target) ?? []
    if (list.some((other) => t.property === other.property))
      throw Error('Duplicate track ' + t.target + '.' + t.property)
    let prev = -1
    for (const k of t.keys) {
      if (k.time <= prev || k.time > spec.duration) throw Error('Keys must increase within the timeline')
      if (r) update(r, t.property, k.value)
      else unit.parse(k.value)
      prev = k.time
    }
    tracks.set(t.target, [...list, t])
  }
  const seek = (time: number): Document => {
    if (!Number.isFinite(time) || time < 0 || time > spec.duration) throw Error('Seek outside timeline')
    function sample(s: Shape): Shape {
      if (s.kind === 'path' && s.morphTo && s.id) {
        const track = tracks.get(s.id)?.[0]
        // Overshooting easing curves must stay inside the authored pose range.
        if (track) return { ...s, phase: Math.max(0, Math.min(1, sampleKeys(track.keys, time))) }
      }
      if (s.kind === 'group' && s.id && s.design) {
        const list = tracks.get(s.id)
        if (!list) return s
        const design = list.reduce((d, t) => update(d, t.property, sampleKeys(t.keys, time)), s.design)
        return { ...s, design }
      }
      if ('children' in s) return { ...s, children: s.children.map(sample) }
      if ('child' in s) return { ...s, child: sample(s.child) }
      return s
    }
    return { ...source, root: { ...source.root, children: source.root.children.map(sample) } }
  }
  return { spec, seek, frames: Math.ceil(spec.duration * spec.fps) }
}
