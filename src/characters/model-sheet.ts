import { z } from 'zod'
import { compose, IDENT, rotateAround, type Mat } from '../coords/mat'
import { fingerprint } from '../film/continuity/schema'
import {
  compileMotion,
  parseProject,
  sampleTrack,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { restTransform, transformPoint, type Point } from '../motion/spaces'
import { inspectSvg } from '../project/artwork'
import { easingNames } from '../motion/schema'

// Names refer to where the drawing faces on the screen. Limb names belong to
// the actor. An actor's left hand stays the same hand in the rear view.
export const facings = [
  'front',
  'front-right',
  'right',
  'back-right',
  'back',
  'back-left',
  'left',
  'front-left',
] as const
export type Facing = (typeof facings)[number]

const name = z.string().regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,95}$/)
const coordinate = z.number().finite().min(-1e7).max(1e7)
const point = z.tuple([coordinate, coordinate])
const frame = z.number().int().min(0).max(35999)
const joint = z
  .object({
    name,
    target: name,
    pivot: point,
    parent: name.optional(),
  })
  .strict()
const socket = z.object({ name, joint: name, point }).strict()
const view = z
  .object({
    name: z.enum(facings),
    target: name,
    joints: z.array(joint).min(1).max(96),
    sockets: z.array(socket).max(64),
  })
  .strict()

const modelSchema = z
  .object({
    version: z.literal(1),
    id: name,
    costume: name,
    artHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional(),
    views: z.array(view).min(1).max(facings.length),
  })
  .strict()

const turnSchema = z
  .object({
    version: z.literal(1),
    model: name,
    costume: name.optional(),
    fps: z.number().int().min(1).max(120),
    frames: z.number().int().min(1).max(36000),
    cues: z
      .array(z.object({ frame, view: z.enum(facings) }).strict())
      .min(1)
      .max(4096),
    attachments: z
      .array(z.object({ target: name, socket: name, point }).strict())
      .min(1)
      .max(12)
      .optional(),
    channels: z
      .array(
        z
          .object({
            joint: name,
            keys: z
              .array(
                z
                  .object({
                    frame,
                    degrees: z.number().finite().min(-360).max(360),
                    ease: z.enum(easingNames).optional(),
                  })
                  .strict(),
              )
              .min(1)
              .max(4096),
          })
          .strict(),
      )
      .max(96),
  })
  .strict()
export type ModelSheet = z.infer<typeof modelSchema>
export type TurnPlan = z.infer<typeof turnSchema>
type Drawing = ModelSheet['views'][number]

function unique(values: string[], label: string) {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) throw Error('Duplicate ' + label + ' ' + value)
    seen.add(value)
  }
}

export function parseModelSheet(input: unknown): ModelSheet {
  const sheet = modelSchema.parse(input)
  unique(
    sheet.views.map((v) => v.name),
    'view',
  )
  unique(
    sheet.views.flatMap((v) => [v.target, ...v.joints.map((j) => j.target)]),
    'drawing target',
  )
  const signature = (v: Drawing) =>
    JSON.stringify([
      v.joints.map((j) => [j.name, j.parent]).sort(),
      v.sockets.map((s) => [s.name, s.joint]).sort(),
    ])
  const expected = signature(sheet.views[0]!)
  for (const v of sheet.views) {
    unique(
      v.joints.map((j) => j.name),
      'joint',
    )
    unique(
      v.sockets.map((s) => s.name),
      'socket',
    )
    const joints = new Map(v.joints.map((j) => [j.name, j]))
    if (v.joints.filter((j) => !j.parent).length !== 1)
      throw Error('Expected one root joint in ' + v.name)
    for (const j of v.joints) {
      let next = j.parent
      const seen = new Set([j.name])
      while (next) {
        if (!joints.has(next))
          throw Error('Unknown parent ' + next + ' in ' + v.name)
        if (seen.has(next)) throw Error('Joint cycle in ' + v.name)
        seen.add(next)
        next = joints.get(next)!.parent
      }
    }
    for (const s of v.sockets)
      if (!joints.has(s.joint))
        throw Error('Unknown socket joint ' + s.joint + ' in ' + v.name)
    if (signature(v) !== expected)
      throw Error('Joint hierarchy or socket bindings differ in ' + v.name)
  }
  return sheet
}

