import type { ConstructionPlan } from './index'
import type { FaceStyle } from './head'

/** Each choice is a small, editable group of drawing controls. Preserve
 * the character’s identity, gaze, head transform and any attached props. */
type Performance = Pick<
  FaceStyle,
  'smile' | 'brow' | 'browTilt' | 'mouthTilt' | 'mouth' | 'purse' | 'blink' | 'lids'
>
export const expressions = {
  delight: {
    smile: 0.98,
    brow: 0.52,
    browTilt: -0.27,
    mouthTilt: 0.08,
    mouth: 0.88,
    purse: 0,
    blink: 0.08,
    lids: {},
  },
  wonder: {
    smile: 0.07,
    brow: 0.97,
    browTilt: 0.12,
    mouthTilt: 0,
    mouth: 0.81,
    purse: 0.916,
    blink: 0,
    lids: {},
  },
  doubt: {
    smile: -0.39,
    brow: 0.57,
    browTilt: -0.94,
    mouthTilt: 0.415,
    mouth: 0.035,
    purse: 0.31,
    blink: 0.15,
    lids: { left: 0.31, right: 0.07 },
  },
  resolve: {
    smile: -0.083,
    brow: -0.98,
    browTilt: 0.145,
    mouthTilt: -0.24,
    mouth: 0,
    purse: 0.18,
    blink: 0.29,
    lids: {},
  },
  relief: {
    smile: 0.69,
    brow: 0.59,
    browTilt: 0.24,
    mouthTilt: 0.09,
    mouth: 0.12,
    purse: 0.27,
    blink: 1,
    lids: {},
  },
  wink: {
    smile: 0.98,
    brow: 0.46,
    browTilt: 0.72,
    mouthTilt: -0.48,
    mouth: 0.66,
    purse: 0.01,
    blink: 0,
    lids: { left: 0.11, right: 1 },
  },
} satisfies Record<string, Performance>
export type Expression = keyof typeof expressions
export function poseExpression(input: ConstructionPlan, name: string, id?: string): ConstructionPlan {
  if (!Object.hasOwn(expressions, name))
    throw Error('Choose an expression from ' + Object.keys(expressions).join(', '))
  const actors = input.items.filter((s) => (s.type === 'figure' || s.type === 'head') && (!id || s.id === id))
  if (actors.length !== 1) throw Error('Choose a single head or figure by id for the expression')
  const actor = actors[0]!
  const look = expressions[name as Expression]
  const fields = { ...look, ...((actor.type === 'figure' ? actor.face?.acting : actor.type === 'head' && actor.acting) ? { acting: undefined } : {}), lids: { ...look.lids } }
  if (actor.type === 'figure' && actor.finish === 'masses')
    throw Error('Use a figure or planes finish to show the expression')
  const items = input.items.map((s) =>
    s !== actor ? s : s.type === 'figure' ? { ...s, face: { ...s.face, ...fields } } : { ...s, ...fields },
  )
  return { ...input, items }
}
