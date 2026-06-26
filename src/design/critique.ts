// B5 — deterministic composition metrics. The artist-grade critic's "construction guide" analog: the
// magenta overlay lets the vision model judge symmetry; this gives it MEASURED aesthetics (balance,
// coverage, weight hierarchy) so it judges composition with numbers, not vibes. Pure + deterministic
// (resvg renders deterministically), so the loop is FALSIFIABLE in CI without an API key: a lopsided
// composition flags `balanced:false`; a flat one flags `hasWeightHierarchy:false`.

import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../compile/resolve'
import type { Document, Shape } from '../ir/types'

export interface CompositionReport {
  coverage: number // ink fraction of the canvas (0..1)
  centroid: { x: number; y: number } // ink centre of mass, normalized y-up [-1,1]
  balanceOffset: number // |centroid| — 0 = optically centred
  leftRight: number // |left − right| ink mass / total (0 = L/R symmetric)
  topBottom: number // |top − bottom| ink mass / total
  weightTiers: number // distinct stroke widths in the IR
  elementCount: number // leaf shapes (non group/symmetry)
  balanced: boolean // centroid within tolerance of centre
  hasWeightHierarchy: boolean // ≥2 stroke tiers, or too few/fill-only to need them
  notes: string[] // human-readable design problems, ready to drop into the critic prompt
}

function walk(s: Shape, visit: (s: Shape) => void): void {
  visit(s)
  if (s.kind === 'group') for (const c of s.children) walk(c, visit)
  else if (s.kind === 'symmetry') walk(s.child, visit)
}

const BALANCE_TOL = 0.22

/** Measure a document's composition from its deterministic raster + IR. `size` = analysis resolution. */
export function compositionReport(doc: Document, opts: { size?: number } = {}): CompositionReport {
  const px = opts.size ?? 128
  const { svg } = compileToSvg(doc)
  // Render on a forced WHITE background — exactly what the critic's guided PNG uses — so the metric
  // measures the mark as the critic sees it AND dark/black ink is never mistaken for the background
  // (a transparent canvas would make black ink RGB ≈ the [0,0,0] of a transparent pixel).
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: px }, background: 'white' }).render()
  const { pixels, width, height } = img
  const bg = [255, 255, 255]
  let total = 0
  let sx = 0
  let sy = 0
  let left = 0
  let right = 0
  let top = 0
  let bottom = 0
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const idx = (j * width + i) * 4
      if ((pixels[idx + 3] ?? 0) < 16) continue // transparent
      const diff = Math.abs((pixels[idx] ?? 0) - bg[0]!) + Math.abs((pixels[idx + 1] ?? 0) - bg[1]!) + Math.abs((pixels[idx + 2] ?? 0) - bg[2]!)
      if (diff < 24) continue // ~background, not ink
      total++
      const nx = ((i + 0.5) / width) * 2 - 1
      const ny = 1 - ((j + 0.5) / height) * 2 // y-up
      sx += nx
      sy += ny
      if (nx < 0) left++
      else right++
      if (ny > 0) top++
      else bottom++
    }
  }
  const coverage = total / (width * height)
  const centroid = total ? { x: sx / total, y: sy / total } : { x: 0, y: 0 }
  const balanceOffset = Math.hypot(centroid.x, centroid.y)
  const leftRight = total ? Math.abs(left - right) / total : 0
  const topBottom = total ? Math.abs(top - bottom) / total : 0

  const widths = new Set<number>()
  let elementCount = 0
  walk(doc.root, (s) => {
    if (s.kind !== 'group' && s.kind !== 'symmetry') elementCount++
    const w = s.paint?.strokeWidth
    if (w != null) widths.add(Math.round(w * 1000) / 1000)
  })
  const weightTiers = widths.size
  const balanced = balanceOffset < BALANCE_TOL
  // A fill-only mark (no strokes) or a 1–2 element mark needs no stroke-weight hierarchy.
  const hasWeightHierarchy = weightTiers === 0 || elementCount <= 2 || weightTiers >= 2

  const notes: string[] = []
  if (total === 0) notes.push('the canvas is empty — nothing renders')
  if (!balanced) notes.push(`mass is pulled toward (${centroid.x.toFixed(2)}, ${centroid.y.toFixed(2)}) — recentre it on the optical centre`)
  if (total > 0 && coverage < 0.03) notes.push('the mark is very small (fills <3% of the frame) — scale it up')
  if (coverage > 0.6) notes.push('the mark is very heavy (fills >60% of the frame) — give it breathing room')
  if (weightTiers === 1 && elementCount > 2) notes.push(`one stroke weight across ${elementCount} elements — add a weight hierarchy (heavier frame, lighter detail)`)

  return { coverage, centroid, balanceOffset, leftRight, topBottom, weightTiers, elementCount, balanced, hasWeightHierarchy, notes }
}

/** One-line summary of the measured composition, for injection into the critic prompt. */
export function compositionSummary(r: CompositionReport): string {
  return (
    `MEASURED COMPOSITION (judge with these, don't eyeball): ` +
    `coverage ${(r.coverage * 100).toFixed(1)}%, centroid (${r.centroid.x.toFixed(2)}, ${r.centroid.y.toFixed(2)}), ` +
    `balanceOffset ${r.balanceOffset.toFixed(2)} (${r.balanced ? 'balanced' : 'UNBALANCED'}), ` +
    `L/R ${r.leftRight.toFixed(2)}, T/B ${r.topBottom.toFixed(2)}, ` +
    `${r.weightTiers} stroke weight tier(s) across ${r.elementCount} elements${r.hasWeightHierarchy ? '' : ' (NO weight hierarchy)'}.` +
    (r.notes.length ? ` Problems: ${r.notes.join('; ')}.` : '')
  )
}