export function parseTurnPlan(input: unknown): TurnPlan {
  const plan = turnSchema.parse(input)
  if (plan.frames > plan.fps * 3600)
    throw Error('Turn exceeds the one-hour Motion limit')
  function timeline(keys: { frame: number }[], label: string) {
    if (
      keys[0]!.frame !== 0 ||
      keys.some(
        (k, i) =>
          k.frame >= plan.frames || (i > 0 && k.frame <= keys[i - 1]!.frame),
      )
    )
      throw Error(
        label + ' must start at frame zero and increase within the plan',
      )
  }
  timeline(plan.cues, 'View cues')
  unique(
    (plan.attachments ?? []).map((a) => a.target),
    'attachment',
  )
  unique(
    plan.channels.map((c) => c.joint),
    'channel',
  )
  for (const c of plan.channels) timeline(c.keys, c.joint)
  return plan
}

export class MissingDrawings extends Error {
  constructor(
    readonly requests: {
      model: string
      costume: string
      view: Facing
      frames: number[]
    }[],
  ) {
    super(
      'Missing drawings: ' +
        requests.map((r) => r.view + ' at frame ' + r.frames[0]).join(', '),
    )
  }
}

// Validate actual SVG ancestry, including anonymous wrappers. A rotation in
// a reflected parent reverses direction. A shear or nonuniform scale would
// turn a circle into an ellipse, so don't promise a rigid joint in that case.
export function inspectModelSheet(project: StudioProject, sheetInput: unknown) {
  const sheet = parseModelSheet(sheetInput)
  const asset = project.asset
  if (asset.kind !== 'svg' || asset.pathRig)
    throw Error('Use a layered SVG cutout project')
  const artHash = fingerprint(asset.source)
  if (sheet.artHash && sheet.artHash !== artHash)
    throw Error('Model sheet artwork has changed')
  const { root, byId } = inspectSvg(asset.source)
  const rest = compileMotion(project.motion)
  const animated = new Set(
    [...rest.tracks, ...rest.spec.presets].map((t) => t.target),
  )
  const owners = new Set(
    sheet.views.flatMap((v) => [v.target, ...v.joints.map((j) => j.target)]),
  )
  const directions = new Map<string, number>()
  function bind(target: string, parent?: string) {
    const el = byId.get(target)
    if (el?.localName !== 'g') throw Error('Missing SVG group ' + target)
    let closest: string | undefined
    let matrix: Mat = IDENT
    for (
      let n: typeof root | null = el;
      n;
      n = n.parentNode as typeof root | null
    ) {
      const id = n.getAttribute('id') ?? ''
      if (n !== root && n.localName !== 'g')
        throw Error('Unsupported drawing ancestor for ' + target)
      if (animated.has(id))
        throw Error('Motion already controls ' + id + ' on ' + target)
      if (
        n.hasAttribute('display') ||
        n.hasAttribute('visibility') ||
        n.hasAttribute('transform-origin') ||
        (n === root && n.hasAttribute('transform'))
      )
        throw Error('Unsupported display or transform on ' + target)
      const opacity = n.getAttribute('opacity')
      if (
        opacity !== null &&
        Number(opacity) !== 1 &&
        !(n === el && !parent && opacity === '0') &&
        !(
          n !== el &&
          sheet.views.some((v) => v.target === id) &&
          opacity === '0'
        )
      )
        throw Error('Unexpected opacity on ' + target)
      if (n !== el) {
        if (closest === undefined && owners.has(id)) closest = id
        matrix = compose(
          restTransform(n.getAttribute('transform') ?? ''),
          matrix,
        )
      }
      if (n === root) break
    }
    if (closest !== parent)
      throw Error(
        'Wrong SVG parent for ' +
          target +
          ' (expected ' +
          (parent ?? 'independent view') +
          ')',
      )
    const [a, b, c, d] = matrix
    const size = Math.hypot(a, b)
    if (
      !matrix.every(Number.isFinite) ||
      size < 1e-8 ||
      Math.abs(size - Math.hypot(c, d)) > size * 1e-8 ||
      Math.abs(a * c + b * d) > size * size * 1e-8
    )
      throw Error('Non-rigid parent space for ' + target)
    directions.set(target, a * d - b * c < 0 ? -1 : 1)
  }
  for (const v of sheet.views) {
    bind(v.target)
    const targets = new Map(v.joints.map((j) => [j.name, j.target]))
    for (const j of v.joints)
      bind(j.target, j.parent ? targets.get(j.parent)! : v.target)
  }
  const missing = facings.filter((f) => !sheet.views.some((v) => v.name === f))
  return { sheet, missing, artHash, directions }
}

