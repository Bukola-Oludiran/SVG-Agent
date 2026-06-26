// Auto-fit / padding (Track A #3) + the root-group-transform fix. The outer group now carries (a) the
// root group's own transform (previously silently dropped) and (b) an optional Document.fit that scales
// content to the viewBox with a margin. Default (no root transform, no fit) stays byte-identical.

import { describe, it, expect } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import type { Document, Shape } from '../src/ir/types'

const ink = { fill: { kind: 'hex' as const, value: '#000' } }
function doc(root: Document['root'], extra: Partial<Document> = {}): Document {
  return { size: 512, root, ...extra }
}
const smallCircle: Shape = { kind: 'circle', center: { x: 0, y: 0 }, r: 0.25, paint: ink }

describe('root-group transform (the dropped-transform fix)', () => {
  it('a transform on the root group is now applied (was silently dropped)', () => {
    const plain = compileToSvg(doc({ kind: 'group', children: [smallCircle] })).svg
    const scaled = compileToSvg(doc({ kind: 'group', transform: { scale: 0.5 }, children: [smallCircle] })).svg
    // same circle geometry (cx/cy/r unchanged); the difference is the OUTER matrix carrying the 0.5.
    expect(plain).toContain('r="0.25"')
    expect(scaled).toContain('r="0.25"')
    expect(plain).not.toBe(scaled)
    // root scale 0.5 halves the outer matrix scale (256 → 128).
    expect(plain).toContain('matrix(256 0 0 -256 256 256)')
    expect(scaled).toContain('matrix(128 0 0 -128 256 256)')
  })

  it('no root transform + no fit ⇒ byte-identical to the bare npMatrix outer group', () => {
    const svg = compileToSvg(doc({ kind: 'group', children: [smallCircle] })).svg
    expect(svg).toContain('matrix(256 0 0 -256 256 256)')
  })
})

describe('Document.fit', () => {
  it('scales a small mark up to fill the viewBox (margin 0)', () => {
    // r=0.25 content → half-extent 0.25 → fit to 1.0 ⇒ ×4 ⇒ outer scale 256×4 = 1024.
    const svg = compileToSvg(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: 0 } })).svg
    expect(svg).toContain('matrix(1024 0 0 -1024 256 256)')
  })

  it('margin leaves slack: fit to (1-margin)', () => {
    // margin 0.5 ⇒ target half-extent 0.5 ⇒ ×2 ⇒ outer scale 512.
    const svg = compileToSvg(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: 0.5 } })).svg
    expect(svg).toContain('matrix(512 0 0 -512 256 256)')
  })

  it('recenters off-center content', () => {
    const off: Shape = { kind: 'circle', center: { x: 0.5, y: 0.5 }, r: 0.1, paint: ink }
    const svg = compileToSvg(doc({ kind: 'group', children: [off] }, { fit: { margin: 0 } })).svg
    // content centered at (0.5,0.5) is translated to origin before scaling → the outer matrix's
    // translate component (e,f) shifts off the centered 256/256.
    const m = svg.match(/matrix\(([^)]+)\)/)![1]!.split(' ').map(Number)
    expect(m[4]).not.toBeCloseTo(256, 1)
    expect(m[5]).not.toBeCloseTo(256, 1)
  })

  it('fit covers line shapes (open strokes are not missed)', () => {
    const line: Shape = { kind: 'line', a: { x: -0.1, y: 0 }, b: { x: 0.1, y: 0 }, paint: { stroke: { kind: 'hex', value: '#000' }, strokeWidth: 0.01 } }
    // half-width 0.1 → fit margin 0 → ×10 → outer scale 2560. (A bbox that ignored lines would mis-scale.)
    const svg = compileToSvg(doc({ kind: 'group', children: [line] }, { fit: { margin: 0 } })).svg
    expect(svg).toContain('matrix(2560 0 0 -2560 256 256)')
  })

  it('round-trips through .pml', () => {
    const back = xmlToDocument(documentToXml(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: 0.1 } })))
    expect(back.fit).toEqual({ margin: 0.1 })
  })
})

