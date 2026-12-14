import { z } from 'zod'
import {
  compileMotion,
  parseProject,
  sampleTrack,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { fingerprint } from '../film/continuity/schema'
import { facings, type Facing } from './model-sheet'
import {
  drawingTargets,
  eyeDrawings,
  validateEyeDrawings,
  eyePoseIndex,
} from './eye-drawings'
import { inspectSvg } from '../project/artwork'

export const expressions = [
  'neutral',
  'suspicion',
  'relief',
  'disbelief',
] as const
export const controls = [
  'gazeX',
  'gazeY',
  'lidL',
  'lidR',
  'browL',
  'browR',
  'tiltL',
  'tiltR',
  'cheekL',
  'cheekR',
  'jaw',
  'stretch',
] as const
export type Expression = (typeof expressions)[number]
export type FaceControl = (typeof controls)[number]
type Pose = Record<FaceControl, number>
const name = z.string().regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,95}$/)
const frame = z.number().int().min(0).max(14399)
const positive = z.number().finite().min(0).max(8192)
const coord = z.number().finite().min(-1e7).max(1e7)
const point = z.tuple([coord, coord])
const eye = z
  .object({
    side: z.enum(['L', 'R']),
    socket: name,
    drawings: eyeDrawings,
    brow: name,
    cheek: name,
    tiltSign: z.union([z.literal(1), z.literal(-1)]),
  })
  .strict()
const faceView = z
  .object({
    name: z.enum(facings),
    head: name,
    eyes: z.array(eye).max(2),
    limits: z
      .object({
        gazeX: positive,
        gazeY: positive,
        brow: positive,
        tilt: positive.max(75),
        cheek: positive,
        jaw: positive,
        stretch: positive.max(0.95),
      })
      .strict(),
    jaw: z
      .object({ target: name, pivot: point, height: positive.positive() })
      .strict()
      .optional(),
    mouth: z
      .object({
        target: name,
        pivot: point,
        drawings: z
          .array(z.object({ name, target: name }).strict())
          .min(1)
          .max(48),
      })
      .strict()
      .optional(),
  })
  .strict()
export type FaceView = z.infer<typeof faceView>
const schema = z
  .object({
    version: z.literal(1),
    model: name,
    costume: name,
    artHash: z.string().regex(/^[0-9a-f]{64}$/),
    views: z
      .array(faceView.extend({ target: name }))
      .min(1)
      .max(8),
  })
  .strict()
export type FaceRig = z.infer<typeof schema>
const signed = z.number().finite().min(-1).max(1)
const unit = signed.min(0)
const overrides = z
  .object({
    gazeX: signed,
    gazeY: signed,
    lidL: unit,
    lidR: unit,
    browL: signed,
    browR: signed,
    tiltL: signed,
    tiltR: signed,
    cheekL: signed,
    cheekR: signed,
    jaw: unit,
    stretch: signed,
  })
  .partial()
  .strict()

