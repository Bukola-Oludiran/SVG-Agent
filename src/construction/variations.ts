import type { ConstructionPlan } from './index'
import type { Variation } from './board'
import { expressions, type Expression } from './expression'
import { editItems } from './recipe'
import { viewSchema } from './space'

type Three = [Variation, Variation, Variation]
export const comparisonLabels = {
  expressions: 'Expressions',
  grips: 'Handle sizes',
  sweep: 'Wing sweep',
  bodies: 'Vehicle body',
  turns: 'Viewing angle',
  passes: 'Construction passes',
  media: 'Line media',
}
export type Comparison = keyof typeof comparisonLabels

/** Pick a preset for the first compatible subject. Save the actual values
 * in the plan so an agent can edit each tile and the source can travel. */
export function comparisonOptions(plan: ConstructionPlan): Comparison[] {
  const choices: Comparison[] = []
  if (plan.items.some((i) => i.type === 'head' || (i.type === 'figure' && i.finish !== 'masses')))
    choices.push('expressions')
  if (plan.items.some((i) => i.type === 'hand' && i.grasp)) choices.push('grips')
  if (plan.items.some((i) => i.type === 'aircraft')) choices.push('sweep')
  if (plan.items.some((i) => i.type === 'vehicle')) choices.push('bodies')
  return [...choices, 'turns', 'passes', 'media']
}
function alternatives(plan: ConstructionPlan, name: string, id?: string): Three {
  const pieces = plan.items.filter((i) => !id || i.id === id)
  if (name === 'turns')
    return [
      { name: 'earlier', turn: -27 },
      { name: 'later', turn: 19 },
      { name: 'reverse', turn: 64 },
    ]
  if (name === 'passes')
    return [
      { name: 'structure', layers: ['gesture', 'landmarks', 'forms', 'ink'] },
      { name: 'outline', layers: ['ink'] },
      { name: 'planes', layers: ['values'], mode: 'planes' },
    ]
  if (name === 'media')
    return [
      { name: 'graphite', layers: ['ink'], medium: 'graphite' },
      { name: 'ballpoint', layers: ['ink'], medium: 'ballpoint' },
      { name: 'brush', layers: ['ink'], medium: 'brush' },
    ]
  const select = (name: string, key: string, fields: Record<string, unknown>): Variation => ({
    name,
    items: { [key]: fields },
  })
  if (name === 'expressions') {
    const s = pieces.find((i) => i.type === 'head' || (i.type === 'figure' && i.finish !== 'masses'))
    if (!s) throw Error('Choose a head or a figure with facial features')
    const change = (e: Expression) => {
      const preset = expressions[e]
      // Explicit values reset both sides even when the source is a wink.
      const patch = { ...preset, lids: { left: preset.blink, right: preset.blink, ...preset.lids } }
      return select(e, s.id, s.type === 'head' ? patch : { face: patch })
    }
    return [change('doubt'), change('wonder'), change('wink')]
  }
  if (name === 'grips') {
    const hand = pieces.find((i) => i.type === 'hand' && i.grasp)
    if (!hand) throw Error('Choose a hand with a cylindrical grasp')
    const size = (name: string, radius: number) => select(name, hand.id, { grasp: { radius } })
    return [size('narrow', 0.057), size('wide', 0.11), size('broad', 0.143)]
  }
  if (name === 'sweep') {
    const s = pieces.find((i) => i.type === 'aircraft')
    if (!s) throw Error('Choose an aircraft for wing sweep')
    return [
      select('forward', s.id, { sweep: -16 }),
      select('straight', s.id, { sweep: 0 }),
      select('swept', s.id, { sweep: 39 }),
    ]
  }
  if (name === 'bodies') {
    const s = pieces.find((i) => i.type === 'vehicle')
    if (!s) throw Error('Choose a vehicle to vary the body')
    return [
      select('compact', s.id, { purpose: 'coupe', overhang: 0.85, tumblehome: 10 }),
      select('cargo', s.id, { purpose: 'delivery', overhang: 1.35, tumblehome: 6 }),
      select('utility', s.id, { purpose: 'expedition', overhang: 1.14, tumblehome: 14 }),
    ]
  }
  throw Error('Choose a comparison from ' + Object.keys(comparisonLabels).join(', '))
}
export function comparisonSheet(plan: ConstructionPlan, name?: string, id?: string): ConstructionPlan {
  const { margin, lines, pins } = plan.sheet ?? {}
  const choices = alternatives(plan, name ?? comparisonOptions(plan)[0]!, id)
  return { ...plan, sheet: { kind: 'compare', margin, lines, pins, choices } }
}

/** Each edit starts from the same drawing. No tile can contain a new
 * sheet, add parts, delete parts, or change its neighbors. */
export function applyVariation(base: ConstructionPlan, s: Variation): ConstructionPlan {
  const { sheet: _, ...copy } = base
  const items = editItems(copy, s.items ?? {})
  if (items.length !== base.items.length) throw Error('Keep all item ids on the comparison sheet')
  return {
    ...copy,
    items,
    camera: { ...copy.camera, azimuth: viewSchema.parse(copy.camera ?? {}).azimuth + (s.turn ?? 0) },
    medium: s.medium ?? base.medium,
    layers: s.layers ?? base.layers,
    weight: s.weight ?? base.weight,
    light: s.mode ? { ...base.light, mode: s.mode } : base.light,
  }
}
