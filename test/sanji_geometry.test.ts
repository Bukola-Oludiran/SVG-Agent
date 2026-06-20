// Slice A — flatten + clip geometry kernel (foundation).
//
// Pure geometry: these tests prove the Bézier flattener tracks the analytic
// curve within tolerance, and that shapeToRings / ringsToCommands are
// deterministic (same input → byte-equal output). No resolver wiring yet, so the
// 102-test baseline + typecheck are trivially green (this file only adds tests).
//
// Pixel helpers (analyze/analyzePixels) are local non-exported functions in
// other test files and cannot be imported; their bodies are duplicated here,
// consistent with the per-file duplication already in the suite (picasso_conic
// :24, picasso_render_capability:37). They are unused in Slice A's assertions but
// kept so later geometry slices can render-verify without re-deriving them.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import type { Document, PathCmd, Shape } from '../src/ir/types'
import {
  FLATTEN_TOL,
  MAX_FLATTEN_VERTS,
  flattenBezier,
  lowerToRings,
  offsetMultiPolygon,
  ringsToCommands,
  shapeToRings,
} from '../src/compile/booleans'
import { applyConstruction, compileToSvg, resolve } from '../src/compile/resolve'

// --- copied pixel helper (picasso_conic.test.ts:24) -----------------------
interface PixelStats {
  colored: number
  distinct: number
}
function analyze(svg: string, width: number): PixelStats {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  let colored = 0
  const buckets = new Set<number>()
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      const nearWhite = r > 247 && g > 247 && b > 247
      if (a >= 8 && !nearWhite) {
        colored++
        buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4))
      }
    }
  }
  return { colored, distinct: buckets.size }
}
// keep `analyze` referenced (used by later slices' render checks).
void analyze

/** RGBA of the center pixel of a rendered SVG (for hole / fill probes). */
function centerPixel(svg: string, width: number): [number, number, number, number] {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  const cx = Math.floor(w / 2)
  const cy = Math.floor(h / 2)
  const i = (cy * w + cx) * 4
  return [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0, px[i + 3] ?? 0]
}

const isNearWhite = ([r, g, b]: [number, number, number, number]): boolean =>
  r > 247 && g > 247 && b > 247

/** A square-viewBox doc with a single root child (the construct under test). */
function docOf(child: Shape, extra?: Partial<Document>): Document {
  return {
    size: 128,
    background: { kind: 'hex', value: '#ffffff' },
    root: { kind: 'group', children: [child] },
    ...extra,
  }
}

const circle = (r: number, id?: string): Shape => ({
  kind: 'circle',
  center: { x: 0, y: 0 },
  r,
  ...(id ? { id } : {}),
})

// --- helpers --------------------------------------------------------------

/** Distance from a point [x,y] to the unit circle (|p| - 1). */
function distToUnitArc(p: number[]): number {
  return Math.abs(Math.hypot(p[0]!, p[1]!) - 1)
}