const faceTake = z
  .object({
    version: z.literal(1),
    model: name,
    costume: name,
    fps: z.number().int().min(1).max(120),
    frames: z.number().int().positive().max(14400),
    keys: z
      .array(
        z
          .object({
            frame,
            expression: z.enum(expressions),
            strength: z.number().finite().min(0).max(2),
            controls: overrides.optional(),
            ease: z.enum(['hold', 'linear', 'sine.inOut']).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(4096),
    speech: z
      .array(
        z
          .object({
            frame,
            shape: z.enum(['rest', 'seal', 'open', 'round', 'teeth']),
          })
          .strict(),
      )
      .max(4096)
      .default([]),
    edits: z
      .array(z.object({ frame, drawing: name }).strict())
      .max(4096)
      .default([]),
  })
  .strict()
export type FaceTake = z.infer<typeof faceTake>
function unique(ids: string[], label: string) {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) throw Error('Duplicate ' + label + ' ' + id)
    seen.add(id)
  }
}
export function parseFaceRig(input: unknown): FaceRig {
  const rig = schema.parse(input)
  unique(
    rig.views.map((v) => v.name),
    'view',
  )
  const ids: string[] = []
  for (const v of rig.views) {
    ids.push(v.head, v.target)
    const sides = v.eyes
      .map((e) => e.side)
      .sort()
      .join('')
    const expected = v.name.startsWith('back')
      ? ''
      : v.name === 'left'
        ? 'L'
        : v.name === 'right'
          ? 'R'
          : 'LR'
    if (
      sides !== expected ||
      !!expected !== !!v.jaw ||
      !!expected !== !!v.mouth
    )
      throw Error('Invalid visible features for ' + v.name)
    if (!v.mouth || !v.jaw) continue
    if (v.limits.jaw > v.jaw.height)
      throw Error('Jaw travel exceeds height in ' + v.name)
    unique(
      v.mouth.drawings.map((d) => d.name),
      'mouth drawing',
    )
    ids.push(
      v.jaw.target,
      v.mouth.target,
      ...v.mouth.drawings.map((d) => d.target),
    )
    for (const e of v.eyes)
      ids.push(e.socket, e.brow, e.cheek, ...drawingTargets(e.drawings))
  }
  unique(ids, 'face binding')
  return rig
}
export function parseFaceTake(input: unknown): FaceTake {
  const t = faceTake.parse(input)
  if (t.keys[0]!.frame !== 0 || t.frames > t.fps * 3600)
    throw Error(
      'Start the face at frame zero and keep the take within one hour',
    )
  for (const key of ['keys', 'speech', 'edits'] as const) {
    const list = t[key]
    if (
      list.some(
        (k, i) =>
          k.frame >= t.frames || (i > 0 && k.frame <= list[i - 1]!.frame),
      )
    )
      throw Error('Expected increasing ' + key + ' frames within the take')
  }
  return t
}

export function inspectFaceRig(project: StudioProject, input: unknown) {
  const rig = parseFaceRig(input)
  if (project.asset.kind !== 'svg' || project.asset.pathRig)
    throw Error('Use a layered SVG with a baked model turn')
  const source = project.asset.source
  if (fingerprint(source) !== rig.artHash)
    throw Error('Face rig artwork has changed')
  const { byId, root } = inspectSvg(source)
  const motion = compileMotion(project.motion)
  const animated = new Set(
    [...motion.tracks, ...motion.spec.presets].map((t) => t.target),
  )
  const exposures = new Map<string, PropertyTrack>()
  for (const t of motion.tracks)
    if (t.property === 'visible') exposures.set(t.target, t)
  // A visible track may expose an initially hidden view or drawing.
  // Other invisible ancestors would silently erase the intended pose.
  const switchable = new Set(
    rig.views.flatMap((v) => [
      v.target,
      ...(v.mouth?.drawings.map((d) => d.target) ?? []),
      ...v.eyes.flatMap((e) => e.drawings.poses.map((p) => p.target)),
    ]),
  )
  const hidden = (n: typeof root) => {
    const opacity = n.getAttribute('opacity')
    return (
      n.localName !== 'g' ||
      n.hasAttribute('display') ||
      n.hasAttribute('visibility') ||
      n.hasAttribute('transform-origin') ||
      (opacity !== null &&
        Number(opacity) !== 1 &&
        !(opacity === '0' && switchable.has(n.getAttribute('id') ?? '')))
    )
  }
  const owned = new Set<string>()
  const guard = (id: string, container: string, units = false) => {
    const item = byId.get(id)
    if (item?.localName !== 'g') throw Error('Missing face group ' + id)
    if (units && item.getAttribute('data-motion-units') !== 'document')
      throw Error('Expected document units on ' + id)
    let n: typeof root | null = item
    while (n && n !== byId.get(container)) {
      if (hidden(n)) throw Error('Hidden or detached face part ' + id)
      const key = n.getAttribute('id')
      if (key && animated.has(key)) throw Error('Motion already owns ' + key)
      if (key && n !== item && owned.has(key))
        throw Error('Nested face controls at ' + id)
      n = n.parentNode as typeof root | null
    }
    if (!n) throw Error('Detached face binding ' + id + ' from ' + container)
  }
  for (const v of rig.views) {
    const node = byId.get(v.target),
      head = byId.get(v.head)
    if (node?.localName !== 'g' || head?.localName !== 'g')
      throw Error('Missing view or head ' + v.name)
    const exposure = exposures.get(v.target)
    if (
      !exposure ||
      exposure.keys[0]!.time !== 0 ||
      motion.tracks.some(
        (t) => t.target === v.target && t.property === 'opacity',
      )
    )
      throw Error('Expected a baked view exposure for ' + v.target)
    let found = false
    for (
      let n: typeof root | null = head;
      n && n !== root;
      n = n.parentNode as typeof root | null
    ) {
      if (n === node) found = true
      if (hidden(n)) throw Error('Hidden or detached head ' + v.head)
      if (n !== node && rig.views.some((other) => byId.get(other.target) === n))
        throw Error('Nested view for ' + v.head)
    }
    if (!found) throw Error('Detached head ' + v.head)
    if (!v.jaw || !v.mouth) continue
    const members = [
      v.jaw.target,
      v.mouth.target,
      ...v.eyes.flatMap((e) => [e.socket, e.cheek, e.brow]),
    ]
    for (const id of members) owned.add(id)
    guard(v.jaw.target, v.head)
    guard(v.mouth.target, v.head, true)
    const choices = new Set(v.mouth.drawings.map((d) => d.target))
    const mouth = byId.get(v.mouth.target)!
    for (const node of Array.from(mouth.childNodes)) {
      if (
        node.nodeType === 1 &&
        !choices.has((node as typeof root).getAttribute('id') ?? '')
      )
        throw Error('Fixed artwork inside ' + v.mouth.target)
    }
    for (const d of v.mouth.drawings) {
      guard(d.target, v.mouth.target)
      if (byId.get(d.target)!.parentNode !== mouth)
        throw Error('Detached mouth drawing ' + d.target)
    }
    for (const e of v.eyes) {
      guard(e.socket, v.head)
      guard(e.brow, v.head, true)
      guard(e.cheek, v.head, true)
      validateEyeDrawings(byId, e.socket, e.drawings)
      for (const p of e.drawings.poses) {
        guard(p.target, e.socket)
        if (p.interior && p.pupil) {
          guard(p.pupil, p.interior, true)
          guard(p.interior, p.target)
        }
      }
    }
  }
  return { rig, exposures, steps: motion.spec.steps }
}

// Values are fractions of the artist's limits for this angle. Positive brow
// tilt raises the inside end. L/R always refer to the actor, even in profile.
const neutral: Pose = {
  gazeX: 0,
  gazeY: 0,
  lidL: 0,
  lidR: 0,
  browL: 0,
  browR: 0,
  tiltL: 0,
  tiltR: 0,
  cheekL: 0,
  cheekR: 0,
  jaw: 0,
  stretch: 0,
}
const presets: Record<Expression, Pose> = {
  neutral,
  suspicion: {
    ...neutral,
    gazeX: 0.75,
    gazeY: -0.1,
    lidL: 0.32,
    lidR: 0.57,
    browL: 0.64,
    browR: -0.75,
    tiltL: -0.23,
    tiltR: -0.96,
    cheekR: 0.44,
    stretch: -0.24,
  },
  relief: {
    ...neutral,
    gazeX: -0.1,
    gazeY: 0.1,
    lidL: 0.26,
    lidR: 0.28,
    browL: 0.16,
    browR: 0.18,
    tiltL: 0.65,
    tiltR: 0.6,
    cheekL: 0.94,
    cheekR: 0.96,
    jaw: 0.08,
    stretch: 0.72,
  },
  disbelief: {
    ...neutral,
    gazeX: 0.1,
    gazeY: 0.3,
    browL: 0.96,
    browR: 0.85,
    tiltL: 0.92,
    tiltR: 0.72,
    cheekL: -0.6,
    cheekR: -0.6,
    jaw: 0.86,
    stretch: -0.63,
  },
}
const resting: Record<Expression, string> = {
  neutral: 'rest',
  suspicion: 'press',
  relief: 'smile',
  disbelief: 'gasp',
}
const floor = (k: FaceControl) =>
  k === 'jaw' || k === 'lidL' || k === 'lidR' ? 0 : -1
type Shape = FaceTake['speech'][number]['shape']
function readKey(key: FaceTake['keys'][number]) {
  const pose = { ...neutral }
  for (const k of controls)
    pose[k] =
      key.controls?.[k] ??
      Math.max(floor(k), Math.min(1, presets[key.expression][k] * key.strength))
  return pose
}

export type FaceSample = {
  frame: number
  view: Facing
  values: Pose
  drawing: string | null
  override: boolean
  shape: Shape
}
function performance(take: FaceTake, jawFollow: number) {
  const drop: Record<Shape, number> = {
    rest: 0,
    seal: 0,
    teeth: 0.12,
    round: 0.38,
    open: 0.72,
  }
  const keys = take.keys.map((k) => ({ ...k, pose: readKey(k) }))
  const edits = new Map(take.edits.map((d) => [d.frame, d.drawing]))
  const poses: Omit<FaceSample, 'view'>[] = []
  let i = 0,
    speech = 0,
    shape: Shape = 'rest'
  for (let frame = 0; frame < take.frames; frame++) {
    while (keys[i + 1] && keys[i + 1]!.frame <= frame) i++
    if (take.speech[speech]?.frame === frame)
      shape = take.speech[speech++]!.shape
    const a = keys[i]!,
      b = keys[i + 1] ?? a
    const phase =
      a === b || a.ease === 'hold' ? 0 : (frame - a.frame) / (b.frame - a.frame)
    const t =
      a.ease === 'linear' ? phase : 0.5 - 0.5 * Math.cos(Math.PI * phase)
    const values = { ...neutral }
    for (const k of controls)
      values[k] = a.pose[k] + (b.pose[k] - a.pose[k]) * t
    const near = t < 0.5 ? a : b
    const feeling = near.strength === 0 ? 'neutral' : near.expression
    let drawing = resting[feeling]
    if (shape === 'seal') drawing = 'press'
    if (shape === 'open')
      drawing =
        feeling === 'relief'
          ? 'grin'
          : feeling === 'disbelief'
            ? 'gasp'
            : 'open'
    if (shape === 'teeth' || shape === 'round') drawing = shape
    // A voice can add a jaw accent within the remaining signed-off travel.
    // Artists still control the underlying pose and each one-frame drawing.
    values.jaw += (1 - values.jaw) * jawFollow * drop[shape]
    poses.push({
      frame,
      values,
      drawing: edits.get(frame) ?? drawing,
      override: edits.has(frame),
      shape,
    })
  }
  return poses
}

// Emit native tracks only for drawings in use. Re-entry gets the current
// pose on the incoming frame, regardless of the previous playhead position.
export function bakeFace(
  base: StudioProject,
  rigInput: unknown,
  takeInput: unknown,
  jawFollow = 0,
) {
  unit.parse(jawFollow)
  const take = parseFaceTake(takeInput)
  const { rig, exposures, steps } = inspectFaceRig(base, rigInput)
  if (take.model !== rig.model || take.costume !== rig.costume)
    throw Error('Different actor or costume')
  const channels = new Map<string, PropertyTrack>()
  let keyCount = 0
  const poses: FaceSample[] = []
  const pointPivot = ([x, y]: [number, number]) =>
    ({ kind: 'point', space: 'document', x, y }) as const
  for (const p of performance(take, jawFollow)) {
    const time = p.frame / take.fps
    const active = rig.views.filter(
      (v) => (sampleTrack(exposures.get(v.target)!, time, steps) ?? 0) >= 0.5,
    )
    if (active.length !== 1)
      throw Error('Expected one character view at frame ' + p.frame)
    const v = active[0]!
    if (!v.mouth || !v.jaw) {
      if (p.override) throw Error('No visible mouth at frame ' + p.frame)
      poses.push({ ...p, view: v.name, drawing: null })
      continue
    }
    if (!v.mouth.drawings.some((d) => d.name === p.drawing))
      throw Error(
        'Missing ' + p.drawing + ' mouth in ' + v.name + ' at frame ' + p.frame,
      )
    poses.push({ ...p, view: v.name })
    const write = (
      target: string,
      property: PropertyTrack['property'],
      value: number,
      pivot?: PropertyTrack['pivot'],
    ) => {
      const id = 'face:' + rig.model + ':' + target + ':' + property
      let track = channels.get(id)
      if (!track) {
        track = {
          id,
          property,
          target,
          keys: [],
          steps: 0,
          ...(pivot ? { pivot } : {}),
        }
        channels.set(id, track)
      }
      const n = Number(value.toFixed(6)) || 0
      if (track.keys.at(-1)?.value !== n) {
        if (++keyCount > 400000)
          throw Error('Split the face performance into shorter takes')
        track.keys.push({ time, value: n, ease: 'hold' })
      }
    }
    const c = p.values,
      lim = v.limits
    for (const e of v.eyes) {
      const pick = eyePoseIndex(e.drawings, c[e.side === 'L' ? 'lidL' : 'lidR'])
      for (const [i, d] of e.drawings.poses.entries()) {
        write(d.target, 'visible', Number(i === pick))
        if (i === pick && d.pupil) {
          write(d.pupil, 'x', c.gazeX * lim.gazeX)
          write(d.pupil, 'y', c.gazeY * lim.gazeY)
        }
      }
      write(e.brow, 'y', lim.brow * c[e.side === 'L' ? 'browL' : 'browR'])
      write(
        e.brow,
        'rotation',
        lim.tilt * e.tiltSign * c[e.side === 'L' ? 'tiltL' : 'tiltR'],
        { kind: 'root' },
      )
      write(e.cheek, 'y', lim.cheek * c[e.side === 'L' ? 'cheekL' : 'cheekR'])
    }
    const drop = c.jaw * lim.jaw
    write(
      v.jaw.target,
      'scaleY',
      1 + drop / v.jaw.height,
      pointPivot(v.jaw.pivot),
    )
    write(v.mouth.target, 'y', -drop)
    write(
      v.mouth.target,
      'scaleX',
      1 + c.stretch * lim.stretch,
      pointPivot(v.mouth.pivot),
    )
    for (const d of v.mouth.drawings)
      write(d.target, 'visible', Number(d.name === p.drawing))
  }
  const project = parseProject({
    ...base,
    motion: {
      ...base.motion,
      previewDuration: Math.max(
        base.motion.previewDuration,
        take.frames / take.fps,
      ),
      tracks: [...base.motion.tracks, ...channels.values()],
    },
  })
  compileMotion(project.motion)
  const sample = (frame: number): FaceSample => {
    if (!Number.isInteger(frame) || !poses[frame])
      throw Error('Frame outside face take')
    const p = poses[frame]!
    return { ...p, values: { ...p.values } }
  }
  return {
    project,
    sample,
    report: {
      model: rig.model,
      costume: rig.costume,
      frames: take.frames,
      fps: take.fps,
      keys: keyCount,
      tracks: [...channels.keys()],
      revision: fingerprint([project, rig, take]),
      views: [...new Set(poses.map((p) => p.view))],
    },
  }
}
