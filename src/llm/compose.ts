// COMPOSE stage: DesignSpec -> validated IR Document (forced tool-call against
// the IR JSON Schema; zod re-validates and the helper retries on mismatch).

import { forceToolCall, preferFlatSchema } from './client'
import { DocumentSchema, documentJsonSchema, documentFlatJsonSchema } from '../ir/schema'
import type { Document } from '../ir/types'
import type { DesignSpec } from './schemas'
import type { Mode } from '../modes/types'

export async function compose(spec: DesignSpec, mode: Mode): Promise<Document> {
  const brief = [
    `Concept: ${spec.concept}`,
    `Rationale: ${spec.rationale}`,
    `Palette: ${spec.palette.map((p) => `${p.name}=${p.hex}`).join(', ')}`,
    `Icon: ${spec.iconIdea}`,
    `Symmetry plan: ${spec.symmetryPlan}`,
    spec.wordmark ? `Wordmark: ${spec.wordmark}` : '',
    spec.typography ? `Typography: ${spec.typography}` : '',
    `Background: ${spec.background}`,
    '',
    'Author the IR document by calling emit_document. Define the palette colors and reference them.',
  ]
    .filter(Boolean)
    .join('\n')

  const doc = await forceToolCall({
    system: mode.composeSystem,
    content: brief,
    toolName: 'emit_document',
    toolDescription:
      'Emit the SVG scene-graph IR document (normalized center-origin coordinates; use symmetry nodes for repetition).',
    // Recursion-averse backends (PI/OpenAI) get the depth-capped flat schema; the full
    // recursive DocumentSchema still validates the result either way.
    inputSchema: preferFlatSchema() ? documentFlatJsonSchema() : documentJsonSchema(),
    validate: DocumentSchema,
    effort: 'high',
    maxTokens: 16000, // the flat IR can be large; give thinking models room to finish the tool call
  })
  return doc as unknown as Document
}