describe('fit — recursive walker (nested transforms, symmetry, rotation, compose)', () => {
  const outerMatrix = (svg: string): number[] => svg.match(/matrix\(([^)]+)\)/)![1]!.split(' ').map(Number)

  it('measures content inside a transformed CHILD group (transform not dropped in the walker)', () => {
    const off: Shape = { kind: 'circle', center: { x: 0, y: 0 }, r: 0.05, paint: ink }
    const nested = doc({ kind: 'group', children: [{ kind: 'group', transform: { translate: { x: 0.4, y: 0 } }, children: [off] }] }, { fit: { margin: 0 } })
    const flat = doc({ kind: 'group', children: [{ kind: 'circle', center: { x: 0.4, y: 0 }, r: 0.05, paint: ink }] }, { fit: { margin: 0 } })
    // a child translate must be measured: nested ≡ the same circle placed flat at (0.4,0)
    expect(outerMatrix(compileToSvg(nested).svg)).toEqual(outerMatrix(compileToSvg(flat).svg))
  })

  it('measures ALL symmetry instances, not just the motif', () => {
    const motif: Shape = { kind: 'circle', center: { x: 0.3, y: 0 }, r: 0.05, paint: ink }
    const sym: Shape = { kind: 'symmetry', symmetry: { op: 'radial', count: 4, around: { x: 0, y: 0 } }, child: motif }
    const m = outerMatrix(compileToSvg(doc({ kind: 'group', children: [sym] }, { fit: { margin: 0 } })).svg)
    // 4 instances span ±0.35 (0.3+0.05) → fit ×(1/0.35)=2.857 → 256×2.857≈731.4, recentred at 256.
    expect(m[0]).toBeCloseTo(731.4286, 1)
    expect(m[4]).toBeCloseTo(256, 1)
  })

  it("a rotated shape's AABB grows to its rotated corners", () => {
    const rect: Shape = { kind: 'rect', center: { x: 0, y: 0 }, width: 0.4, height: 0.2, transform: { rotate: 45 }, paint: ink }
    const rotated = outerMatrix(compileToSvg(doc({ kind: 'group', children: [rect] }, { fit: { margin: 0 } })).svg)[0]!
    const unrot = outerMatrix(compileToSvg(doc({ kind: 'group', children: [{ ...rect, transform: undefined }] }, { fit: { margin: 0 } })).svg)[0]!
    expect(rotated).toBeLessThan(unrot) // rotated diagonal is wider → smaller fit scale
  })

  it('fit composes with a root-group transform (3-way compose order)', () => {
    const svg = compileToSvg(doc({ kind: 'group', transform: { scale: 0.5 }, children: [smallCircle] }, { fit: { margin: 0 } })).svg
    // fit cancels the manual scale: r=0.25 under root 0.5 → content half-extent 0.125, fit ×8 ⇒ 256×... =
    // the SAME as fitting the bare r=0.25 (fit normalizes regardless of the root scale). Outer scale = 1024.
    expect(svg).toContain('matrix(1024 0 0 -1024 256 256)')
  })
})

describe('fit — margin clamp + text warning', () => {
  it('negative margin clamps to 0 (does not over-fill)', () => {
    const neg = compileToSvg(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: -0.5 } })).svg
    const zero = compileToSvg(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: 0 } })).svg
    expect(neg).toBe(zero)
  })

  it('margin ≥ 1 clamps to a near-point fit (not a silent no-op at 256)', () => {
    const svg = compileToSvg(doc({ kind: 'group', children: [smallCircle] }, { fit: { margin: 1 } })).svg
    const m = svg.match(/matrix\(([^)]+)\)/)![1]!.split(' ').map(Number)
    // clamped to target 0.001 ⇒ content shrinks to a near-point (tiny scale), NOT left at the no-fit 256.
    expect(m[0]).toBeGreaterThan(0)
    expect(m[0]).toBeLessThan(256)
  })

  it('warns when fit cannot measure a plain text node', () => {
    const t: Shape = { kind: 'text', at: { x: 0, y: 0 }, content: 'WIDE WORDMARK', fontSize: 0.2 }
    const { warnings } = compileToSvg(doc({ kind: 'group', children: [smallCircle, t] }, { fit: { margin: 0 } }))
    expect(warnings.some((w) => w.includes('fit cannot measure plain text'))).toBe(true)
  })
})