describe('Slice A — flatten/clip kernel', () => {
  it('A-FLATTEN-ARC: a quarter-circle cubic flattens within tol of the analytic arc', () => {
    // Cubic Bézier approximating a quarter unit-circle from (1,0) to (0,1).
    // Standard magic constant k = 4/3·(√2 − 1) ≈ 0.5522847498.
    const k = (4 / 3) * (Math.SQRT2 - 1)
    const cmds: PathCmd[] = [
      { op: 'M', to: { x: 1, y: 0 } },
      { op: 'C', c1: { x: 1, y: k }, c2: { x: k, y: 1 }, to: { x: 0, y: 1 } },
    ]
    const tol = FLATTEN_TOL
    const ring = flattenBezier(cmds, tol)
    expect(ring.length).toBeGreaterThan(2)
    // Endpoints land exactly on the curve definition.
    expect(ring[0]).toEqual([1, 0])
    expect(ring[ring.length - 1]).toEqual([0, 1])
    // The Bézier itself approximates the arc to ~3e-4, so allow a small slack
    // over the flatten tolerance for that intrinsic curve error.
    const maxErr = ring.reduce((m, p) => Math.max(m, distToUnitArc(p)), 0)
    expect(maxErr).toBeLessThan(tol + 0.001)
    // Bounded by the deterministic vertex cap.
    expect(ring.length).toBeLessThanOrEqual(MAX_FLATTEN_VERTS + 2)
  })

  it('A-FLATTEN-DETERMINISTIC: flattenBezier is identical across runs', () => {
    const cmds: PathCmd[] = [
      { op: 'M', to: { x: -0.5, y: -0.5 } },
      { op: 'Q', c: { x: 0, y: 0.7 }, to: { x: 0.5, y: -0.5 } },
      { op: 'Z' },
    ]
    expect(flattenBezier(cmds, FLATTEN_TOL)).toEqual(flattenBezier(cmds, FLATTEN_TOL))
  })

  it('A-SHAPE-RINGS-DETERMINISTIC: shapeToRings(circle) twice → toEqual', () => {
    const circle: Shape = { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6 }
    const a = shapeToRings(circle, FLATTEN_TOL)
    const b = shapeToRings(circle, FLATTEN_TOL)
    expect(a).toEqual(b)
    // One polygon (one outer ring), closed CCW, with ≥ 8 sampled vertices.
    expect(a.length).toBe(1)
    expect(a[0]!.length).toBeGreaterThanOrEqual(8)
    // Each vertex sits on the circle of radius 0.6.
    for (const [x, y] of a[0]!) {
      expect(Math.abs(Math.hypot(x!, y!) - 0.6)).toBeLessThan(1e-9)
    }
  })

  it('A-RECT-RINGS: a sharp rect is a single 4-vertex CCW ring at its corners', () => {
    const rect: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 1, height: 0.5 }
    const rings = shapeToRings(rect, FLATTEN_TOL)
    expect(rings.length).toBe(1)
    expect(rings[0]).toEqual([
      [-0.5, -0.25],
      [0.5, -0.25],
      [0.5, 0.25],
      [-0.5, 0.25],
    ])
  })

  it('A-LINE-AND-TEXT-DEGENERATE: line and text produce no rings', () => {
    const line: Shape = { kind: 'line', a: { x: -1, y: 0 }, b: { x: 1, y: 0 } }
    const text: Shape = { kind: 'text', at: { x: 0, y: 0 }, content: 'x', fontSize: 0.2 }
    expect(shapeToRings(line, FLATTEN_TOL)).toEqual([])
    expect(shapeToRings(text, FLATTEN_TOL)).toEqual([])
  })

  it('A-PATH-ORIENTATION: a path with an inner subpath orients outer CCW + hole CW', () => {
    // Outer square (CCW) + smaller inner square authored CCW (should flip to CW hole).
    const cmds: PathCmd[] = [
      { op: 'M', to: { x: -0.5, y: -0.5 } },
      { op: 'L', to: { x: 0.5, y: -0.5 } },
      { op: 'L', to: { x: 0.5, y: 0.5 } },
      { op: 'L', to: { x: -0.5, y: 0.5 } },
      { op: 'Z' },
      { op: 'M', to: { x: -0.2, y: -0.2 } },
      { op: 'L', to: { x: 0.2, y: -0.2 } },
      { op: 'L', to: { x: 0.2, y: 0.2 } },
      { op: 'L', to: { x: -0.2, y: 0.2 } },
      { op: 'Z' },
    ]
    const path: Shape = { kind: 'path', commands: cmds }
    const rings = shapeToRings(path, FLATTEN_TOL)
    expect(rings.length).toBe(2)
    // Signed area (shoelace): outer > 0 (CCW), hole < 0 (CW).
    const area = (r: number[][]) => {
      let s = 0
      for (let i = 0; i < r.length; i++) {
        const p = r[i]!
        const q = r[(i + 1) % r.length]!
        s += p[0]! * q[1]! - q[0]! * p[1]!
      }
      return s / 2
    }
    expect(area(rings[0]!)).toBeGreaterThan(0)
    expect(area(rings[1]!)).toBeLessThan(0)
  })

  it('A-RINGS-TO-COMMANDS-DETERMINISTIC: canonical ring order independent of input order', () => {
    const ringA: number[][] = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]
    const ringB: number[][] = [
      [0.1, 0.1],
      [0.3, 0.1],
      [0.3, 0.3],
      [0.1, 0.3],
    ]
    const cmds1 = ringsToCommands([ringA, ringB])
    const cmds2 = ringsToCommands([ringB, ringA])
    // Same rings in either input order → identical command sequence.
    expect(cmds1).toEqual(cmds2)
    // Lower-left ring (ringA, minX=-0.5) sorts first.
    expect(cmds1[0]).toEqual({ op: 'M', to: { x: -0.5, y: -0.5 } })
  })

  it('A-RINGS-TO-COMMANDS-SHAPE: each ring becomes M …L… Z; degenerate rings dropped', () => {
    const ring: number[][] = [
      [0, 0],
      [1, 0],
      [1, 1],
    ]
    const degenerate: number[][] = [[0, 0], [1, 1]] // < 3 vertices → dropped
    const cmds = ringsToCommands([ring, degenerate])
    expect(cmds).toEqual([
      { op: 'M', to: { x: 0, y: 0 } },
      { op: 'L', to: { x: 1, y: 0 } },
      { op: 'L', to: { x: 1, y: 1 } },
      { op: 'Z' },
    ])
  })
})

