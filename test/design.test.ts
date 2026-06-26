import { describe, it, expect } from 'vitest'
import type { Document, Shape } from '../src/ir/types'
import { compileToSvg } from '../src/compile/resolve'
import { ARTIST_DESIGN_GUIDE } from '../src/llm/ir_guide'
import { logoMode } from '../src/modes/logo'
import * as vec from '../src/geometry/vec'
import {
  boxAnchors,
  circleAnchors,
  nearestAnchors,
  spiralPart,
  dashedRingPart,
  sunburstPart,
  fringePart,
  joinPerpendicular,
  joinTangent,
  readsAsOne,
  nest,
  echo,
  placeAt,
  thirds,
  goldenRatioPoints,
  perspectivePoint,
  perspectiveScale,
  recede,
  thirdsLines,
  perspectiveLines,
  type Anchor,
  type Part,
} from '../src/design'

const ink = { kind: 'hex' as const, value: '#111' }
const box = { minX: -0.4, minY: -0.2, maxX: 0.4, maxY: 0.2, width: 0.8, height: 0.4, cx: 0, cy: 0 }
/** Arrival direction of a connector's final cubic (from its last control point into the endpoint). */
function arrivalDir(path: { commands: { op: string; c2?: { x: number; y: number }; to?: { x: number; y: number } }[] }) {
  const last = path.commands[path.commands.length - 1]!
  return vec.normalize(vec.sub(last.to!, last.c2!))
}

describe('B1 anchors — box + circle', () => {
  it('boxAnchors: y-up sides/corners with outward normals (top = maxY)', () => {
    const a = boxAnchors(box)
    expect(a.n!.point).toEqual({ x: 0, y: 0.2 }) // north = top = maxY
    expect(a.n!.normal).toEqual({ x: 0, y: 1 })
    expect(a.s!.point).toEqual({ x: 0, y: -0.2 })
    expect(a.w!.point).toEqual({ x: -0.4, y: 0 })
    expect(a.w!.normal).toEqual({ x: -1, y: 0 })
    expect(a.center!.point).toEqual({ x: 0, y: 0 })
    expect(a.ne!.point).toEqual({ x: 0.4, y: 0.2 })
  })

  it('circleAnchors: exact on-circle cardinals with radial normals', () => {
    const a = circleAnchors({ x: 1, y: 0 }, 0.5)
    expect(a.e!.point).toEqual({ x: 1.5, y: 0 })
    expect(a.e!.normal).toEqual({ x: 1, y: 0 })
    expect(a.w!.point).toEqual({ x: 0.5, y: 0 })
  })
})

describe('B1 parts — anchors attached to components', () => {
  it('spiralPart exposes center/apex/start/outerEnd (with a frame) + box flanks', () => {
    const p = spiralPart({ outerR: 0.4, turns: 2, paint: { stroke: ink } })
    expect(p.shapes[0]!.kind).toBe('path')
    expect(p.anchors.center!.point).toEqual({ x: 0, y: 0 })
    expect(p.anchors.apex).toEqual(p.anchors.center)
    expect(p.anchors.outerEnd!.tangent).toBeDefined()
    expect(p.anchors.outerEnd!.normal).toBeDefined()
    expect(p.anchors.start).toBeDefined()
    expect(p.anchors.w).toBeDefined() // box flank — "the side of the bump"
  })

  it('dashedRingPart / sunburstPart / fringePart carry sensible anchors', () => {
    const ring = dashedRingPart({ r: 0.3, stroke: ink })
    expect(ring.shapes[0]!.kind).toBe('circle')
    expect(ring.anchors.e!.point).toEqual({ x: 0.3, y: 0 })

    const sun = sunburstPart({ count: 12, innerR: 0.1, outerR: 0.3, paint: { stroke: ink } })
    expect(sun.shapes[0]!.kind).toBe('symmetry')
    expect(sun.anchors.center!.point).toEqual({ x: 0, y: 0 })

    const spine = [{ op: 'M' as const, to: { x: -0.5, y: 0 } }, { op: 'L' as const, to: { x: 0.5, y: 0 } }]
    const fr = fringePart(spine, { count: 6, length: 0.1, along: 'normal', paint: { stroke: ink } })
    expect(fr.shapes.length).toBe(6)
    expect(fr.anchors.start!.point.x).toBeCloseTo(-0.5, 6)
    expect(fr.anchors.end!.point.x).toBeCloseTo(0.5, 6)
  })

  it('nearestAnchors picks the closest pair across two parts', () => {
    const a = dashedRingPart({ center: { x: -0.5, y: 0 }, r: 0.2, stroke: ink })
    const b = dashedRingPart({ center: { x: 0.5, y: 0 }, r: 0.2, stroke: ink })
    const { fromKey, toKey } = nearestAnchors(a, b)
    expect(fromKey).toBe('e') // a's right side is nearest b
    expect(toKey).toBe('w') // b's left side is nearest a
  })
})

