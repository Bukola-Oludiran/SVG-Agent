// CRITIQUE stage: render the IR (with construction guides), show the PNG to the
// vision model, get a score + targeted IR edits.

import type Anthropic from '@anthropic-ai/sdk'
import { forceToolCall } from './client'
import { CritiqueSchema, critiqueJsonSchema, type Critique } from './schemas'
import type { Mode } from '../modes/types'
import type { Document } from '../ir/types'
import { compileToSvg } from '../compile/resolve'
import { rasterize } from '../raster/rasterize'
import { withGuides } from '../raster/overlay'
import { compositionReport, compositionSummary } from '../design/critique'

/** Render a guide-overlaid PNG of the document as a base64 string. */
export function renderGuidedPng(doc: Document, width = 512): string {
  const { svg } = compileToSvg(doc)
  const guided = withGuides(svg, doc.size)
  const png = rasterize(guided, { width, background: '#ffffff' })
  return Buffer.from(png).toString('base64')
}

export async function critique(
  doc: Document,
  intent: string,
  mode: Mode,
  nodeIds: string[],
): Promise<Critique> {
  const pngBase64 = renderGuidedPng(doc)
  const measured = compositionSummary(compositionReport(doc)) // deterministic aesthetics signal
  const content: Anthropic.ContentBlockParam[] = [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: pngBase64 } },
    {
      type: 'text',
      text:
        `Design intent: ${intent}\n\n` +
        `${measured}\n\n` +
        `Editable node ids: ${nodeIds.length ? nodeIds.join(', ') : '(none have ids)'}\n\n` +
        `Critique the rendered logo against the guides AND the measured composition above, and call emit_critique. ` +
        `Reference only the node ids listed above in your edits.`,
    },
  ]

  return forceToolCall({
    system: mode.criticSystem,
    content,
    toolName: 'emit_critique',
    toolDescription: 'Record the structured critique and the edits that would improve the logo.',
    inputSchema: critiqueJsonSchema(),
    validate: CritiqueSchema,
    effort: 'high',
  })
}
