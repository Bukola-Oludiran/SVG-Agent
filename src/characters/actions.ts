import { z } from 'zod'
import { actionSchema, chainSchema, bakeReach } from '../motion/ik'
import type { StudioProject } from '../motion/core'
import { easingNames } from '../motion/schema'
import { targetIds } from '../film/core'
import { svgAncestry, type Point } from '../motion/spaces'

const name = z.string().min(1)
const num = z.number().finite()
const point = z.tuple([num, num])
const frame = num.int().min(0).max(35999)
const role = z
  .object({
    upper: name,
    lower: name,
    chain: chainSchema,
    hands: z.record(name),
  })
  .strict()
export const characterSchema = z
  .object({
    version: z.literal(1),
    id: name,
    facing: z.enum(['left', 'right']),
    limbs: z.record(role),
    props: z.record(z.object({ target: name, handle: point }).strict()),
    faces: z.record(name).optional(),
  })
  .strict()

// Free keys are offsets from the shoulder. Carry keys are offsets from
// the new handle. Both are measured in units of total limb length.
export const recipeSchema = z
  .object({
    version: z.literal(1),
    id: name,
    limb: name,
    hand: name,
    face: name.optional(),
    fps: num.int().min(1).max(120),
    tolerance: num.nonnegative().optional(),
    keys: z
      .array(
        z
          .object({
            frame,
            origin: z.enum(['root', 'handle']),
            offset: point,
            ease: z.enum(easingNames).optional(),
          })
          .strict(),
      )
      .min(2)
      .max(2048),
    grip: z
      .object({
        prop: name,
        start: frame,
        end: frame,
        rotateWithWrist: z.boolean().optional(),
        blendFrames: num.positive().max(120).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
type Character = z.infer<typeof characterSchema>
type Limb = z.infer<typeof role>
type Recipe = z.infer<typeof recipeSchema>
function span({ root, joint, tip }: Limb['chain']) {
  const n =
    Math.hypot(root[0] - joint[0], root[1] - joint[1]) +
    Math.hypot(joint[0] - tip[0], joint[1] - tip[1])
  if (!Number.isFinite(n) || n < 1e-8) throw Error('Invalid limb length')
  return n
}
function requireRole<T>(map: Record<string, T>, key: string, kind: string): T {
  if (!Object.hasOwn(map, key)) throw Error('Missing ' + kind + ' ' + key)
  return map[key]!
}
const facing = (c: Character) => (c.facing === 'left' ? -1 : 1)
// Dense samples have no long interpolation segment to absorb a change
// in handle position. Use the same moving origin on export and import.
export function gripWeight(
  frame: number,
  start: number,
  end: number,
  blendFrames: number,
) {
  const distance = Math.max(start - frame, frame - end + 1, 0)
  return (1 + Math.cos(Math.PI * Math.min(1, distance / blendFrames))) / 2
}

function blendedOrigin(root: Point, handle: Point, weight: number): Point {
  return [
    root[0] + (handle[0] - root[0]) * weight,
    root[1] + (handle[1] - root[1]) * weight,
  ]
}

export function learnAction(
  source: unknown,
  profile: unknown,
  roles: { limb: string; hand: string; prop?: string; face?: string },
): Recipe {
  const a = actionSchema.parse(source),
    c = characterSchema.parse(profile)
  if (a.plants?.length)
    throw Error(
      'A ground contact needs an explicit destination. Transfer an arm action instead.',
    )
  const limb = requireRole(c.limbs, roles.limb, 'limb')
  requireRole(limb.hands, roles.hand, 'hand drawing')
  if (roles.face) requireRole(c.faces ?? {}, roles.face, 'face drawing')
  if (
    limb.upper !== a.upper ||
    limb.lower !== a.lower ||
    ['root', 'joint', 'tip'].some((k) => {
      const key = k as 'root' | 'joint' | 'tip'
      return a.chain[key].some((v, i) => v !== limb.chain[key][i])
    })
  )
    throw Error('Source landmarks do not match the selected limb')
  const scale = span(a.chain),
    g = a.grip
  if (g) {
    if (!roles.prop) throw Error('Select the prop role for this grip')
    const prop = requireRole(c.props, roles.prop, 'prop')
    if (
      prop.target !== g.target ||
      prop.handle.some((v, i) => v !== g.handle[i])
    )
      throw Error('Source grip does not match the prop')
  }
  const blendFrames =
    g && a.keys.every((k, i) => k.frame === i) ? a.fps / 4 : undefined
  const keys = a.keys.map((k, i) => {
    // Include both interpolation endpoints at pickup and release.
    const atHandle =
      g &&
      (blendFrames
        ? k.frame >= g.start && k.frame < g.end
        : (a.keys[i + 1]?.frame ?? k.frame) >= g.start &&
          (a.keys[i - 1]?.frame ?? k.frame) < g.end)
    const origin = atHandle
      ? g!.handle
      : g && blendFrames
        ? blendedOrigin(
            a.chain.root,
            g.handle,
            gripWeight(k.frame, g.start, g.end, blendFrames),
          )
        : a.chain.root
    return {
      frame: k.frame,
      origin: atHandle ? 'handle' : 'root',
      offset: [
        (facing(c) * (k.point[0] - origin[0])) / scale,
        (k.point[1] - origin[1]) / scale,
      ],
      ease: k.ease,
    }
  })
  return recipeSchema.parse({
    version: 1,
    id: a.id,
    fps: a.fps,
    limb: roles.limb,
    hand: roles.hand,
    face: roles.face,
    tolerance: a.tolerance,
    keys,
    ...(g
      ? {
          grip: {
            prop: roles.prop,
            start: g.start,
            end: g.end,
            rotateWithWrist: g.rotateWithWrist,
            ...(blendFrames ? { blendFrames } : {}),
          },
        }
      : {}),
  })
}

export function mapAction(
  project: StudioProject,
  profile: unknown,
  input: unknown,
) {
  const recipe = recipeSchema.parse(input),
    c = characterSchema.parse(profile)
  const limb = requireRole(c.limbs, recipe.limb, 'limb')
  const hand = requireRole(limb.hands, recipe.hand, 'hand drawing')
  const prop = recipe.grip
    ? requireRole(c.props, recipe.grip.prop, 'prop')
    : undefined
  const ids = targetIds(project)
  const face = recipe.face
    ? requireRole(c.faces ?? {}, recipe.face, 'face drawing')
    : undefined
  for (const [kind, id] of [
    ['hand', hand],
    ['face', face],
    ['prop', prop?.target],
  ] as const) {
    if (id && !ids.has(id))
      throw Error(
        'Supply the missing ' + kind + ' drawing ' + id + ' for ' + c.id,
      )
  }
  if (project.asset.kind === 'svg') {
    const handPath = svgAncestry(project.asset.source)(hand)
    if (!handPath.some((n) => n.id === limb.lower))
      throw Error('The ' + hand + ' drawing must belong to ' + limb.lower)
  }
  const scale = span(limb.chain)
  const action = actionSchema.parse({
    id: recipe.id,
    upper: limb.upper,
    lower: limb.lower,
    chain: limb.chain,
    fps: recipe.fps,
    tolerance: recipe.tolerance,
    keys: recipe.keys.map((k) => {
      const grip = recipe.grip
      const center =
        k.origin === 'handle'
          ? prop?.handle
          : prop && grip?.blendFrames
            ? blendedOrigin(
                limb.chain.root,
                prop.handle,
                gripWeight(k.frame, grip.start, grip.end, grip.blendFrames),
              )
            : limb.chain.root
      if (!center) throw Error('A handle key requires a prop')
      const point: Point = [
        center[0] + facing(c) * k.offset[0] * scale,
        center[1] + k.offset[1] * scale,
      ]
      return { frame: k.frame, point, ease: k.ease }
    }),
    ...(prop && recipe.grip
      ? {
          grip: {
            ...prop,
            start: recipe.grip.start,
            end: recipe.grip.end,
            rotateWithWrist: recipe.grip.rotateWithWrist,
          },
        }
      : {}),
  })
  return { action, recipe, character: c, hand }
}

export function retargetAction(
  project: StudioProject,
  profile: unknown,
  input: unknown,
) {
  const {
    action,
    recipe,
    character: c,
    hand,
  } = mapAction(project, profile, input)
  const result = bakeReach(project, action)
  const tracks = result.project.motion.tracks
    .slice(project.motion.tracks.length)
    .map((t) => t.id)
  return {
    ...result,
    action,
    performance: {
      id: recipe.id,
      tracks,
      facing: c.facing,
      ...(action.grip
        ? {
            grip: {
              hand,
              prop: action.grip.target,
              start: action.grip.start,
              end: action.grip.end,
            },
          }
        : {}),
    },
  }
}