describe('B2 vocabulary — joins', () => {
  const from: Anchor = { point: { x: -0.5, y: 0 }, tangent: { x: 1, y: 0 } }
  const to: Anchor = { point: { x: 0, y: 0 }, normal: { x: -1, y: 0 }, tangent: { x: 0, y: 1 } }

  it('joinPerpendicular arrives ⟂ to the edge (along the normal)', () => {
    const c = joinPerpendicular(from, to)
    expect(c.commands[0]).toEqual({ op: 'M', to: from.point })
    const arr = arrivalDir(c)
    expect(Math.abs(vec.dot(arr, to.tangent!))).toBeLessThan(1e-9) // perpendicular to the edge tangent
    const last = c.commands[c.commands.length - 1]!
    expect(last.op).toBe('C')
    if (last.op === 'C') expect(last.to).toEqual(to.point)
  })

  it('joinTangent arrives ∥ to the edge', () => {
    const c = joinTangent(from, to)
    const arr = arrivalDir(c)
    expect(Math.abs(vec.dot(arr, to.tangent!))).toBeGreaterThan(0.999) // parallel to the edge tangent
  })

  it('readsAsOne connects the two nearest anchors (deterministic)', () => {
    const a = spiralPart({ center: { x: -0.5, y: 0 }, outerR: 0.2, paint: { stroke: ink } })
    const b = dashedRingPart({ center: { x: 0.4, y: 0 }, r: 0.2, stroke: ink })
    const c1 = readsAsOne(a, b, { paint: { stroke: ink } })
    const c2 = readsAsOne(a, b, { paint: { stroke: ink } })
    expect(c1.kind).toBe('path')
    expect(JSON.stringify(c1)).toBe(JSON.stringify(c2))
  })
})

describe('B2 vocabulary — nest + echo', () => {
  it('nest centers inner in outer and remaps its anchors into the outer box', () => {
    const inner = dashedRingPart({ center: { x: 0, y: 0 }, r: 0.5, stroke: ink }) // box 1×1
    const outer = dashedRingPart({ center: { x: 0.3, y: 0.3 }, r: 0.2, stroke: ink }) // box 0.4×0.4
    const out = nest(inner, outer, { margin: 0.1 })
    const g = out.shapes[0]!
    expect(g.kind).toBe('group')
    if (g.kind === 'group') expect(g.transform!.scale).toBeCloseTo(0.36, 6) // 0.4·0.9 / 1
    expect(out.anchors.center!.point.x).toBeCloseTo(0.3, 6) // recentred on the outer center
    expect(out.anchors.center!.point.y).toBeCloseTo(0.3, 6)
    expect(out.anchors.e!.point.x).toBeCloseTo(0.48, 6) // (0.5,0) → 0.3 + 0.36·0.5
  })

  it('echo repeats with a cumulative transform (rhythm / parallax)', () => {
    const part = dashedRingPart({ r: 0.1, stroke: ink })
    const copies = echo(part, { count: 3, scale: 0.5, translate: { x: 0.2, y: 0 } })
    expect(copies.length).toBe(3)
    const sc = (s: Shape) => (s.kind === 'group' ? (s.transform!.scale as number) : NaN)
    expect(sc(copies[0]!)).toBe(1)
    expect(sc(copies[1]!)).toBe(0.5)
    expect(sc(copies[2]!)).toBe(0.25)
    if (copies[2]!.kind === 'group') expect(copies[2]!.transform!.translate!.x).toBeCloseTo(0.4, 6)
  })
})

