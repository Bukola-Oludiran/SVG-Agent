// S3 — type on a path. Glyphs ride a spine curve (arc-length walk + per-glyph TANGENT rotation), NOT
// SVG <textPath> (which inverts under the outer flip). Proves: a vertical spine rotates the run upright
// (tall, not wide); a horizontal spine from the origin reproduces the straight baseline; glyphs past a
// spine end are WARNED not silently misplaced; it composes as a boolean operand; absent onPath is
// byte-identical; the spine round-trips through MoonXML; and onPath is recursive-schema-ONLY.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument, documentJsonSchema, documentFlatJsonSchema, DocumentFlatSchema } from '../src/ir/schema'
import type { Document, PathCmd, Shape } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const ot = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.2, anchor: 'start', paint: { fill: INK }, ...over,
})
const seg = (a: [number, number], b: [number, number]): PathCmd[] => [{ op: 'M', to: { x: a[0], y: a[1] } }, { op: 'L', to: { x: b[0], y: b[1] } }]

function bbox(mp: MultiPolygon): { w: number; h: number; minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!); maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  return { w: maxX - minX, h: maxY - minY, minX, minY, maxX, maxY }
}

describe('text-on-path — tangent rotation', () => {
  it('a VERTICAL spine stands the run UP (tall, not wide); a straight run is wide, not tall', () => {
    const straight = bbox(lowerToRings(ot('HII'), FLATTEN_TOL))
    const onV = bbox(lowerToRings(ot('HII', { onPath: { commands: seg([0, -0.4], [0, 0.4]) } }), FLATTEN_TOL))
    expect(straight.w).toBeGreaterThan(straight.h) // straight baseline: glyphs march along x
    expect(onV.h).toBeGreaterThan(onV.w) // rotated 90° to the vertical tangent: the run is now tall
  })

  it('a HORIZONTAL spine from the origin (startOffset 0, anchor start) reproduces the straight baseline', () => {
    const straight = bbox(lowerToRings(ot('HII'), FLATTEN_TOL))
    const onH = bbox(lowerToRings(ot('HII', { onPath: { commands: seg([0, 0], [0.8, 0]) } }), FLATTEN_TOL))
    expect(Math.abs(onH.w - straight.w)).toBeLessThan(0.005)
    expect(Math.abs(onH.minX - straight.minX)).toBeLessThan(0.005)
    expect(Math.abs(onH.minY - straight.minY)).toBeLessThan(0.005)
  })

  it('an arced spine gives the glyphs real vertical RISE vs the flat baseline (they followed the curve)', () => {
    const arc: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'C', c1: { x: -0.25, y: 0.5 }, c2: { x: 0.25, y: 0.5 }, to: { x: 0.5, y: 0 } }]
    const flat = bbox(lowerToRings(ot('ARCED', { fontSize: 0.12 }), FLATTEN_TOL))
    const arced = bbox(lowerToRings(ot('ARCED', { fontSize: 0.12, onPath: { commands: arc } }), FLATTEN_TOL))
    expect(arced.h).toBeGreaterThan(flat.h + 0.05) // the climb up the arc adds vertical extent the flat run lacks
    expect(arced.w).toBeGreaterThan(0.25) // still a real horizontal band, not collapsed to a line
  })
})

describe('text-on-path — off-path is surfaced, not silent', () => {
  it('a run longer than the spine warns "past the path ends"', () => {
    const { warnings } = compileToSvg(docOf(ot('ABCDEFGH', { onPath: { commands: seg([0, 0], [0.1, 0]) } })))
    expect(warnings.some((w) => w.includes('past the path ends'))).toBe(true)
  })

  it('a run that fits the spine emits NO off-path warning', () => {
    const { warnings } = compileToSvg(docOf(ot('GO', { fontSize: 0.12, onPath: { commands: seg([-0.5, 0], [0.5, 0]) } })))
    expect(warnings).toEqual([])
  })

  it("anchor 'middle' with no startOffset CENTERS the run on the spine — no glyphs dropped (review fix)", () => {
    const spine = seg([-0.5, 0], [0.5, 0]) // arc-length 1.0; midpoint maps to x=0
    const doc = docOf(ot('MID', { fontSize: 0.18, anchor: 'middle', onPath: { commands: spine } }))
    expect(compileToSvg(doc).warnings).toEqual([]) // before the fix, the left half fell off the START
    const b = bbox(lowerToRings(ot('MID', { fontSize: 0.18, anchor: 'middle', onPath: { commands: spine } }), FLATTEN_TOL))
    expect(Math.abs((b.minX + b.maxX) / 2)).toBeLessThan(0.12) // centered near the spine midpoint (x=0)
  })

  it('a multi-subpath spine warns instead of silently using only the first (review fix)', () => {
    const multi: PathCmd[] = [
      { op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0, y: 0 } },
      { op: 'M', to: { x: 0.1, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } },
    ]
    const { warnings } = compileToSvg(docOf(ot('GO', { fontSize: 0.12, onPath: { commands: multi } })))
    expect(warnings.some((w) => w.includes('multiple subpaths'))).toBe(true)
  })
})

describe('text-on-path — composition + compile', () => {
  it('on-path text composes as a boolean operand (NaN-free, clean)', () => {
    const cut: Shape = { kind: 'boolean', op: 'subtract', paint: { fill: INK }, children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 1.4, height: 0.8 },
      ot('CO', { fontSize: 0.18, paint: undefined, onPath: { commands: seg([-0.5, -0.1], [0.5, 0.1]) } }),
    ] }
    const { svg, warnings } = compileToSvg(docOf(cut))
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
    expect(svg).not.toContain('NaN')
  })
})

describe('text-on-path — back-compat + codec + schema split', () => {
  it('an outlineText with NO onPath is byte-stable and carries no <OnPath> tag', () => {
    const doc = docOf(ot('Plain'))
    expect(documentToXml(doc)).not.toContain('OnPath')
    expect(compileToSvg(doc).svg).toBe(compileToSvg(doc).svg)
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })

  it('round-trips the spine through MoonXML (commands + startOffset present, and absent)', () => {
    const arc: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'C', c1: { x: -0.2, y: 0.4 }, c2: { x: 0.2, y: 0.4 }, to: { x: 0.5, y: 0 } }]
    const withOffset = docOf(ot('ARC', { fontSize: 0.1, at: { x: 0, y: 0.3 }, onPath: { commands: arc, startOffset: 0.12 } }))
    expect(xmlToDocument(documentToXml(withOffset))).toEqual(withOffset)

    const noOffset = docOf(ot('ARC', { fontSize: 0.1, onPath: { commands: seg([-0.4, 0], [0.4, 0]) } }))
    const xml = documentToXml(noOffset)
    expect(xml).toContain('<OnPath')
    expect(xml).not.toContain('startOffset')
    expect(xmlToDocument(xml)).toEqual(noOffset)
  })

  it('onPath is RECURSIVE-schema only — the flat weak-model schema omits it', () => {
    expect(JSON.stringify(documentFlatJsonSchema())).not.toContain('onPath')
    expect(JSON.stringify(documentJsonSchema())).toContain('onPath')
    // the recursive validator accepts an authored spine
    expect(validateDocument(docOf(ot('X', { onPath: { commands: seg([-0.3, 0], [0.3, 0]) } }))).ok).toBe(true)
    // the flat CORE (no onPath) still validates
    expect(DocumentFlatSchema.safeParse(docOf(ot('X'))).success).toBe(true)
  })
})
