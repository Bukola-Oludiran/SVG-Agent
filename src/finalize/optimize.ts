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
