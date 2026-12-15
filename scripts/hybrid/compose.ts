import { bakeTurn } from '../../src/characters/turn'
import { bakeStage } from '../../src/spatial/compile'
import { addSet } from '../../src/spatial/hybrid'
import { parseStage } from '../../src/spatial/schema'
import type { courier } from './demo.mts'
export type Setup = Omit<ReturnType<typeof courier>, 'timing'>
export function compose(input: Setup) {
  const { base, rig, plan, turn, set } = input
  const { stage } = parseStage(input.stage, rig, plan)
  if (turn.frames !== plan.frames || turn.fps !== plan.fps)
    throw Error('Body and turn clocks must agree')
  const spatial = bakeStage(base, rig, plan, stage)
  const { project: cast, report } = bakeTurn(spatial.project, turn)
  const project = addSet(cast, stage, set, plan)
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  return { stage, project, projection: project.asset.projection!, report }
}
