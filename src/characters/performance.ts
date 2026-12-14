import {
  drawingKeys,
  drawingTargets,
  eyeDrawings,
  validateEyeDrawings,
} from './eye-drawings'
import {
  blinkEvent,
  blinkPlan,
  lidRig,
  lidOverride,
  panelKeys,
} from './eyelids'
import { z } from 'zod'
import { compileMotion, sampleKeys } from '../motion/core'
import type { PropertyTrack, Keyframe } from '../motion/types'
import { parseFilm, type FilmProject } from '../film/core'
import { fingerprint, type Sequence } from '../film/continuity/schema'
import { inspectSequence } from '../film/continuity/inspect'
import { inspectSvg } from '../project/artwork'

const id = z.string().trim().min(1).max(100)
const frame = z.number().int().nonnegative().max(1000000)
const signed = z.number().finite().min(-1).max(1)
const distance = z.number().finite().positive().max(8192)
const joint = z
  .object({
    target: id,
    pivot: z.tuple([z.number().finite(), z.number().finite()]),
    degrees: distance.max(180),
  })
  .strict()
const view = z.enum(['left', 'front', 'right'])
const mouth = z.enum(['rest', 'open', 'smile', 'frown'])
const pair = <T extends z.ZodTypeAny>(item: T) => z.tuple([item, item])
const controls = z
  .object({
    body: joint.extend({ travel: distance, lift: distance }),
    shoulders: joint,
    hands: pair(joint),
    head: joint,
    face: id,
    pupils: pair(id),
    gazeRadius: pair(distance),
    lids: pair(id),
    eyelids: pair(lidRig).optional(),
    eyeDrawings: pair(eyeDrawings).optional(),
    brows: pair(id),
    browLift: distance,
    jaw: id,
    jawDrop: distance,
    mouths: z
      .array(z.object({ name: mouth, target: id }).strict())
      .min(1)
      .max(4),
    views: z
      .array(
        z
          .object({
            name: view,
            target: id,
            shift: z.number().finite().min(-512).max(512),
          })
          .strict(),
      )
      .min(1)
      .max(3),
  })
  .strict()
export const performanceProfile = z
  .object({
    version: z.literal(1),
    id,
    project: id,
    costume: id,
    controls,
    missingPoses: z.array(id).default([]),
  })
  .strict()

