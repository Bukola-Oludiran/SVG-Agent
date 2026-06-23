// Type-on-a-path `side` — flip the run to the spine's OTHER side, reading order preserved (the
// badge-bottom case). Proves: on a STRAIGHT spine `inside` is the EXACT 180° point-reflection of
// `outside` about the on-spine anchor (mass flips from above to below the baseline, bbox dims
// preserved); on a ∩-arc spine `inside` hangs BELOW where `outside` rides on top; side="outside"/absent
// is byte-identical; the flag round-trips through MoonXML; and the recursive schema accepts it.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import type { Document, PathCmd, Shape } from '../src/ir/types'
import type { MultiPolygon } from 'polygon-clipping'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const ot = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.2, anchor: 'start', paint: { fill: INK }, ...over,
})

function bbox(mp: MultiPolygon): { w: number; h: number; minX: number; minY: number; maxX: number; maxY: number; cy: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!); maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  return { w: maxX - minX, h: maxY - minY, minX, minY, maxX, maxY, cy: (minY + maxY) / 2 }
}

const straight = (a: [number, number], b: [number, number]): PathCmd[] => [{ op: 'M', to: { x: a[0], y: a[1] } }, { op: 'L', to: { x: b[0], y: b[1] } }]
const bumpArc: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'C', c1: { x: -0.25, y: 0.5 }, c2: { x: 0.25, y: 0.5 }, to: { x: 0.5, y: 0 } }]

describe('text-on-path side — straight spine: inside = 180° point-reflection of outside', () => {
  // On a flat spine from the origin, mirroring the arc position AND adding π compose to a global
  // 180° rotation about the anchor: inside vertex (x,y) ↦ (runW−x, −y). So bbox dims are preserved and
  // the y-centroid exactly negates — a rigid flip, not a distortion.
  const spine = straight([0, 0], [0.8, 0])
  const outside = bbox(lowerToRings(ot('HII', { onPath: { commands: spine } }), FLATTEN_TOL))
  const inside = bbox(lowerToRings(ot('HII', { onPath: { commands: spine, side: 'inside' } }), FLATTEN_TOL))

  it('preserves the bounding-box dimensions (rigid flip)', () => {
    expect(Math.abs(inside.w - outside.w)).toBeLessThan(1e-9)
    expect(Math.abs(inside.h - outside.h)).toBeLessThan(1e-9)
  })
  it('negates the y-centroid: outside mass sits ABOVE the baseline, inside mass BELOW', () => {
    expect(outside.cy).toBeGreaterThan(0.02) // caps sit above the y=0 baseline
    expect(inside.cy).toBeLessThan(-0.02) // flipped below it
    expect(Math.abs(inside.cy + outside.cy)).toBeLessThan(1e-9) // exact reflection
  })

  it('the y-centroid negation is anchor-independent (anchor="middle")', () => {
    const out = bbox(lowerToRings(ot('HII', { anchor: 'middle', onPath: { commands: spine } }), FLATTEN_TOL))
    const ins = bbox(lowerToRings(ot('HII', { anchor: 'middle', onPath: { commands: spine, side: 'inside' } }), FLATTEN_TOL))
    expect(Math.abs(ins.cy + out.cy)).toBeLessThan(1e-9)
  })
})

describe('text-on-path side — curved spine: inside hangs below where outside rides on top', () => {
  it('on a ∩ arc, the inside run sits LOWER than the outside run', () => {
    const outside = bbox(lowerToRings(ot('ARC', { fontSize: 0.12, anchor: 'middle', onPath: { commands: bumpArc } }), FLATTEN_TOL))
    const inside = bbox(lowerToRings(ot('ARC', { fontSize: 0.12, anchor: 'middle', onPath: { commands: bumpArc, side: 'inside' } }), FLATTEN_TOL))
    expect(inside.cy).toBeLessThan(outside.cy - 0.05) // flipped to the concave (lower) side
    expect(outside.maxY).toBeGreaterThan(inside.maxY) // outside reaches higher
  })
  it('the flipped run still fits the spine — no off-path warning', () => {
    const { warnings } = compileToSvg(docOf(ot('GO', { fontSize: 0.12, anchor: 'middle', onPath: { commands: bumpArc, side: 'inside' } })))
    expect(warnings).toEqual([])
  })
})

describe('text-on-path side — back-compat + codec + schema', () => {
  it('side="outside" is byte-identical to omitting side (SVG and MoonXML)', () => {
    const absent = docOf(ot('TOP', { fontSize: 0.12, anchor: 'middle', onPath: { commands: bumpArc } }))
    const explicit = docOf(ot('TOP', { fontSize: 0.12, anchor: 'middle', onPath: { commands: bumpArc, side: 'outside' } }))
    expect(compileToSvg(explicit).svg).toBe(compileToSvg(absent).svg)
    // the default is suppressed on emit, so an explicit 'outside' serializes identically to absent
    expect(documentToXml(explicit)).toBe(documentToXml(absent))
    expect(documentToXml(explicit)).not.toContain('side=')
  })
  it('round-trips side through MoonXML', () => {
    const doc = docOf(ot('EST', { fontSize: 0.08, anchor: 'middle', onPath: { commands: bumpArc, side: 'inside', startOffset: 0.05 } }))
    const xml = documentToXml(doc)
    expect(xml).toContain('side="inside"')
    expect(xmlToDocument(xml)).toEqual(doc)
  })
  it('the recursive schema accepts side and rejects a bad value', () => {
    expect(validateDocument(docOf(ot('X', { onPath: { commands: straight([-0.3, 0], [0.3, 0]), side: 'inside' } }))).ok).toBe(true)
    const bad = docOf(ot('X', { onPath: { commands: straight([-0.3, 0], [0.3, 0]), side: 'sideways' as 'inside' } }))
    expect(validateDocument(bad).ok).toBe(false)
  })
})
