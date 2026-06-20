// Slice F — critic patch ops (addBoolean / addOffset) + revise-loop support.
// Pixel helper bodies are copied (local non-exported in other suites); the
// baseline files stay untouched. The discriminating checks: a critic edit can
// (a) combine ordered siblings into one BooleanShape that lowers to a holed
// path, (b) the ids ORDER is load-bearing (base = ids[0]), (c) cross-parent /
// missing ids no-op, and (d) a degenerate boolean pushes a warning so the
// adopt-on-zero-warnings gate would reject it.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import type { Document, Shape } from '../src/ir/types'
import { applyPatch, type PatchOp } from '../src/ir/patch'
import { compileToSvg } from '../src/compile/resolve'

// --- copied pixel helper (picasso_conic.test.ts:24) -----------------------
function coloredPixels(svg: string, width: number): number {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const w = img.width
  const h = img.height
  const px = img.pixels
  let colored = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = px[i] ?? 0
      const g = px[i + 1] ?? 0
      const b = px[i + 2] ?? 0
      const a = px[i + 3] ?? 0
      const nearWhite = r > 247 && g > 247 && b > 247
      if (a >= 8 && !nearWhite) colored++
    }
  }
  return colored
}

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

const inkFill = { paint: { fill: { kind: 'hex' as const, value: '#101010' } } }

/** A doc whose root group holds the given children. */
function rootDoc(children: Shape[], extra?: Partial<Document>): Document {
  return {
    size: 128,
    background: { kind: 'hex', value: '#ffffff' },
    root: { kind: 'group', children },
    ...extra,
  }
}

// A filled circle carrying an id.
const idCircle = (r: number, id: string): Shape => ({
  kind: 'circle',
  center: { x: 0, y: 0 },
  r,
  id,
  ...inkFill,
})

