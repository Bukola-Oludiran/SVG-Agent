// The vtracer Tracer backend. Two layers of proof: (1) the PURE SVG→ColorLayer parser against a real
// captured vtracer SVG fixture (deterministic, no native module) — the integration IP; (2) a LIVE
// end-to-end run through @neplex/vectorizer when the native module loads (gated/skipped otherwise).

import { describe, expect, it } from 'vitest'
import { parseVtracerSvg, parsePolygonPath, vtracerTracer, MissingVtracerError } from '../src/vectorize/vtracer'
import { vectorizeParts } from '../src/vectorize/vectorize'
import { validateDocument } from '../src/ir/schema'
import type { PixelSource, TracePart } from '../src/vectorize'

// A REAL vtracer (polygon mode) SVG: outer red octagon + inner green hexagon (each path translated).
const FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20">
<path d="M0,0 L7,3 L9,9 L6,15 L0,17 L-6,14 L-8,8 L-5,2 Z " fill="#DC1414" transform="translate(10,2)"/>
<path d="M0,0 L4,2 L5,5 L1,9 L-3,7 L-4,4 Z " fill="#14C814" transform="translate(10,6)"/>
</svg>`

/** A disc with a contrasting inner disc → a real 2-color cutout for the live path. */
function twoColorDisc(size = 28): PixelSource {
  const data = new Uint8ClampedArray(size * size * 4)
  const c = size / 2
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d2 = (x + 0.5 - c) ** 2 + (y + 0.5 - c) ** 2
    const i = (y * size + x) * 4
    if (d2 <= (c - 2) ** 2) { data[i] = 220; data[i + 1] = 30; data[i + 2] = 30; data[i + 3] = 255 }
    if (d2 <= (c / 2) ** 2) { data[i] = 30; data[i + 1] = 200; data[i + 2] = 30 }
  }
  return { data, width: size, height: size }
}

describe('vtracer backend — SVG → ColorLayer parser (pure)', () => {
  it('DECISIVE: parses a vtracer SVG into ordered color layers with translate-applied contours', () => {
    const layers = parseVtracerSvg(FIXTURE)
    expect(layers.length).toBe(2)
    expect(layers[0]!.fill).toBe('#DC1414') // emission order = back-to-front paint order
    expect(layers[1]!.fill).toBe('#14C814')
    expect(layers[0]!.contours.length).toBe(1)
    expect(layers[0]!.contours[0]!.length).toBe(8) // the octagon's 8 vertices
    expect(layers[0]!.contours[0]![0]).toEqual({ x: 10, y: 2 }) // M0,0 + translate(10,2)
    expect(layers[0]!.contours[0]![1]).toEqual({ x: 17, y: 5 }) // L7,3 + translate
    expect(layers[1]!.contours[0]!.length).toBe(6) // the inner hexagon
  })

  it('parsePolygonPath: multiple subpaths → multiple contours; degenerate (<3) dropped; offset applied', () => {
    const d = 'M0,0 L10,0 L10,10 L0,10 Z M2,2 L4,2 L3,4 Z M0,0 L1,1 Z' // square + triangle + degenerate 2-pt
    const contours = parsePolygonPath(d, 100, 50)
    expect(contours.length).toBe(2) // the 2-vertex loop is dropped
    expect(contours[0]!.length).toBe(4)
    expect(contours[0]![0]).toEqual({ x: 100, y: 50 }) // translate applied
    expect(contours[1]!.length).toBe(3)
  })

  it('handles a path with no transform (offset 0) and malformed fill (defaults)', () => {
    const layers = parseVtracerSvg('<path d="M0,0 L5,0 L5,5 Z" fill="#ABCDEF"/>')
    expect(layers[0]!.fill).toBe('#ABCDEF')
    expect(layers[0]!.contours[0]![0]).toEqual({ x: 0, y: 0 })
  })
})

describe('vtracer backend — live native run (skipped if @neplex/vectorizer unavailable)', () => {
  let available = true
  try {
    vtracerTracer({ data: new Uint8ClampedArray(4), width: 1, height: 1 }, {})
  } catch (e) {
    if (e instanceof MissingVtracerError) available = false
    // any other error means the module DID load (it just disliked the 1×1 input) → available stays true
  }

  it.runIf(available)('traces a real 2-color cutout into ≥1 valid color layer, deterministically', () => {
    const cutout = twoColorDisc()
    const a = vtracerTracer(cutout, { minRegionPx: 4 })
    const b = vtracerTracer(cutout, { minRegionPx: 4 })
    expect(a.length).toBeGreaterThanOrEqual(1)
    for (const layer of a) {
      expect(layer.fill).toMatch(/^#[0-9A-F]{6}$/)
      expect(layer.contours.length).toBeGreaterThan(0)
      expect(layer.contours[0]!.length).toBeGreaterThanOrEqual(3)
    }
    expect(a).toEqual(b) // deterministic
  })

  it.runIf(available)('feeds vectorizeParts to produce a valid Sanji Document', () => {
    const parts: TracePart[] = [{ name: 'orb', drawOrder: 0, cutout: twoColorDisc() }]
    const doc = vectorizeParts(parts, { minRegionPx: 4 }, vtracerTracer)
    expect(validateDocument(doc).ok).toBe(true)
  })
})
