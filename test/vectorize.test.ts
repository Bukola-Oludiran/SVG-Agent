// Picasso vectorization — a decomposed raster part (named RGBA cutout) → editable Sanji IR. The lane
// the ASA-V5 decomposition (scopper) feeds: each named, alpha-masked cutout is traced into colour-layered
// vector paths and wrapped in a named group. Deterministic, no model/key. The decisive claim: the tracer
// recovers COLOUR LAYERS (an inner colour becomes its own path), not just a flat silhouette.

import { describe, expect, it } from 'vitest'
import { vectorizeParts, layeredTracer, traceContours, simplifyClosed } from '../src/vectorize'
import { validateDocument } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'
import { SvgAgent } from '../src/engine'
import type { Pt, PixelSource, TracePart } from '../src/vectorize'

function blank(size: number): PixelSource {
  return { data: new Uint8ClampedArray(size * size * 4), width: size, height: size }
}
function fillDisc(ps: PixelSource, cx: number, cy: number, r: number, rgb: [number, number, number]): void {
  const { data, width: W, height: H } = ps
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
    const j = (y * W + x) * 4
    data[j] = rgb[0]; data[j + 1] = rgb[1]; data[j + 2] = rgb[2]; data[j + 3] = 255
  }
}
const hexToRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

/** A red disc with a blue disc over its center — a ring + a core (two colour regions). */
function redBlueDisc(size = 48): PixelSource {
  const ps = blank(size)
  fillDisc(ps, size / 2, size / 2, size * 0.38, [200, 40, 40])
  fillDisc(ps, size / 2, size / 2, size * 0.16, [40, 40, 200])
  return ps
}

/** Even-odd point-in-polygons over corner-space loops at pixel center (px+0.5, py+0.5). */
function inside(loops: Pt[][], px: number, py: number): boolean {
  const x = px + 0.5, y = py + 0.5
  let c = false
  for (const loop of loops) {
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const a = loop[i]!, b = loop[j]!
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
    }
  }
  return c
}

