// PLAN stage: brief -> DesignSpec.

import type Anthropic from '@anthropic-ai/sdk'
import { forceToolCall } from './client'
import { DesignSpecSchema, designSpecJsonSchema, type DesignSpec } from './schemas'
import { ensureLegiblePalette } from './palette'
import type { Mode } from '../modes/types'

/** An optional reference image (e.g. a hand sketch) the planner translates into the design plan. */
export interface RefImage {
  base64: string
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'
}

export async function planBrief(brief: string, mode: Mode, refImage?: RefImage): Promise<DesignSpec> {
  // With a reference image, the planner SEES the sketch and translates its composition + motifs into the
  // structured plan (cleaned into a polished logo — NOT a literal pen-stroke trace). Text-only otherwise.
  const content: string | Anthropic.ContentBlockParam[] = refImage
    ? [
        { type: 'image', source: { type: 'base64', media_type: refImage.mediaType, data: refImage.base64 } },
        {
          type: 'text',
          text:
            `The image above is a REFERENCE SKETCH for the logo. Brief: ${brief}\n\n` +
            `Produce the design plan by calling emit_spec. Capture the sketch's composition, motifs, and ` +
            `their placement, but redraw it as a clean, balanced, polished vector logo — do not trace pen strokes literally.`,
        },
      ]
    : `Brief: ${brief}\n\nProduce the design plan by calling emit_spec.`
  const spec = await forceToolCall({
    system: mode.planSystem,
    content,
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