describe('Slice B — BooleanShape + applyConstruction', () => {
  const inkFill = { paint: { fill: { kind: 'hex' as const, value: '#1f2937' } } }

  it('B-SUBTRACT-DONUT: subtract a small disc from a big one → hole at center', () => {
    const big: Shape = { ...circle(0.6, 'big'), ...inkFill }
    const small = circle(0.3, 'small')
    const donut: Shape = { kind: 'boolean', op: 'subtract', id: 'donut', children: [big, small], ...inkFill }
    const { svg, warnings } = compileToSvg(docOf(donut))
    expect(warnings).toEqual([])
    // Center pixel is the punched hole → background (white).
    expect(isNearWhite(centerPixel(svg, 128))).toBe(true)
    // Holed disc has fewer colored pixels than the solid disc alone.
    const solid = compileToSvg(docOf(big)).svg
    expect(analyze(svg, 128).colored).toBeLessThan(analyze(solid, 128).colored)
  })

  it('B-UNION ≥ operands; B-INTERSECT ≤ smaller; B-EXCLUDE ≈ union − intersect', () => {
    const a: Shape = { kind: 'circle', center: { x: -0.2, y: 0 }, r: 0.4, id: 'a', ...inkFill }
    const b: Shape = { kind: 'circle', center: { x: 0.2, y: 0 }, r: 0.4, id: 'b', ...inkFill }
    const px = (op: 'union' | 'intersect' | 'exclude'): number =>
      analyze(compileToSvg(docOf({ kind: 'boolean', op, children: [a, b], ...inkFill })).svg, 256).colored
    const soloA = analyze(compileToSvg(docOf(a)).svg, 256).colored
    const soloB = analyze(compileToSvg(docOf(b)).svg, 256).colored
    const u = px('union')
    const i = px('intersect')
    const x = px('exclude')
    // union covers at least either operand alone.
    expect(u).toBeGreaterThanOrEqual(Math.max(soloA, soloB) - 2)
    // intersection is no larger than the smaller operand.
    expect(i).toBeLessThanOrEqual(Math.min(soloA, soloB) + 2)
    // exclude (symmetric difference) ≈ union − intersection (rasterization slack).
    expect(Math.abs(x - (u - i))).toBeLessThan(u * 0.05 + 50)
  })

  it('B-RESULT-IS-ONE-PATH: a holed subtract resolves to exactly one <path fill-rule="evenodd">', () => {
    const donut: Shape = {
      kind: 'boolean',
      op: 'subtract',
      id: 'donut',
      children: [{ ...circle(0.6), ...inkFill }, circle(0.3)],
      ...inkFill,
    }
    const { svg } = compileToSvg(docOf(donut))
    expect((svg.match(/<path /g) ?? []).length).toBe(1)
    expect(svg).toContain('fill-rule="evenodd"')
  })

  it('B-EMPTY-OPERAND-DIAGNOSTIC: a line/text operand that contributes no geometry warns by id/kind', () => {
    const disc: Shape = { ...circle(0.5, 'disc'), ...inkFill }
    const txt: Shape = { kind: 'text', at: { x: 0, y: 0 }, content: 'x', fontSize: 0.2, id: 'label' }
    const node: Shape = { kind: 'boolean', op: 'union', id: 'u', children: [disc, txt], ...inkFill }
    const { warnings } = compileToSvg(docOf(node))
    // Targeted: names the offending operand id + kind, not a generic empty-result note.
    expect(
      warnings.some((w) => /operand 'label'/.test(w) && /kind text/.test(w) && /no geometry/.test(w)),
    ).toBe(true)

    // A line operand under intersect (which would silently empty the whole result)
    // is likewise named.
    const ln: Shape = { kind: 'line', a: { x: -0.4, y: 0 }, b: { x: 0.4, y: 0 }, id: 'seg' }
    const inter: Shape = { kind: 'boolean', op: 'intersect', id: 'i', children: [disc, ln], ...inkFill }
    expect(
      compileToSvg(docOf(inter)).warnings.some(
        (w) => /operand 'seg'/.test(w) && /kind line/.test(w),
      ),
    ).toBe(true)
  })

  it('B-DETERMINISM: compileToSvg × 2 is byte-identical + matches the golden d=', () => {
    const donut: Shape = {
      kind: 'boolean',
      op: 'subtract',
      id: 'donut',
      children: [{ ...circle(0.6), ...inkFill }, circle(0.3)],
      ...inkFill,
    }
    const one = compileToSvg(docOf(donut)).svg
    const two = compileToSvg(docOf(donut)).svg
    expect(one).toBe(two)
    // The single resolved path's `d` is canonical run-to-run (golden checked in).
    const d = one.match(/<path [^>]*\bd="([^"]+)"/)?.[1] ?? ''
    expect(d).toBe(GOLDEN_DONUT_D)
  })

  it('B-THROW-SAFE: a degenerate boolean does not throw; warning present, hole-free', () => {
    // A subtract whose operands are degenerate (zero-radius cut, a line operand
    // that yields no rings) — applyConstruction must catch any engine throw OR
    // produce an empty/clean result, never let an exception escape compileToSvg.
    const base: Shape = { ...circle(0.5, 'base'), ...inkFill }
    const degenerateCut: Shape = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0.1, y: 0 }, id: 'cut' }
    const node: Shape = { kind: 'boolean', op: 'intersect', id: 'bad', children: [base, degenerateCut], ...inkFill }
    let svg = ''
    expect(() => {
      svg = compileToSvg(docOf(node)).svg
    }).not.toThrow()
    const { warnings } = compileToSvg(docOf(node))
    // intersect with an empty operand → empty result → a 'failed'/'empty' warning.
    expect(warnings.some((w) => /boolean 'bad'/.test(w))).toBe(true)
    // No path emitted for the vanished node.
    expect((svg.match(/<path /g) ?? []).length).toBe(0)
  })

  it('B-NOOP-LOGO: a doc without booleans → applyConstruction returns input by reference', () => {
    const logo: Document = docOf({ ...circle(0.5, 'c'), ...inkFill })
    const out = applyConstruction(logo, [])
    expect(out).toBe(logo) // same reference (no clone) → byte-identical downstream
    // Resolving twice is byte-identical and carries no construction warnings.
    expect(compileToSvg(logo).svg).toBe(compileToSvg(logo).svg)
    expect(compileToSvg(logo).warnings).toEqual([])
  })

  it('B-RESOLVE-LOWERS: resolve() of a boolean yields no <boolean>; buildShapeEl guard never fires', () => {
    const node: Shape = {
      kind: 'boolean',
      op: 'union',
      children: [{ ...circle(0.4), ...inkFill }, { kind: 'circle', center: { x: 0.3, y: 0 }, r: 0.3, ...inkFill }],
      ...inkFill,
    }
    const r = resolve(docOf(node))
    expect(r.warnings).toEqual([])
    // The resolved tree is built (no throw from the buildShapeEl boolean guard).
    expect(r.body.length).toBe(1)
  })
})

