// P2 visual proof: a fine-detail scene + a magnifying loupe over its center. Renders an A/B PNG pair
// (scene-only vs scene+loupe) so the crisp vector magnification + glass meniscus + glint are visible.
import { writeFileSync, mkdirSync } from 'node:fs'
import { compileToSvg } from '../src/compile/resolve'
import { rasterize } from '../src/raster/rasterize'
import type { Document, Shape } from '../src/ir/types'

// A field of small dots (fine detail to magnify) + a thin word, on a dark card.
const dots: Shape[] = []
for (let r = -4; r <= 4; r++) {
  for (let c = -4; c <= 4; c++) {
    const hue = ((r + 4) * 9 + (c + 4) * 20) % 360
    dots.push({ kind: 'circle', center: { x: c * 0.1, y: r * 0.1 }, r: 0.022, paint: { fill: { kind: 'hsl', h: hue, s: 70, l: 55 } } })
  }
}
const scene: Shape[] = [
  { kind: 'rect', center: { x: 0, y: 0 }, width: 2, height: 2, paint: { fill: { kind: 'hex', value: '#0e1320' } } },
  ...dots,
  { kind: 'text', at: { x: 0, y: -0.62 }, content: 'PICASSO', fontSize: 0.09, fontWeight: 700, paint: { fill: { kind: 'hex', value: '#e8eef9' } } },
]

const loupe: Shape = {
  kind: 'lens', center: { x: 0.08, y: 0.06 }, radius: 0.42, magnify: 2.6,
  children: [...dots], // the loupe re-magnifies the same dot field crisply (vectors, not pixels)
}

const loupeVig: Shape = { ...loupe, center: { x: 0.08, y: 0.06 }, vignette: 0.85 } as Shape

const docScene: Document = { size: 640, root: { kind: 'group', children: scene } }
const docLoupe: Document = { size: 640, root: { kind: 'group', children: [...scene, loupe] } }
const docVig: Document = { size: 640, root: { kind: 'group', children: [...scene, loupeVig] } }

mkdirSync('out/lens-p2', { recursive: true })
for (const [name, doc] of [['scene', docScene], ['loupe', docLoupe], ['loupe-vignette', docVig]] as const) {
  const { svg, warnings } = compileToSvg(doc)
  if (warnings.length) console.error(`${name} warnings:`, warnings.join('; '))
  writeFileSync(`out/lens-p2/${name}.svg`, svg)
  writeFileSync(`out/lens-p2/${name}.png`, rasterize(svg, { width: 640 }))
  console.log(`wrote out/lens-p2/${name}.png`)
}
