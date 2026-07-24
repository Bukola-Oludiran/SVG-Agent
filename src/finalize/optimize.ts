// Final SVG cleanup via svgo. Keeps the viewBox and ids (so output stays
// editable/referenceable) while stripping redundant attributes and collapsing
// numeric noise.

import { optimize as svgoOptimize } from 'svgo'

export function optimize(svg: string): string {
  const result = svgoOptimize(svg, {
    multipass: true,
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            removeViewBox: false, // keep it — we rely on it
            cleanupIds: false, // keep ids for editing/patching
          },
        },
      },
    ],
  })
  return result.data
}

/**
 * Preserve editable ids by default, but prune unreferenced leaf ids when a governed delivery
 * budget requires it. Referenced ids (filters, clips, masks, gradients, paths) keep their authored
 * names; only ids with no consumer are removed.
 */
export function optimizeToSourceBudget(svg: string, maxBytes: number): string {
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) throw new Error('maxBytes must be a positive integer')
  const editable = optimize(svg)
  if (Buffer.byteLength(editable) <= maxBytes) return editable
  return svgoOptimize(editable, {
    multipass: true,
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            removeViewBox: false,
            cleanupIds: { minify: false, remove: true },
          },
        },
      },
    ],
  }).data
}