describe('Slice C — OffsetShape (offset / inset)', () => {
  const inkFill = { paint: { fill: { kind: 'hex' as const, value: '#1f2937' } } }

  const square = (half: number, id?: string): Shape => ({
    kind: 'rect',
    center: { x: 0, y: 0 },
    width: half * 2,
    height: half * 2,
    ...(id ? { id } : {}),
  })

  /** bboxRadius proxy: max |vertex| of the single resolved path's commands. */
  function pathExtent(svg: string): number {
    const d = svg.match(/<path [^>]*\bd="([^"]+)"/)?.[1] ?? ''
    const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
    let m = 0
    for (let i = 0; i + 1 < nums.length; i += 2) {
      m = Math.max(m, Math.hypot(nums[i]!, nums[i + 1]!))
    }
    return m
  }

  it('C-GROWS: an outset square is strictly larger (extent + colored)', () => {
    const child: Shape = { ...square(0.3), ...inkFill }
    // by:0 lowers to a path with the un-grown extent — the apples-to-apples base.
    const noop: Shape = { kind: 'offset', by: 0, id: 'noop', child, ...inkFill }
    const grown: Shape = { kind: 'offset', by: 0.1, id: 'grow', child, ...inkFill }
    const base = compileToSvg(docOf(noop))
    const out = compileToSvg(docOf(grown))
    expect(out.warnings).toEqual([])
    expect(pathExtent(out.svg)).toBeGreaterThan(pathExtent(base.svg))
    // colored vs the raw rect (rect → larger raster than its inset, smaller than outset).
    const rawRect = compileToSvg(docOf(child))
    expect(analyze(out.svg, 256).colored).toBeGreaterThan(analyze(rawRect.svg, 256).colored)
  })

  it('C-SHRINKS: an inset square is strictly smaller; over-inset → empty + warning', () => {
    const child: Shape = { ...square(0.3), ...inkFill }
    const noop: Shape = { kind: 'offset', by: 0, id: 'noop', child, ...inkFill }
    const shrunk: Shape = { kind: 'offset', by: -0.1, id: 'shrink', child, ...inkFill }
    const base = compileToSvg(docOf(noop))
    const out = compileToSvg(docOf(shrunk))
    expect(out.warnings).toEqual([])
    expect(pathExtent(out.svg)).toBeLessThan(pathExtent(base.svg))
    const rawRect = compileToSvg(docOf(child))
    expect(analyze(out.svg, 256).colored).toBeLessThan(analyze(rawRect.svg, 256).colored)

    // Over-inset (|by| exceeds the half-extent) collapses to nothing → warning,
    // no path, no throw.
    const overInset: Shape = { kind: 'offset', by: -0.5, id: 'gone', child, ...inkFill }
    let svg = ''
    expect(() => {
      svg = compileToSvg(docOf(overInset)).svg
    }).not.toThrow()
    const { warnings } = compileToSvg(docOf(overInset))
    expect(warnings.some((w) => /offset 'gone'/.test(w))).toBe(true)
    expect((svg.match(/<path /g) ?? []).length).toBe(0)
    expect(analyze(svg, 256).colored).toBe(0)
  })

  it('C-DETERMINISM: same offset → byte-identical SVG + matches the golden d=', () => {
    const child: Shape = { ...circle(0.4), ...inkFill }
    const grown: Shape = { kind: 'offset', by: 0.1, join: 'round', id: 'ring', child, ...inkFill }
    const one = compileToSvg(docOf(grown)).svg
    const two = compileToSvg(docOf(grown)).svg
    expect(one).toBe(two)
    const d = one.match(/<path [^>]*\bd="([^"]+)"/)?.[1] ?? ''
    expect(d).toBe(GOLDEN_OFFSET_D)
  })

  it('C-RESULT-IS-ONE-PATH: an offset resolves to exactly one <path fill-rule="evenodd">', () => {
    const grown: Shape = { kind: 'offset', by: 0.05, id: 'r', child: { ...circle(0.5), ...inkFill }, ...inkFill }
    const { svg, warnings } = compileToSvg(docOf(grown))
    expect(warnings).toEqual([])
    expect((svg.match(/<path /g) ?? []).length).toBe(1)
    expect(svg).toContain('fill-rule="evenodd"')
  })

  it('C-COMPOSABLE: offset of a boolean lowers cleanly (offset a subtract donut)', () => {
    const donut: Shape = {
      kind: 'boolean',
      op: 'subtract',
      children: [{ ...circle(0.5), ...inkFill }, circle(0.25)],
    }
    const grown: Shape = { kind: 'offset', by: 0.05, id: 'fat', child: donut, ...inkFill }
    const { svg, warnings } = compileToSvg(docOf(grown))
    expect(warnings).toEqual([])
    // Outer outset + hole inset → a thicker ring; still one evenodd path, hole kept.
    expect((svg.match(/<path /g) ?? []).length).toBe(1)
    expect(isNearWhite(centerPixel(svg, 256))).toBe(true)
  })

  it('C-THROW-SAFE: an offset whose engine call throws is caught (no escape)', () => {
    // A self-intersecting flattened contour (figure-eight) is the classic
    // polygon-clipping throw trigger; whether it throws or yields empty, the pass
    // must catch it — never let an exception escape compileToSvg.
    const fig8: Shape = {
      kind: 'polygon',
      points: [
        { x: -0.3, y: -0.3 },
        { x: 0.3, y: 0.3 },
        { x: 0.3, y: -0.3 },
        { x: -0.3, y: 0.3 },
      ],
    }
    const node: Shape = { kind: 'offset', by: -0.4, id: 'x8', child: fig8, ...inkFill }
    expect(() => compileToSvg(docOf(node))).not.toThrow()
  })

  it('C-NOOP: a doc without offset/boolean → applyConstruction returns input by reference', () => {
    const logo: Document = docOf({ ...square(0.4, 's'), ...inkFill })
    expect(applyConstruction(logo, [])).toBe(logo)
  })
})