describe('B2 vocabulary — edge cases + fallbacks', () => {
  it('nearestAnchors throws when a part has no anchors', () => {
    const empty: Part = { shapes: [], anchors: {} }
    const ring = dashedRingPart({ r: 0.1, stroke: ink })
    expect(() => nearestAnchors(empty, ring)).toThrow()
  })

  it('fringePart over an empty spine yields no shapes and no anchors', () => {
    const fr = fringePart([], { count: 6, length: 0.1, paint: { stroke: ink } })
    expect(fr.shapes).toHaveLength(0)
    expect(Object.keys(fr.anchors)).toHaveLength(0)
  })

  it('nest falls back to inner (unchanged) when the outer has no measurable box', () => {
    const inner = dashedRingPart({ r: 0.1, stroke: ink })
    const empty: Part = { shapes: [], anchors: {} }
    expect(nest(inner, empty, { margin: 0.1 })).toBe(inner)
  })

  it('echo count ≤ 0 returns []', () => {
    const part = dashedRingPart({ r: 0.1, stroke: ink })
    expect(echo(part, { count: 0 })).toEqual([])
    expect(echo(part, { count: -5 })).toEqual([])
  })

  it('echo accumulates rotation cumulatively', () => {
    const part = dashedRingPart({ r: 0.1, stroke: ink })
    const copies = echo(part, { count: 3, rotateDeg: 45 })
    const rot = (s: Shape) => (s.kind === 'group' ? (s.transform!.rotate as number) : NaN)
    expect(rot(copies[1]!)).toBe(45)
    expect(rot(copies[2]!)).toBe(90)
  })

  it('joins fall back to the chord direction when anchors lack frames', () => {
    const bare: Anchor = { point: { x: -0.3, y: 0 } }
    const to: Anchor = { point: { x: 0.3, y: 0 } }
    expect(Math.abs(arrivalDir(joinPerpendicular(bare, to)).x)).toBeGreaterThan(0.999) // along the chord
    expect(Math.abs(arrivalDir(joinTangent(bare, to)).x)).toBeGreaterThan(0.999)
  })
})

describe('B3 guides — thirds / golden / perspective', () => {
  it('thirds: 4 power points at ±extent/3 + center (y-up)', () => {
    const t = thirds(1)
    expect(t.tl!.point).toEqual({ x: -1 / 3, y: 1 / 3 }) // top-left: north = +y
    expect(t.br!.point).toEqual({ x: 1 / 3, y: -1 / 3 })
    expect(t.center!.point).toEqual({ x: 0, y: 0 })
  })

  it('goldenRatioPoints: 1/φ cuts at ≈0.236·extent', () => {
    const g = goldenRatioPoints(1)
    expect(g.tr!.point.x).toBeCloseTo(0.236, 3)
    expect(g.tr!.point.y).toBeCloseTo(0.236, 3)
  })

  it('perspectivePoint lerps base→vanishing; perspectiveScale falls off with depth', () => {
    const van = { x: 0, y: 0.5 }
    const base = { x: -0.5, y: -0.5 }
    expect(perspectivePoint(van, base, 0)).toEqual(base)
    expect(perspectivePoint(van, base, 1)).toEqual(van)
    expect(perspectiveScale(0, 1, 0.15)).toBeCloseTo(1, 6)
    expect(perspectiveScale(1, 1, 0.15)).toBeCloseTo(0.15, 6)
    expect(perspectiveScale(0.5, 1, 0.15)).toBeLessThan(perspectiveScale(0.25, 1, 0.15))
  })

  it('recede: foreground station is base@scale-near, stations shrink toward the vanishing point', () => {
    const steps = recede({ x: 0.5, y: 0.5 }, { x: -0.5, y: -0.5 }, 4)
    expect(steps.length).toBe(4)
    expect(steps[0]!.depth).toBe(0)
    expect(steps[0]!.point).toEqual({ x: -0.5, y: -0.5 })
    expect(steps[0]!.scale).toBeGreaterThan(steps[3]!.scale) // receding → smaller
    expect(recede({ x: 0, y: 0 }, { x: 1, y: 0 }, 1)[0]!.depth).toBe(0) // n=1 stays foreground
  })

  it('placeAt moves a part so its anchor sits at the target (with optional scale)', () => {
    const part = dashedRingPart({ center: { x: 0, y: 0 }, r: 0.2, stroke: ink })
    const moved = placeAt(part, { x: 0.5, y: 0.3 }, { scale: 0.5 })
    expect(moved.anchors.center!.point.x).toBeCloseTo(0.5, 6)
    expect(moved.anchors.center!.point.y).toBeCloseTo(0.3, 6)
    expect(moved.anchors.e!.point.x).toBeCloseTo(0.6, 6) // (0.2,0)→0.5+0.5·0.2
    const g = moved.shapes[0]!
    if (g.kind === 'group') expect(g.transform!.scale).toBeCloseTo(0.5, 6)
  })

  it('renderable guides: thirdsLines = 4, perspectiveLines = one per base', () => {
    expect(thirdsLines(1)).toHaveLength(4)
    expect(perspectiveLines({ x: 0, y: 0.5 }, [{ x: -0.5, y: -0.5 }, { x: 0.4, y: -0.3 }])).toHaveLength(2)
  })

  it('recede + placeAt lays receding motifs that compile clean (the TREE3 wave layout, in 2 lines)', () => {
    const motif = dashedRingPart({ r: 0.12, stroke: ink })
    const stations = recede({ x: 0.4, y: 0.1 }, { x: -0.5, y: -0.4 }, 4)
    const placed = stations.flatMap((st) => placeAt(motif, st.point, { scale: st.scale }).shapes)
    const doc: Document = { size: 512, root: { kind: 'group', children: [...thirdsLines(1), ...placed] } }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings.length).toBe(0)
    expect(svg).toContain('<g')
  })
})

