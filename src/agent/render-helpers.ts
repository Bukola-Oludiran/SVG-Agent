// Shared agent-tool render helpers — factored out of tools.ts so BOTH the MoonXML agent (makeTools) and
// the design-vocabulary agent (makeDesignTools) emit identical PNGs (no overlay/scale drift between the
// two surfaces).

import { rasterize } from '../raster/rasterize'
import type { Shape } from '../ir/types'

/** Total shape-node count under a shape (group/symmetry counted + recursed). */
export function countShapes(s: Shape): number {
  if (s.kind === 'group') return 1 + s.children.reduce((n, c) => n + countShapes(c), 0)
  if (s.kind === 'symmetry') return 1 + countShapes(s.child)
  return 1
}

/** Rasterize an SVG to a base64 PNG image content block (capped at 512px), white background. */
export function pngToImageContent(svg: string, size: number): { type: 'image'; data: string; mimeType: string } {
  const png = rasterize(svg, { width: Math.min(size, 512), background: '#ffffff' })
  return { type: 'image', data: Buffer.from(png).toString('base64'), mimeType: 'image/png' }
}