// Golden `d=` for C-DETERMINISM (outset r=0.4 disc by 0.1, round join, size 128).
// Pinned by polygon-clipping@0.15.7 + FLATTEN_TOL + OFFSET_ROUND_SEGS; exact-pin keeps it stable.
const GOLDEN_OFFSET_D =
  'M -0.499 -0.034 L -0.497 -0.051 L -0.486 -0.118 L -0.481 -0.134 L -0.459 -0.198 L -0.452 -0.214 L -0.419 -0.273 L -0.409 -0.287 L -0.367 -0.34 L -0.355 -0.352 L -0.304 -0.397 L -0.29 -0.407 L -0.233 -0.442 L -0.217 -0.45 L -0.154 -0.475 L -0.138 -0.48 L -0.072 -0.495 L -0.055 -0.497 L 0.013 -0.5 L 0.03 -0.499 L 0.097 -0.49 L 0.114 -0.487 L 0.178 -0.467 L 0.194 -0.46 L 0.255 -0.43 L 0.269 -0.421 L 0.324 -0.381 L 0.336 -0.369 L 0.383 -0.32 L 0.394 -0.307 L 0.432 -0.251 L 0.44 -0.236 L 0.468 -0.174 L 0.474 -0.158 L 0.491 -0.093 L 0.494 -0.076 L 0.5 -0.008 L 0.5 0.008 L 0.494 0.076 L 0.491 0.093 L 0.474 0.158 L 0.468 0.174 L 0.44 0.236 L 0.432 0.251 L 0.394 0.307 L 0.383 0.32 L 0.336 0.369 L 0.324 0.381 L 0.269 0.421 L 0.255 0.43 L 0.194 0.46 L 0.178 0.467 L 0.114 0.487 L 0.097 0.49 L 0.03 0.499 L 0.013 0.5 L -0.055 0.497 L -0.072 0.495 L -0.138 0.48 L -0.154 0.475 L -0.217 0.45 L -0.233 0.442 L -0.29 0.407 L -0.304 0.397 L -0.355 0.352 L -0.367 0.34 L -0.409 0.287 L -0.419 0.273 L -0.452 0.214 L -0.459 0.198 L -0.481 0.134 L -0.486 0.118 L -0.497 0.051 L -0.499 0.034 L -0.499 -0.034 Z'