describe('B4 artist prompt — design-thinking guide is wired in', () => {
  it('the guide teaches design thinking, not tool mechanics', () => {
    expect(ARTIST_DESIGN_GUIDE).toMatch(/focal point/i)
    expect(ARTIST_DESIGN_GUIDE).toMatch(/POWER POINT/)
    expect(ARTIST_DESIGN_GUIDE).toMatch(/WEIGHT/)
    expect(ARTIST_DESIGN_GUIDE).toMatch(/extract STRUCTURE, never trace/)
  })
  it('the logo compose prompt embeds the artist guide', () => {
    expect(logoMode.composeSystem).toContain(ARTIST_DESIGN_GUIDE)
  })
})

describe('B1+B2 integration — compiles to clean SVG', () => {
  it('nest + echo round-trip through compileToSvg with no warnings', () => {
    const inner = spiralPart({ outerR: 0.3, growth: 'log', paint: { stroke: ink, strokeWidth: 0.01 } })
    const outer = dashedRingPart({ r: 0.45, stroke: ink })
    const nested = nest(inner, outer, { margin: 0.1 })
    const copies = echo(dashedRingPart({ center: { x: -0.4, y: -0.4 }, r: 0.08, stroke: ink }), { count: 3, scale: 0.7, translate: { x: 0.12, y: 0 } })
    const doc: Document = { size: 512, root: { kind: 'group', children: [...outer.shapes, ...nested.shapes, ...copies] } }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings.length).toBe(0)
    expect(svg).toContain('<g')
  })

  it('two parts + a readsAsOne bridge compile with no warnings', () => {
    const a = spiralPart({ center: { x: -0.4, y: -0.2 }, outerR: 0.18, growth: 'log', paint: { stroke: ink, strokeWidth: 0.01 } })
    const b = spiralPart({ center: { x: 0.1, y: 0.0 }, outerR: 0.12, growth: 'log', paint: { stroke: ink, strokeWidth: 0.01 } })
    const bridge = readsAsOne(b, a, { paint: { stroke: ink, strokeWidth: 0.01 } })
    const doc: Document = { size: 512, root: { kind: 'group', children: [...a.shapes, ...b.shapes, bridge] }, fit: { margin: 0.08 } }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings.length).toBe(0)
    expect(svg).toContain('<path')
  })
})