export type ModelPose = {
  frame: number
  view: Facing
  joints: Record<string, Point>
  sockets: Record<string, Point>
}

export function bakeTurn(
  project: StudioProject,
  sheetInput: unknown,
  planInput: unknown,
) {
  const plan = parseTurnPlan(planInput)
  const { sheet, missing, artHash, directions } = inspectModelSheet(
    project,
    sheetInput,
  )
  if (
    plan.model !== sheet.id ||
    (plan.costume && plan.costume !== sheet.costume)
  )
    throw Error('Turn belongs to a different model or costume')
  const requests = missing
    .map((view) => ({
      model: sheet.id,
      costume: sheet.costume,
      view,
      frames: plan.cues.filter((c) => c.view === view).map((c) => c.frame),
    }))
    .filter((r) => r.frames.length)
  if (requests.length) throw new MissingDrawings(requests)
  const channels = new Map(plan.channels.map((c) => [c.joint, c.keys]))
  for (const control of channels.keys())
    if (!sheet.views[0]!.joints.some((j) => j.name === control))
      throw Error('Unknown joint ' + control)
  if (
    (plan.cues.length + plan.channels.reduce((n, c) => n + c.keys.length, 0)) *
      sheet.views.length >
    250000
  )
    throw Error('Split this turn into shorter takes')

  const tracks: PropertyTrack[] = []
  const rotations = new Map<string, PropertyTrack>()
  // All views share one clock. A hidden arm already has its next pose when
  // the new drawing becomes visible. The step override also preserves odd
  // frame view changes in a project where other motion runs on twos.
  for (const v of sheet.views) {
    const prefix = 'model:' + sheet.id + ':' + v.name + ':'
    tracks.push({
      id: prefix + 'exposure',
      target: v.target,
      property: 'visible',
      steps: 0,
      keys: plan.cues.map((c) => ({
        time: c.frame / plan.fps,
        value: Number(c.view === v.name),
        ease: 'hold',
      })),
    })
    for (const j of v.joints) {
      const keys = channels.get(j.name)
      if (!keys) continue
      const sign = directions.get(j.target)!
      const track: PropertyTrack = {
        id: prefix + 'joint:' + j.name,
        target: j.target,
        property: 'rotation',
        steps: 0,
        pivot: {
          kind: 'point',
          space: 'document',
          x: j.pivot[0],
          y: j.pivot[1],
        },
        keys: keys.map((k) => ({
          time: k.frame / plan.fps,
          value: k.degrees * sign || 0,
          ease: k.ease ?? 'linear',
        })),
      }
      tracks.push(track)
      rotations.set(j.target, track)
    }
  }
  const exposures = tracks.filter((t) => t.property === 'visible')
  const sample = (frame: number): ModelPose => {
    if (!Number.isInteger(frame) || frame < 0 || frame >= plan.frames)
      throw Error('Frame outside turn')
    const time = frame / plan.fps
    const v = sheet.views.find(
      (_, i) => sampleTrack(exposures[i]!, time) === 1,
    )!
    const names = new Map(v.joints.map((j) => [j.name, j]))
    const world = new Map<string, Mat>()
    function pose(name: string): Mat {
      const cached = world.get(name)
      if (cached) return cached
      const j = names.get(name)!
      const track = rotations.get(j.target)
      const angle = track
        ? sampleTrack(track, time)! * directions.get(j.target)!
        : 0
      const [x, y] = j.pivot
      const m = compose(
        j.parent ? pose(j.parent) : IDENT,
        rotateAround(angle, { x, y }),
      )
      world.set(name, m)
      return m
    }
    return {
      frame,
      view: v.name,
      joints: Object.fromEntries(
        v.joints.map((j) => [j.name, transformPoint(pose(j.name), j.pivot)]),
      ),
      sockets: Object.fromEntries(
        v.sockets.map((s) => [s.name, transformPoint(pose(s.joint), s.point)]),
      ),
    }
  }
  // Independent props are authored in the same rest plane as the viewBox.
  // X and Y remain editable. Hold across a drawing change so a prop never
  // slides toward the *next* drawing while the prior drawing is exposed.
  if (plan.attachments?.length) {
    if (project.asset.kind !== 'svg') throw Error('Expected SVG')
    const { root, byId } = inspectSvg(project.asset.source)
    const rest = compileMotion(project.motion)
    const active = new Set(
      [...rest.tracks, ...rest.spec.presets].map((t) => t.target),
    )
    if (plan.attachments.length * plan.frames > 120000)
      throw Error('Split this attachment pass into shorter takes')
    for (const a of plan.attachments) {
      const node = byId.get(a.target)
      if (!sheet.views[0]!.sockets.some((s) => s.name === a.socket))
        throw Error('Unknown socket ' + a.socket)
      if (
        node?.localName !== 'g' ||
        node.parentNode !== root ||
        node.hasAttribute('display') ||
        node.hasAttribute('visibility') ||
        (node.hasAttribute('opacity') &&
          !(parseFloat(node.getAttribute('opacity')!) > 0)) ||
        node.getAttribute('data-motion-units') !== 'document' ||
        active.has(a.target) ||
        sheet.views.some(
          (v) =>
            v.target === a.target ||
            v.joints.some((j) => j.target === a.target),
        )
      )
        throw Error(
          'Use an independent top-level prop with document units: ' + a.target,
        )
      for (const v of sheet.views) {
        let ancestor = byId.get(v.target)?.parentNode
        while (ancestor && ancestor !== root) {
          if (ancestor === node) throw Error('A prop cannot contain its actor')
          ancestor = ancestor.parentNode
        }
      }
    }
    const poses = Array.from({ length: plan.frames }, (_, f) => sample(f))
    for (const a of plan.attachments) {
      const reference = sheet.views[0]!
      const jumps = new Set<number>()
      let joint: string | undefined = reference.sockets.find(
        (s) => s.name === a.socket,
      )!.joint
      while (joint) {
        const keys = channels.get(joint) ?? []
        for (let i = 1; i < keys.length; i++)
          if (keys[i - 1]!.ease === 'hold') jumps.add(keys[i]!.frame)
        joint = reference.joints.find((j) => j.name === joint)!.parent
      }
      for (const property of ['x', 'y'] as const) {
        const axis = property === 'x' ? 0 : 1
        tracks.push({
          id: 'model:' + sheet.id + ':prop:' + a.target + ':' + property,
          target: a.target,
          property,
          steps: 0,
          keys: poses.map((pose, f) => ({
            time: f / plan.fps,
            value:
              (axis === 1 ? -1 : 1) *
              (pose.sockets[a.socket]![axis] - a.point[axis]),
            ease:
              jumps.has(f + 1) || pose.view !== poses[f + 1]?.view
                ? 'hold'
                : 'linear',
          })),
        })
      }
    }
  }
  const baked = parseProject({
    ...project,
    motion: {
      ...project.motion,
      previewDuration:
        project.motion.tracks.length ||
        project.motion.presets.length ||
        project.motion.sequences.length
          ? Math.max(plan.frames / plan.fps, project.motion.previewDuration)
          : plan.frames / plan.fps,
      tracks: [...project.motion.tracks, ...tracks],
    },
  })
  compileMotion(baked.motion)
  return {
    project: baked,
    sample,
    report: {
      model: sheet.id,
      costume: sheet.costume,
      artHash,
      missing,
      revision: fingerprint([sheet, plan, baked]),
      frames: plan.frames,
      fps: plan.fps,
      tracks: tracks.map((t) => t.id),
      views: sheet.views.map((v) => v.name),
    },
  }
}