// Golden `d=` for B-DETERMINISM (subtract r=0.3 disc from r=0.6 disc, size 128).
// Pinned by polygon-clipping@0.15.7 + FLATTEN_TOL; exact-pin keeps it stable.
const GOLDEN_DONUT_D =
  'M -0.599 -0.042 L -0.587 -0.125 L -0.564 -0.205 L -0.53 -0.282 L -0.485 -0.353 L -0.432 -0.417 L -0.369 -0.473 L -0.3 -0.52 L -0.225 -0.556 L -0.145 -0.582 L -0.063 -0.597 L 0.021 -0.6 L 0.104 -0.591 L 0.185 -0.571 L 0.263 -0.539 L 0.336 -0.497 L 0.401 -0.446 L 0.46 -0.386 L 0.509 -0.318 L 0.548 -0.244 L 0.577 -0.165 L 0.594 -0.084 L 0.6 0 L 0.594 0.084 L 0.577 0.165 L 0.548 0.244 L 0.509 0.318 L 0.46 0.386 L 0.401 0.446 L 0.336 0.497 L 0.263 0.539 L 0.185 0.571 L 0.104 0.591 L 0.021 0.6 L -0.063 0.597 L -0.145 0.582 L -0.225 0.556 L -0.3 0.52 L -0.369 0.473 L -0.432 0.417 L -0.485 0.353 L -0.53 0.282 L -0.564 0.205 L -0.587 0.125 L -0.599 0.042 L -0.599 -0.042 Z M -0.3 0 L -0.294 0.059 L -0.277 0.115 L -0.249 0.167 L -0.212 0.212 L -0.167 0.249 L -0.115 0.277 L -0.059 0.294 L 0 0.3 L 0.059 0.294 L 0.115 0.277 L 0.167 0.249 L 0.212 0.212 L 0.249 0.167 L 0.277 0.115 L 0.294 0.059 L 0.3 0 L 0.294 -0.059 L 0.277 -0.115 L 0.249 -0.167 L 0.212 -0.212 L 0.167 -0.249 L 0.115 -0.277 L 0.059 -0.294 L 0 -0.3 L -0.059 -0.294 L -0.115 -0.277 L -0.167 -0.249 L -0.212 -0.212 L -0.249 -0.167 L -0.277 -0.115 L -0.294 -0.059 L -0.3 0 Z'