describe('Slice F — critic patch ops', () => {
  it('addBoolean(subtract) combines two ordered siblings into a holed path', () => {
    const doc = rootDoc([idCircle(0.6, 'big'), idCircle(0.3, 'small')])
    const res = applyPatch(doc, [{ op: 'addBoolean', ids: ['big', 'small'], booleanOp: 'subtract' }])
    expect(res.applied).toBe(1)
    expect(res.errors).toEqual([])

    // The two operands are replaced by exactly one boolean node at root.
    expect(res.doc.root.children.length).toBe(1)
    const node = res.doc.root.children[0]!
    expect(node.kind).toBe('boolean')

    const { svg, warnings } = compileToSvg(res.doc)
    expect(warnings).toEqual([])
    // Center pixel is the hole (background), big disc alone fills it.
    expect(isNearWhite(centerPixel(svg, 256))).toBe(true)
    const solid = compileToSvg(rootDoc([idCircle(0.6, 'big')])).svg
    expect(isNearWhite(centerPixel(solid, 256))).toBe(false)
  })

  it('ids ORDER is load-bearing: subtract base is ids[0]', () => {
    const a = idCircle(0.6, 'a')
    const b = idCircle(0.3, 'b')
    const big = compileToSvg(
      applyPatch(rootDoc([a, b]), [{ op: 'addBoolean', ids: ['a', 'b'], booleanOp: 'subtract' }]).doc,
    )
    const small = compileToSvg(
      applyPatch(rootDoc([a, b]), [{ op: 'addBoolean', ids: ['b', 'a'], booleanOp: 'subtract' }]).doc,
    )
    // big-minus-small (a base) keeps a ring and compiles clean; small-minus-big
    // (b base, fully inside a) is empty → warned. The ordering decides the base.
    expect(big.warnings).toEqual([])
    expect(coloredPixels(big.svg, 256)).toBeGreaterThan(0)
    expect(small.warnings.length).toBeGreaterThan(0)
    expect(coloredPixels(big.svg, 256)).toBeGreaterThan(coloredPixels(small.svg, 256))
  })

  it('addBoolean inserts the result at the lowest original sibling index', () => {
    const doc = rootDoc([idCircle(0.6, 'a'), idCircle(0.3, 'b'), idCircle(0.1, 'tail')])
    // ids given out of document order; result lands at index 1 (min of a@0,b@1? no — a@0,b@1).
    const res = applyPatch(doc, [{ op: 'addBoolean', ids: ['b', 'a'], booleanOp: 'union' }])
    expect(res.applied).toBe(1)
    expect(res.doc.root.children.length).toBe(2)
    expect(res.doc.root.children[0]!.kind).toBe('boolean') // min index was 0 (a)
    expect(res.doc.root.children[1]!.id).toBe('tail')
  })

  it('cross-parent / missing ids are a no-op with an error; doc unchanged', () => {
    const inner: Shape = { kind: 'group', id: 'inner', children: [idCircle(0.2, 'nested')] }
    const doc = rootDoc([idCircle(0.6, 'top'), inner])
    // 'top' is under root, 'nested' is under inner → not siblings.
    const res = applyPatch(doc, [{ op: 'addBoolean', ids: ['top', 'nested'], booleanOp: 'subtract' }])
    expect(res.applied).toBe(0)
    expect(res.errors.length).toBe(1)
    // Original structure intact (clone, but structurally identical).
    expect(res.doc.root.children.length).toBe(2)

    const missing = applyPatch(doc, [{ op: 'addBoolean', ids: ['top', 'ghost'], booleanOp: 'union' }])
    expect(missing.applied).toBe(0)
    expect(missing.errors.length).toBe(1)
  })

  it('addOffset wraps exactly one node and grows it', () => {
    const doc = rootDoc([idCircle(0.4, 'disc')])
    const res = applyPatch(doc, [{ op: 'addOffset', id: 'disc', by: 0.1 }])
    expect(res.applied).toBe(1)
    expect(res.doc.root.children.length).toBe(1)
    expect(res.doc.root.children[0]!.kind).toBe('offset')

    const grown = compileToSvg(res.doc)
    expect(grown.warnings).toEqual([])
    const base = compileToSvg(rootDoc([idCircle(0.4, 'disc')]))
    expect(coloredPixels(grown.svg, 256)).toBeGreaterThan(coloredPixels(base.svg, 256))
  })

  it('addOffset carries through join + flattenTol only when present', () => {
    const doc = rootDoc([idCircle(0.4, 'disc')])
    const plain = applyPatch(doc, [{ op: 'addOffset', id: 'disc', by: 0.05 }]).doc
    const node = plain.root.children[0]! as Extract<Shape, { kind: 'offset' }>
    expect('join' in node).toBe(false)
    expect('flattenTol' in node).toBe(false)

    const full = applyPatch(doc, [
      { op: 'addOffset', id: 'disc', by: 0.05, join: 'miter', flattenTol: 0.002 },
    ]).doc
    const fnode = full.root.children[0]! as Extract<Shape, { kind: 'offset' }>
    expect(fnode.join).toBe('miter')
    expect(fnode.flattenTol).toBe(0.002)
  })

  it('a degenerate (empty) boolean pushes a warning so the adopt gate rejects', () => {
    // Two disjoint discs intersected → empty result → warning, no throw.
    const left: Shape = { kind: 'circle', center: { x: -0.6, y: 0 }, r: 0.2, id: 'l', ...inkFill }
    const right: Shape = { kind: 'circle', center: { x: 0.6, y: 0 }, r: 0.2, id: 'r', ...inkFill }
    const doc = rootDoc([left, right])
    const res = applyPatch(doc, [{ op: 'addBoolean', ids: ['l', 'r'], booleanOp: 'intersect' }])
    expect(res.applied).toBe(1)
    let warnings: string[] = []
    expect(() => {
      warnings = compileToSvg(res.doc).warnings
    }).not.toThrow()
    expect(warnings.length).toBeGreaterThan(0)
  })

  it('the generic replace/insert ops still accept a full Boolean/Offset Shape', () => {
    const doc = rootDoc([idCircle(0.5, 'x')])
    const boolean: Shape = {
      kind: 'boolean',
      op: 'subtract',
      children: [idCircle(0.6, 'b'), idCircle(0.3, 's')],
      ...inkFill,
    }
    const op: PatchOp = { op: 'replace', id: 'x', shape: boolean }
    const res = applyPatch(doc, [op])
    expect(res.applied).toBe(1)
    expect(res.doc.root.children[0]!.kind).toBe('boolean')
    expect(compileToSvg(res.doc).warnings).toEqual([])
  })

  // --- Fix 2 regression: setAttr re-validation gate -------------------------
  it('setAttr a non-numeric string into a numeric field (circle.r) is REJECTED, not adopted', () => {
    const doc = rootDoc([idCircle(0.4, 'c')])
    // value widened to string|number for discriminant flips; a string in r must be
    // caught by the post-patch zod re-validation, not silently rendered as NaN.
    const op: PatchOp = { op: 'setAttr', id: 'c', path: ['r'], value: 'big' }
    const res = applyPatch(doc, [op])
    // Not adopted: applied resets to 0, a validation error is surfaced, and the
    // returned doc is the ORIGINAL (r still the valid number).
    expect(res.applied).toBe(0)
    expect(res.errors.some((e) => /validation/.test(e))).toBe(true)
    const c = res.doc.root.children[0]! as Extract<Shape, { kind: 'circle' }>
    expect(c.r).toBe(0.4)
  })

  it('setAttr a legitimate numeric value into a numeric field still applies', () => {
    const doc = rootDoc([idCircle(0.4, 'c')])
    const op: PatchOp = { op: 'setAttr', id: 'c', path: ['r'], value: 0.55 }
    const res = applyPatch(doc, [op])
    expect(res.applied).toBe(1)
    expect(res.errors).toEqual([])
    const c = res.doc.root.children[0]! as Extract<Shape, { kind: 'circle' }>
    expect(c.r).toBe(0.55)
  })
})