// Values use fractions of each drawing's authored limits.
export const poses = {
  rest: { lean: 0, lift: 0, head: 0, shoulders: 0, left: 0, right: 0 },
  attention: {
    lean: 0.08,
    lift: 0.28,
    head: -0.35,
    shoulders: 0.16,
    left: 0.1,
    right: -0.12,
  },
  preparation: {
    lean: -0.46,
    lift: -0.52,
    head: 0.35,
    shoulders: -0.35,
    left: 0.24,
    right: -0.22,
  },
  reaction: {
    lean: -0.72,
    lift: 0.52,
    head: -0.54,
    shoulders: -0.36,
    left: 0.53,
    right: -0.65,
  },
  hesitation: {
    lean: -0.18,
    lift: -0.3,
    head: 0.46,
    shoulders: 0.22,
    left: 0.03,
    right: -0.16,
  },
  pursuit: {
    lean: 0.66,
    lift: 0.18,
    head: -0.28,
    shoulders: 0.28,
    left: 0.28,
    right: -0.49,
  },
  greeting: {
    lean: 0.22,
    lift: 0.25,
    head: 0.36,
    shoulders: -0.19,
    left: 0.04,
    right: -0.86,
  },
  recovery: {
    lean: 0.07,
    lift: -0.06,
    head: 0.12,
    shoulders: 0.04,
    left: 0.04,
    right: -0.04,
  },
  sleep: {
    lean: -0.19,
    lift: -0.78,
    head: 0.76,
    shoulders: 0.21,
    left: -0.06,
    right: 0.06,
  },
}
export const expressions = {
  neutral: { brow: 0, lid: 1, jaw: 0, mouth: 'rest' },
  alert: { brow: 0.96, lid: 1, jaw: 0.55, mouth: 'open' },
  doubt: { brow: -0.32, lid: 0.66, jaw: 0, mouth: 'frown' },
  joy: { brow: 0.58, lid: 0.86, jaw: 0.22, mouth: 'smile' },
  alarm: { brow: 0.83, lid: 1, jaw: 1, mouth: 'open' },
  tired: { brow: -0.5, lid: 1, jaw: 0.12, mouth: 'rest' },
  sad: { brow: 0.22, lid: 1, jaw: 0, mouth: 'frown' },
  sleepy: { brow: -0.25, lid: 0.09, jaw: 0.1, mouth: 'rest' },
} as const
const pose = z.enum([
  'rest',
  'attention',
  'preparation',
  'reaction',
  'hesitation',
  'pursuit',
  'greeting',
  'recovery',
  'sleep',
])
const expression = z.enum([
  'neutral',
  'alert',
  'doubt',
  'joy',
  'alarm',
  'sleepy',
  'tired',
  'sad',
])
export const actingBeat = z
  .object({
    id,
    frame,
    pose,
    expression,
    view,
    gaze: id,
    recognition: z.boolean().default(false),
    headDelay: frame.max(48).default(0),
    shoulderDelay: frame.max(48).default(0),
    transition: frame.max(240).default(6),
    x: signed.default(0),
    override: z
      .object({
        lean: signed.optional(),
        lift: signed.optional(),
        head: signed.optional(),
        shoulders: signed.optional(),
        left: signed.optional(),
        right: signed.optional(),
        mouth: mouth.optional(),
        eyes: lidOverride.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
const receipt = z
  .object({
    tracks: z.array(id).max(224),
    digest: z.string().regex(/^[\da-f]{64}$/),
  })
  .strict()
export const actingSheet = z
  .object({
    version: z.literal(1),
    compiler: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    filmId: id,
    profile: performanceProfile,
    shots: z.array(id).min(1).max(256),
    targets: z
      .array(z.object({ id, x: signed, y: signed }).strict())
      .min(1)
      .max(128),
    beats: z.array(actingBeat).min(2).max(256),
    blinks: z
      .array(z.union([frame, blinkEvent]))
      .max(256)
      .default([]),
    protect: frame.max(48).default(4),
    blocking: z.boolean().default(false),
    bake: receipt.optional(),
  })
  .strict()
export type ActingSheet = z.infer<typeof actingSheet>
export type ActingBeat = z.infer<typeof actingBeat>
export const actingRequest = z
  .object({ revision: receipt.shape.digest, requestId: id, sheet: actingSheet })
  .strict()
export class MissingArt extends Error {
  constructor(readonly requests: string[]) {
    super('Missing approved artwork: ' + requests.join(', '))
  }
}

function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length) throw Error('Duplicate ' + label)
}
function validateArt(source: string, sheet: ActingSheet) {
  const p = sheet.profile,
    c = p.controls
  const { byId } = inspectSvg(source)
  unique(
    c.views.map((v) => v.name),
    'view',
  )
  unique(
    c.mouths.map((v) => v.name),
    'mouth',
  )
  const groups = [
    c.body.target,
    c.shoulders.target,
    ...c.hands.map((h) => h.target),
    c.head.target,
    c.face,
    c.jaw,
    ...(c.eyeDrawings?.flatMap(drawingTargets) ?? c.pupils),
    ...c.lids,
    ...(c.eyelids?.flatMap((e) => [e.upper, e.lower]) ?? []),
    ...c.brows,
    ...c.views.map((v) => v.target),
    ...c.mouths.map((v) => v.target),
  ]
  unique(groups, 'acting target')
  const missing = groups.filter((id) => !byId.has(id))
  for (const b of sheet.beats) {
    if (p.missingPoses.includes(b.pose)) missing.push('pose ' + b.pose)
    if (!c.views.some((v) => v.name === b.view)) missing.push('view ' + b.view)
    const m = b.override?.mouth ?? expressions[b.expression].mouth
    if (!c.mouths.some((v) => v.name === m)) missing.push('mouth ' + m)
  }
  if (missing.length) throw new MissingArt([...new Set(missing)])
  function inside(child: string, parent: string) {
    const ancestor = byId.get(parent)!
    for (let node = byId.get(child)!.parentNode; node; node = node.parentNode)
      if (node === ancestor) return
    throw Error('Detached control ' + child + ' must be inside ' + parent)
  }
  inside(c.shoulders.target, c.body.target)
  inside(c.head.target, c.body.target)
  for (const hand of c.hands) inside(hand.target, c.shoulders.target)
  inside(c.face, c.head.target)
  for (const part of c.views) inside(part.target, c.head.target)
  for (const part of [...c.brows, ...c.lids, c.jaw]) inside(part, c.face)
  for (const i of [0, 1] as const) {
    if (c.eyeDrawings) {
      const rig = c.eyeDrawings[i]
      if (c.pupils[i] !== rig.poses[0]!.pupil)
        throw Error('Detached pupil binding for ' + c.lids[i])
      validateEyeDrawings(byId, c.lids[i], rig)
    } else inside(c.pupils[i], c.lids[i])
  }
  if (c.eyelids)
    for (const i of [0, 1] as const) {
      const { upper, lower } = c.eyelids[i]
      inside(upper, c.lids[i])
      inside(lower, c.lids[i])
      const mask = byId.get(upper)!.parentNode as
        import('@xmldom/xmldom').Element | null
      const ref = mask
        ?.getAttribute('clip-path')
        ?.match(/^url\(#([^)]+)\)$/)?.[1]
      if (
        !mask ||
        mask !== byId.get(lower)!.parentNode ||
        mask.localName !== 'g' ||
        !ref ||
        byId.get(ref)?.localName !== 'clipPath' ||
        mask.parentNode !== byId.get(c.lids[i]) ||
        byId.get(c.pupils[i])!.parentNode !== byId.get(c.lids[i])
      )
        throw Error(
          'Use a stationary clip group for both lids beside the pupil',
        )
    }
  for (const m of c.mouths) inside(m.target, c.jaw)
  return groups
}

// Every time is an integer sequence frame until this last conversion to Motion v1.
export function compilePerformance(
  input: FilmProject,
  raw: unknown,
  sequence?: Sequence,
) {
  const sheet = actingSheet.parse(raw)
  if (sheet.filmId !== input.id) throw Error('Wrong film')
  const { profile, beats, targets } = sheet,
    c = profile.controls
  const project = input.projects[profile.project]
  if (
    !Object.hasOwn(input.projects, profile.project) ||
    !project ||
    project.asset.kind !== 'svg'
  )
    throw Error('Select a layered SVG project')
  const start = input.shots.findIndex((s) => s.id === sheet.shots[0])
  const shots = input.shots.slice(start, start + sheet.shots.length)
  if (
    start < 0 ||
    shots.length !== sheet.shots.length ||
    input.shots.filter((s) => s.project === profile.project).length !==
      shots.length
  )
    throw Error('Include all shared shots or split the drawing first')
  const first = shots[0]!.motionStartFrame
  let length = 0
  const cutFrames: number[] = []
  for (const [i, s] of shots.entries()) {
    if (
      s.id !== sheet.shots[i] ||
      s.project !== profile.project ||
      s.motionStartFrame !== first + length ||
      s.performance?.hold
    )
      throw Error('Expected adjacent shots with a continuous action clock')
    if (i) cutFrames.push(length)
    length += s.durationFrames
  }
  if (length > 14400) throw Error('Split acting takes longer than 14400 frames')
  unique(
    beats.map((b) => b.id),
    'beat',
  )
  unique(
    targets.map((t) => t.id),
    'gaze target',
  )
  if (sheet.compiler === 3 && !c.eyeDrawings)
    throw new MissingArt(['eye drawings'])
  if (
    (c.eyeDrawings && sheet.compiler !== 3) ||
    (sheet.compiler === 3 && c.eyelids)
  )
    throw Error('Eye drawing stacks require compiler 3 without moving panels')
  if (sheet.compiler === 2 && !c.eyelids)
    throw new MissingArt(['upper and lower eyelid controls'])
  if (
    sheet.compiler === 1 &&
    (c.eyelids ||
      beats.some(
        (b) => b.override?.eyes || ['sad', 'tired'].includes(b.expression),
      ))
  )
    throw Error('Eyelid controls and extended expressions require compiler 2')
  const groups = validateArt(project.asset.source, sheet)
  if (shots.some((s) => s.visibility.some((v) => groups.includes(v.target))))
    throw Error('Conflicting visibility cue')
  const names = new Map(targets.map((t) => [t.id, t]))
  for (const [i, b] of beats.entries()) {
    if (!names.has(b.gaze)) throw Error('Unknown gaze target ' + b.gaze)
    const end = b.frame + Math.max(b.headDelay, b.shoulderDelay)
    if ((i === 0 && (b.frame || end)) || end >= (beats[i + 1]?.frame ?? length))
      throw Error('Invalid timing or overlapping delays at ' + b.id)
  }
  if (sheet.compiler === 1) unique(sheet.blinks.map(String), 'blink')
  const { blinks, suppressed, active, events } = blinkPlan(sheet, length)
  const tracks: PropertyTrack[] = []
  const pupils = c.eyeDrawings
    ? c.eyeDrawings.flatMap((eye) =>
        eye.poses.flatMap((p) => (p.pupil ? [p.pupil] : [])),
      )
    : c.pupils
  const gazeControls = new Set(pupils)
  const eyeChanges: ReturnType<typeof drawingKeys>['changes'][] = []
  type Delay = 'headDelay' | 'shoulderDelay'
  type Joint = z.infer<typeof joint>
  function channel(
    target: string,
    property: PropertyTrack['property'],
    value: (beat: ActingBeat) => number,
    delay?: Delay,
    pivot?: Joint,
  ) {
    const keys: Keyframe[] = []
    for (const b of beats) {
      const arrival = b.frame + (delay ? b[delay] : 0),
        last = keys.at(-1)
      const span =
        property === 'visible' || sheet.blocking
          ? 0
          : Math.min(b.transition, gazeControls.has(target) ? 3 : 240)
      // The eyes start first. A delayed part never anticipates the previous beat.
      const from = Math.max(
        arrival - span,
        delay ? b[delay] : 0,
        last?.time ?? 0,
      )
      if (last && from > last.time)
        keys.push({ time: from, value: last.value, ease: 'hold' })
      if (last && span > 0) keys.at(-1)!.ease = 'sine.inOut'
      if (keys.at(-1)?.time === arrival) keys.pop()
      keys.push({ time: arrival, value: value(b), ease: 'hold' })
    }
    if (property === 'scaleY' && blinks.length) {
      const frames = new Set(keys.map((k) => k.time))
      for (const f of blinks) for (let i = f - 2; i <= f + 2; i++) frames.add(i)
      const baked = [...frames]
        .sort((a, b) => a - b)
        .map((time) => {
          const gap = Math.min(...blinks.map((f) => Math.abs(f - time)))
          const opening = sampleKeys(keys, time)
          return {
            time,
            value:
              gap < 2 ? Math.min(opening, gap === 0 ? 0.06 : 0.45) : opening,
            ease: keys.find((k) => k.time === time)?.ease ?? 'linear',
          }
        })
      keys.splice(0, keys.length, ...baked)
    }
    emit(target, property, keys, pivot)
  }
  function emit(
    target: string,
    property: PropertyTrack['property'],
    keys: Keyframe[],
    pivot?: Joint,
  ) {
    const id = 'act.' + tracks.length + '.' + property
    tracks.push({
      id,
      target,
      property,
      steps: 0,
      keys: keys.map((k) => ({ ...k, time: (first + k.time) / input.fps })),
      ...(pivot
        ? {
            pivot: {
              kind: 'point' as const,
              space: 'document' as const,
              x: pivot.pivot[0],
              y: pivot.pivot[1],
            },
          }
        : {}),
    })
  }
  const body = (b: ActingBeat) => ({ ...poses[b.pose], ...b.override })
  const face = (b: ActingBeat) => expressions[b.expression]
  const rotation = (
    joint: Joint,
    part: keyof typeof poses.rest,
    delay?: Delay,
  ) =>
    channel(
      joint.target,
      'rotation',
      (b) => joint.degrees * body(b)[part],
      delay,
      joint,
    )
  channel(c.body.target, 'x', (b) => b.x * c.body.travel)
  channel(c.body.target, 'y', (b) => body(b).lift * c.body.lift)
  rotation(c.body, 'lean')
  rotation(c.shoulders, 'shoulders', 'shoulderDelay')
  rotation(c.head, 'head', 'headDelay')
  rotation(c.hands[0], 'left', 'shoulderDelay')
  rotation(c.hands[1], 'right', 'shoulderDelay')
  channel(
    c.face,
    'x',
    (b) => c.views.find((v) => v.name === b.view)!.shift,
    'headDelay',
  )
  for (const pupil of pupils) {
    channel(pupil, 'x', (b) => names.get(b.gaze)!.x * c.gazeRadius[0])
    channel(pupil, 'y', (b) => names.get(b.gaze)!.y * c.gazeRadius[1])
  }
  if (c.eyeDrawings) {
    for (const side of [0, 1] as const) {
      const { channels, changes } = drawingKeys(
        sheet,
        active,
        side,
        length,
        c.eyeDrawings[side],
      )
      for (const { target, keys } of channels) emit(target, 'visible', keys)
      eyeChanges.push(changes)
    }
  } else if (c.eyelids) {
    for (const i of [0, 1] as const)
      for (const panel of ['upper', 'lower'] as const)
        emit(c.eyelids[i][panel], 'y', panelKeys(sheet, active, i, panel))
  } else for (const lid of c.lids) channel(lid, 'scaleY', (b) => face(b).lid)
  for (const brow of c.brows)
    channel(brow, 'y', (b) => face(b).brow * c.browLift)
  channel(c.jaw, 'y', (b) => -face(b).jaw * c.jawDrop)
  for (const m of c.mouths)
    channel(m.target, 'visible', (b) =>
      Number(m.name === (b.override?.mouth ?? face(b).mouth)),
    )
  for (const v of c.views)
    channel(v.target, 'visible', (b) => Number(v.name === b.view), 'headDelay')
  const motion = structuredClone(project.motion)
  const previous = motion.tracks.filter((t) =>
    sheet.bake?.tracks.includes(t.id),
  )
  if (
    sheet.bake &&
    (previous.length !== sheet.bake.tracks.length ||
      previous.some((t) => !/^act\.\d+\.\w+$/.test(t.id)) ||
      fingerprint(previous) !== sheet.bake.digest)
  )
    throw Error('Generated tracks changed. Resolve the manual edit first.')
  motion.tracks = motion.tracks.filter((t) => !previous.includes(t))
  const external = compileMotion(motion).tracks
  if (c.eyelids || c.eyeDrawings) {
    const panels =
      c.eyeDrawings?.flatMap(drawingTargets) ??
      c.eyelids!.flatMap((e) => [e.upper, e.lower])
    if (
      [...external, ...motion.presets].some(
        (t) =>
          panels.includes(t.target) ||
          c.lids.includes(t.target) ||
          c.pupils.includes(t.target),
      )
    )
      throw Error('Conflicting eye motion')
  }
  if (
    external.some(
      (t) =>
        groups.includes(t.target) &&
        (t.property === 'opacity' || t.property === 'visible'),
    )
  )
    throw Error('Conflicting visibility track')
  motion.tracks.push(...tracks)
  motion.previewDuration = Math.max(
    motion.previewDuration,
    (first + length) / input.fps,
  )
  const film = parseFilm({
    ...input,
    projects: { ...input.projects, [profile.project]: { ...project, motion } },
  })
  const baked = film.projects[profile.project]!.motion
  const ids = tracks.map((t) => t.id)
  unique(
    baked.tracks.map((t) => t.id),
    'track ID',
  )
  const generated = baked.tracks.filter((t) => ids.includes(t.id))
  sheet.bake = { tracks: ids, digest: fingerprint(generated) }
  const compiled = compileMotion(baked)
  const at = (f: number) => compiled.sample((first + f) / input.fps)
  const visibility = [
    c.mouths,
    c.views,
    ...(c.eyeDrawings?.map((e) => e.poses) ?? []),
  ]
  for (let f = 0; f < length; f++) {
    const samples = at(f)
    const visible = new Set(
      samples
        .filter((s) => s.property === 'visible' && s.value === 1)
        .map((s) => s.target),
    )
    for (const set of visibility) {
      const active = set.filter((v) => visible.has(v.target))
      if (active.length !== 1) throw Error('Invalid replacement at ' + f)
    }
  }
  const beatAt = (f: number) => [...beats].reverse().find((b) => b.frame <= f)!
  const cuts = cutFrames.map((frame, i) => {
    const a = shots[i]!,
      b = shots[i + 1]!
    function owner(shot: typeof a, index: number) {
      const g = shot.performance?.grip
      return g && index + first >= g.start && index + first < g.end
        ? [g.prop, g.hand]
        : null
    }
    const grip = owner(a, frame - 1)
    if (JSON.stringify(grip) !== JSON.stringify(owner(b, frame)))
      throw Error('Hand occupancy changed at ' + b.id)
    const gaze = beatAt(frame - 1).gaze
    if (gaze !== beatAt(frame).gaze)
      throw Error('Move the gaze change off the cut at ' + b.id)
    return {
      frame,
      outgoing: a.id,
      incoming: b.id,
      costume: profile.costume,
      grip,
      gaze,
    }
  })
  const offset = input.shots
    .slice(0, start)
    .reduce((n, s) => n + s.durationFrames, 0)
  if (sequence) {
    if (inspectSequence(film, sequence).findings.length)
      throw Error('Resolve continuity findings before applying acting')
    for (const f of sequence.lockedFrames)
      if (f >= offset && f < offset + length) {
        const t = (first + f - offset) / input.fps
        if (
          fingerprint(at(f - offset)) !==
          fingerprint(compileMotion(project.motion).sample(t))
        )
          throw Error('Protected frame ' + f)
      }
  }
  const impact = {
    shots: sheet.shots,
    range: [offset, offset + length],
    verifiedFrames: length,
    suppressed,
    blinks,
    blinkEvents: events,
    ...(eyeChanges.length ? { eyeChanges } : {}),
    cuts,
    channels: generated.map((t) => ({
      id: t.id,
      target: t.target,
      property: t.property,
    })),
    sourceHash: fingerprint(project.asset),
    bakeHash: sheet.bake.digest,
  }
  return { film, sheet, impact }
}