// --- Fix 1 regression: offset of a CLOSED-RING construction (boolean) ------
// offset-of-construction feeds offsetRing CLOSED rings (ring[0] === ring[n-1])
// from polygon-clipping. The closing-vertex duplicate made edgeNormal()=[0,0] at
// the seam (un-offset corner leak: OUTSET notches, INSET slivers), and the inset
// overlap arm traced a bowtie that fragmented the inset into corner slivers.
describe('Slice C-BOOL — offset of a closed-ring boolean construction', () => {
  // Two overlapping equal-height rects → their union is a single closed rectangle
  // [-0.5,-0.2]..[0.5,0.2] (5-vertex closed ring) — the canonical closed-ring input.
  const rectOf = (cx: number, w: number): Shape => ({
    kind: 'rect',
    center: { x: cx, y: 0 },
    width: w,
    height: 0.4,
  })
  const unionShape: Shape = {
    kind: 'boolean',
    op: 'union',
    children: [rectOf(-0.2, 0.6), rectOf(0.2, 0.6)],
  }

  /** Signed area of a whole MultiPolygon (outer rings only, sufficient here). */
  function mpArea(mp: ReturnType<typeof lowerToRings>): number {
    let a = 0
    for (const poly of mp) {
      const r = poly[0]!
      for (let i = 0; i < r.length; i++) {
        const p = r[i]!
        const q = r[(i + 1) % r.length]!
        a += p[0]! * q[1]! - q[0]! * p[1]!
      }
    }
    return a / 2
  }

  it('C-BOOL-CLOSED-INPUT: the union really is a closed ring (ring[0] === ring[n-1])', () => {
    const mp = lowerToRings(unionShape, FLATTEN_TOL)
    expect(mp.length).toBe(1)
    const ring = mp[0]![0]!
    expect(ring[0]).toEqual(ring[ring.length - 1]) // closed seam present
  })

  it('C-BOOL-OUTSET: every output vertex is ~|by| from the source hull, no un-offset corner kept', () => {
    const by = 0.05
    const src = lowerToRings(unionShape, FLATTEN_TOL)
    const srcRing = src[0]![0]! // closed rectangle ring
    const out = offsetMultiPolygon(src, by, 'round')
    expect(out.length).toBe(1) // single component, no notch-split

    // Source rectangle half-extents (deduped corners): x in [-0.5,0.5], y in [-0.2,0.2].
    const xs = srcRing.map((p) => p[0]!)
    const ys = srcRing.map((p) => p[1]!)
    const hx = Math.max(...xs)
    const hy = Math.max(...ys)

    // Distance from a point to the source rectangle boundary (0 inside-on, >0 outside).
    const distToRect = (x: number, y: number): number => {
      const dx = Math.max(Math.abs(x) - hx, 0)
      const dy = Math.max(Math.abs(y) - hy, 0)
      return Math.hypot(dx, dy)
    }

    // NO output vertex coincides with a raw (un-offset) source corner: the seam-dup
    // bug emitted the bare corner [±0.5,±0.2]. Assert none of those survive, and that
    // every vertex sits at ~by outside the hull (corners ride the round-join arc at
    // radius |by|, edges at exactly |by|).
    for (const [x, y] of out[0]![0]!) {
      const onRawCorner =
        Math.abs(Math.abs(x!) - hx) < 1e-9 && Math.abs(Math.abs(y!) - hy) < 1e-9
      expect(onRawCorner).toBe(false)
      expect(distToRect(x!, y!)).toBeGreaterThan(by - 1e-6)
      expect(distToRect(x!, y!)).toBeLessThan(by + 1e-6)
    }
  })

  it('C-BOOL-INSET-MONOTONE: inset of the boolean is a SINGLE component that shrinks (not fragmented)', () => {
    const src = lowerToRings(unionShape, FLATTEN_TOL)
    const srcArea = Math.abs(mpArea(src))
    const inset = offsetMultiPolygon(src, -0.05, 'round')
    // Single component — the old bug fragmented this into 5 (1 core + 4 slivers).
    expect(inset.length).toBe(1)
    expect(inset[0]!.length).toBe(1) // one ring, no hole/sliver
    const insetArea = Math.abs(mpArea(inset))
    expect(insetArea).toBeLessThan(srcArea) // strictly smaller
    expect(insetArea).toBeGreaterThan(0) // not collapsed at this distance

    // Monotone: a deeper inset is smaller still; an over-inset vanishes.
    const deeper = offsetMultiPolygon(src, -0.1, 'round')
    expect(Math.abs(mpArea(deeper))).toBeLessThan(insetArea)
    const over = offsetMultiPolygon(src, -0.5, 'round')
    expect(over.length).toBe(0)
  })

  it('C-BOOL-DETERMINISTIC: closed-ring inset is byte-identical across runs', () => {
    const src = lowerToRings(unionShape, FLATTEN_TOL)
    const a = JSON.stringify(offsetMultiPolygon(src, -0.05, 'round'))
    const b = JSON.stringify(offsetMultiPolygon(src, -0.05, 'round'))
    expect(a).toBe(b)
  })
})
