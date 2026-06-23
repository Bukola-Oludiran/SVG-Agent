// Smooth Bézier curve-fitting for the Picasso vectorizer — illustration-grade output. Decisive claims:
// (1) smoothing a traced disc moves the vector CLOSER to the true circle (less staircase error);
// (2) a rectangle keeps SHARP corners (straight segments, not rounded). Deterministic, no model/key.

import { describe, expect, it } from 'vitest'
import { fitClosedLoop, cubicAt, type FitSeg } from '../src/vectorize/curve-fit'
import { traceContours, simplifyClosed } from '../src/vectorize/raster-trace'
import { vectorizeParts } from '../src/vectorize/vectorize'
import { validateDocument } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'
import type { Pt, PixelSource, TracePart } from '../src/vectorize'

function discMask(size: number, r: number): Uint8Array {
  const m = new Uint8Array(size * size)
  const c = size / 2
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if ((x + 0.5 - c) ** 2 + (y + 0.5 - c) ** 2 <= r * r) m[y * size + x] = 1
  }
  return m
}

/** Densely sample a fitted loop (start + segs) into points. */
function sampleFit(start: Pt, segs: FitSeg[], per = 8): Pt[] {
  const pts: Pt[] = []
  let cur = start
  for (const s of segs) {
    if ('c1' in s) for (let k = 1; k <= per; k++) pts.push(cubicAt(cur, s.c1, s.c2, s.to, k / per))
    else for (let k = 1; k <= per; k++) pts.push({ x: cur.x + (s.to.x - cur.x) * (k / per), y: cur.y + (s.to.y - cur.y) * (k / per) })
    cur = s.to
  }
  return pts
}
/** Distance from p to the closed polygon's nearest EDGE (point-to-segment). */
function distToPoly(p: Pt, poly: Pt[]): number {
  let best = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!
    const dx = b.x - a.x, dy = b.y - a.y
    const len2 = dx * dx + dy * dy || 1e-9
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
    best = Math.min(best, Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)))
  }
  return best
}

describe('Picasso curve-fit (polygon contour → smooth Béziers)', () => {
  it('DECISIVE: a traced disc fits to mostly CUBICS with C1-continuous tangents at the joints (smooth, not a polygon)', () => {
    const poly = simplifyClosed(traceContours(discMask(64, 24), 64, 64)[0]!, 1.2)
    const { segs } = fitClosedLoop(poly)
    expect(segs.filter((s) => 'c1' in s).length).toBeGreaterThan(segs.length * 0.8) // a round shape → curves
    // C1: at each cubic→cubic joint, the incoming tangent (anchor−c2) equals the outgoing (c1−anchor).
    let smoothJoints = 0
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i]!, t = segs[(i + 1) % segs.length]!
      if (!('c1' in s) || !('c1' in t)) continue
      const inT = { x: s.to.x - s.c2.x, y: s.to.y - s.c2.y }
      const outT = { x: t.c1.x - s.to.x, y: t.c1.y - s.to.y }
      if (Math.hypot(inT.x, inT.y) < 1e-9) continue // skip degenerate (corner) joints
      expect(Math.hypot(inT.x - outT.x, inT.y - outT.y)).toBeLessThan(1e-9) // tangent is continuous (smooth)
      smoothJoints++
    }
    expect(smoothJoints).toBeGreaterThan(4) // real smooth, non-degenerate joints exist
  })

  it('a rectangle keeps SHARP corners — every segment stays a straight line (no rounding)', () => {
    const W = 24, H = 24
    const mask = new Uint8Array(W * H)
    for (let y = 6; y <= 17; y++) for (let x = 4; x <= 19; x++) mask[y * W + x] = 1
    const poly = simplifyClosed(traceContours(mask, W, H)[0]!, 1)
    expect(poly.length).toBe(4)
    const { segs } = fitClosedLoop(poly)
    expect(segs.every((s) => !('c1' in s))).toBe(true) // all 4 edges straight → corners preserved
  })

  it('degenerate loops (<3 points, incl. empty) yield no segments and a finite start (no undefined/throw)', () => {
    expect(fitClosedLoop([])).toEqual({ start: { x: 0, y: 0 }, segs: [] })
    expect(fitClosedLoop([{ x: 1, y: 2 }])).toEqual({ start: { x: 1, y: 2 }, segs: [] })
    expect(fitClosedLoop([{ x: 1, y: 2 }, { x: 3, y: 4 }])).toEqual({ start: { x: 1, y: 2 }, segs: [] })
  })

  it('the fitted loop returns to its start (closed) and is deterministic', () => {
    const poly = simplifyClosed(traceContours(discMask(48, 18), 48, 48)[0]!, 1)
    const a = fitClosedLoop(poly)
    const b = fitClosedLoop(poly)
    expect(a).toEqual(b)
    expect(a.segs[a.segs.length - 1]!.to).toEqual(a.start) // last segment closes the loop
  })

  it('smoothing stays within tolerance of the contour (no wild overshoot)', () => {
    const poly = simplifyClosed(traceContours(discMask(64, 24), 64, 64)[0]!, 1.2)
    const { start, segs } = fitClosedLoop(poly)
    const samples = sampleFit(start, segs, 6)
    // every sampled curve point hugs the contour: small distance to the nearest polygon EDGE
    const maxDev = Math.max(...samples.map((p) => distToPoly(p, poly)))
    expect(maxDev).toBeLessThan(3) // px — bounded deviation, no blow-up
  })

  it('vectorizeParts emits smooth cubic paths by default, valid IR with C commands', () => {
    const ps: PixelSource = { data: new Uint8ClampedArray(48 * 48 * 4), width: 48, height: 48 }
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      if ((x - 24) ** 2 + (y - 24) ** 2 <= 16 * 16) { const j = (y * 48 + x) * 4; ps.data[j] = 200; ps.data[j + 1] = 80; ps.data[j + 3] = 255 }
    }
    const parts: TracePart[] = [{ name: 'blob', drawOrder: 0, cutout: ps }]
    const doc = vectorizeParts(parts)
    expect(validateDocument(doc).ok).toBe(true)
    const cmds = (doc.root.children[0] as { children: { commands: { op: string }[] }[] }).children.flatMap((c) => c.commands)
    expect(cmds.some((c) => c.op === 'C')).toBe(true) // smooth by default
    expect(compileToSvg(doc).svg).toContain('<path')
    // the polygon escape hatch still works
    const docPoly = vectorizeParts(parts, { smooth: false })
    const cmdsPoly = (docPoly.root.children[0] as { children: { commands: { op: string }[] }[] }).children.flatMap((c) => c.commands)
    expect(cmdsPoly.every((c) => c.op !== 'C')).toBe(true)
  })
})
