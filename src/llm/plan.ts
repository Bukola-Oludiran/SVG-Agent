// PLAN stage: brief -> DesignSpec.

import { forceToolCall } from './client'
import { DesignSpecSchema, designSpecJsonSchema, type DesignSpec } from './schemas'
import type { Mode } from '../modes/types'

export async function planBrief(brief: string, mode: Mode): Promise<DesignSpec> {
  return forceToolCall({
    system: mode.planSystem,
    content: `Brief: ${brief}\n\nProduce the design plan by calling emit_spec.`,
    toolName: 'emit_spec',
    toolDescription: 'Record the structured design plan for the logo.',
    inputSchema: designSpecJsonSchema(),
    validate: DesignSpecSchema,
    effort: 'high',
  })
}
