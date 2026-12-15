import { lensSchema } from '../film/projection'
import { parseProject } from '../motion/schema'
import type { StudioProject } from '../motion/types'
import { lensAt, type Stage } from './schema'
import { projectSet, setMarkup, setSchema, type Projection } from './set'
import { fingerprint } from '../film/continuity/schema'

export function addSet(
  project: StudioProject,
  stage: Stage,
  input: unknown,
  clock: { frames: number; fps: number },
) {
  if (project.asset.kind !== 'svg' || project.asset.projection)
    throw Error('Expected a clean SVG pass')
  if (
    !Number.isInteger(clock.frames) ||
    clock.frames < 1 ||
    clock.frames > 14400 ||
    !Number.isFinite(clock.fps) ||
    clock.fps <= 0
  )
    throw Error('Invalid set clock')
  const set = setSchema.parse(input)
  const lenses = Array.from({ length: clock.frames }, (_, i) =>
    lensAt(stage, i),
  )
  const rig = { set, lenses }
  // Reject a camera crossing the near plane before publishing any frames.
  for (const lens of lenses) projectSet(set, lens)
  const source = project.asset.source.replace(
    /<\/svg>\s*$/,
    () => setMarkup(rig) + '</svg>',
  )
  const track = {
    id: 'lens:' + set.id,
    target: set.id,
    property: 'projectionFrame',
    steps: 0,
    keys: lenses.map((_, i) => ({
      time: i / clock.fps,
      value: i,
      ease: 'hold',
    })),
  }
  return parseProject({
    ...project,
    source: { kind: 'svg', text: source },
    asset: { ...project.asset, source, projection: rig },
    motion: { ...project.motion, tracks: [...project.motion.tracks, track] },
  })
}

// Compare sampled lenses, including easing and holds. Authored 2D motion and
// voice cues are independent of camera revisions on an unchanged shot clock.
export function cameraRevision(before: Projection, after: Projection) {
  if (
    fingerprint(before.set) !== fingerprint(after.set) ||
    before.lenses.length !== after.lenses.length
  )
    throw Error('Compare the same set and duration')
  const ranges: { first: number; last: number }[] = []
  after.lenses.forEach((lens, i) => {
    if (
      fingerprint(lensSchema.parse(lens)) ===
      fingerprint(lensSchema.parse(before.lenses[i]))
    )
      return
    const last = ranges.at(-1)
    if (last && last.last === i - 1) last.last = i
    else ranges.push({ first: i, last: i })
  })
  return {
    ranges,
    rebuild: ranges.length
      ? [
          'cast',
          'grips',
          'props',
          'shadows',
          'backdrop',
          ...after.set.layers.flatMap((l) => [
            l.id,
            ...(l.hull ? [l.id + '-mask'] : []),
            ...l.surfaces.filter((p) => p.effect).map((p) => p.id),
          ]),
        ]
      : [],
    retain: [
      'drawings',
      'voice cues',
      'sound mix',
      'body plan',
      'set geometry',
    ],
  }
}