describe('Picasso vectorization (decomposed raster part → Sanji IR)', () => {
  it('traceContours + simplifyClosed turn a solid square into one 4-corner rectangle', () => {
    const W = 20, H = 20
    const mask = new Uint8Array(W * H)
    for (let y = 5; y <= 14; y++) for (let x = 5; x <= 14; x++) mask[y * W + x] = 1
    const loops = traceContours(mask, W, H)
    expect(loops.length).toBe(1)
    const simp = simplifyClosed(loops[0]!, 1)
    expect(simp.length).toBe(4)
    const xs = simp.map((p) => p.x), ys = simp.map((p) => p.y)
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([5, 15, 5, 15])
  })

  it('DECISIVE: the tracer recovers COLOUR LAYERS — an inner colour becomes its own (smaller) path, not a flat silhouette', () => {
    const layers = layeredTracer(redBlueDisc(), { colors: 4 })
    expect(layers.length).toBeGreaterThanOrEqual(2)
    const red = layers.find((l) => { const [r, g, b] = hexToRgb(l.fill); return r > g && r > b })
    const blue = layers.find((l) => { const [r, g, b] = hexToRgb(l.fill); return b > r && b > g })
    expect(red).toBeDefined()
    expect(blue).toBeDefined()
    // the blue core is smaller than the red region → a real inner layer
    const area = (ls: typeof layers[number]) => ls.contours.reduce((s, loop) => {
      let a = 0; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) a += loop[j]!.x * loop[i]!.y - loop[i]!.x * loop[j]!.y; return s + Math.abs(a)
    }, 0)
    expect(area(blue!)).toBeLessThan(area(red!))
  })

  it('the traced silhouette covers the opaque raster (vector ≈ raster, IoU-ish > 0.9)', () => {
    const cut = redBlueDisc(64)
    const { data, width: W, height: H } = cut
    const mask = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) mask[i] = (data[i * 4 + 3] ?? 0) >= 128 ? 1 : 0
    const loops = traceContours(mask, W, H).map((l) => simplifyClosed(l, 1))
    let opaque = 0, covered = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue
      opaque++
      if (inside(loops, x, y)) covered++
    }
    expect(covered / opaque).toBeGreaterThan(0.9)
  })

  it('vectorizeParts emits a valid Sanji IR Document — a named group per part in draw order, each with paths', () => {
    const parts: TracePart[] = [
      { name: 'body', drawOrder: 1, cutout: redBlueDisc(48) },
      { name: 'head', drawOrder: 2, cutout: (() => { const p = blank(48); fillDisc(p, 24, 16, 8, [60, 200, 90]); return p })() },
    ]
    const doc = vectorizeParts(parts)
    const v = validateDocument(doc)
    expect(v.ok).toBe(true)
    expect(doc.root.children.map((c) => c.id)).toEqual(['body', 'head']) // back-to-front by drawOrder
    for (const g of doc.root.children) {
      expect(g.kind).toBe('group')
      const grp = g as { kind: 'group'; children: { kind: string }[] }
      expect(grp.children.length).toBeGreaterThanOrEqual(1)
      expect(grp.children.every((c) => c.kind === 'path')).toBe(true)
    }
    const { svg } = compileToSvg(doc)
    expect(svg).toContain('<svg')
    expect(svg).toContain('<path')
  })

  it('a true HOLE cuts under even-odd: an annulus leaves its center empty', () => {
    // red ring with a TRANSPARENT center (alpha 0) — a genuine hole, unlike a filled inner disc
    const size = 48, ps = blank(size)
    fillDisc(ps, size / 2, size / 2, size * 0.4, [200, 40, 40])
    fillDisc(ps, size / 2, size / 2, size * 0.18, [0, 0, 0]) // overwrite center back to transparent
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if ((x - size / 2) ** 2 + (y - size / 2) ** 2 <= (size * 0.18) ** 2) ps.data[(y * size + x) * 4 + 3] = 0
    }
    const mask = new Uint8Array(size * size)
    for (let i = 0; i < size * size; i++) mask[i] = (ps.data[i * 4 + 3] ?? 0) >= 128 ? 1 : 0
    const loops = traceContours(mask, size, size).map((l) => simplifyClosed(l, 1))
    expect(loops.length).toBe(2) // outer boundary + inner hole
    expect(inside(loops, size / 2, size / 2)).toBe(false) // the hole is NOT filled (even-odd)
    expect(inside(loops, size / 2, Math.round(size * 0.5 + size * 0.3))).toBe(true) // a ring pixel IS filled
  })

  it('orientation is correct: a TOP-LEFT raster block maps to the top-left of normalized space (no mirror, y-up)', () => {
    const size = 40, ps = blank(size)
    for (let y = 2; y <= 12; y++) for (let x = 2; x <= 12; x++) { // top-left in pixel space (row 0 = top)
      const j = (y * size + x) * 4
      ps.data[j] = 180; ps.data[j + 3] = 255
    }
    const doc = vectorizeParts([{ name: 'corner', drawOrder: 0, cutout: ps }])
    const pts: { x: number; y: number }[] = []
    for (const g of doc.root.children) for (const child of (g as { children: { kind: string; commands?: { to?: { x: number; y: number } }[] }[] }).children) {
      for (const cmd of child.commands ?? []) if (cmd.to) pts.push(cmd.to)
    }
    expect(pts.length).toBeGreaterThan(0)
    expect(Math.max(...pts.map((p) => p.x))).toBeLessThan(0) // entirely LEFT half (x<0)
    expect(Math.min(...pts.map((p) => p.y))).toBeGreaterThan(0) // entirely UPPER half (y>0, y-up)
  })

  it('is deterministic — same parts → identical IR', () => {
    const parts: TracePart[] = [{ name: 'body', drawOrder: 0, cutout: redBlueDisc() }]
    expect(vectorizeParts(parts)).toEqual(vectorizeParts(parts))
  })

  it('round-trips through the SvgAgent facade (vectorize → compile, no key)', () => {
    const agent = new SvgAgent()
    const doc = agent.vectorize([{ name: 'wing', drawOrder: 0, cutout: redBlueDisc() }])
    const { svg } = agent.compile(doc)
    expect(svg).toContain('<svg')
    expect(svg.length).toBeGreaterThan(80)
  })
})
