// PLAN stage: brief -> DesignSpec.

import { forceToolCall } from './client'
import { DesignSpecSchema, designSpecJsonSchema, type DesignSpec } from './schemas'
import { ensureLegiblePalette } from './palette'
import type { Mode } from '../modes/types'

export async function planBrief(brief: string, mode: Mode): Promise<DesignSpec> {
  const spec = await forceToolCall({
    system: mode.planSystem,
    content: `Brief: ${brief}\n\nProduce the design plan by calling emit_spec.`,
    toolName: 'emit_spec',
    toolDescription: 'Record the structured design plan for the logo.',
    inputSchema: designSpecJsonSchema(),
    validate: DesignSpecSchema,
    effort: 'high',
  })
  // Deterministic legibility guarantee: a no-op when the model's palette already clears AA contrast,
  // otherwise inserts a derived legible ink (so the critic never has to eyeball a broken pairing).
  return ensureLegiblePalette(spec)
}
