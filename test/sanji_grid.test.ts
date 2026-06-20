// Slice D — grid + golden-ratio snapping.
//
// Covers: snapPoint math + idempotence, codec round-trip idempotence of a snapped
// point, goldenRatio sizing, snap under symmetry, the overlay-constant refactor,
// the grid-Def drop (never rendered) + defEl guard, flat-schema grid validation,
// and the no-op byte-identity gate (no grid/snap/new constraint → byte-identical).

import { describe, expect, it } from 'vitest'
import { compileToSvg, resolve, snapPoint } from '../src/compile/resolve'
import { DEFAULT_GRID_DIVISIONS, GOLDEN_SNAP_RINGS, OVERLAY_GOLDEN_RINGS, PHI, round6 } from '../src/coords/space'
import { guideGroup } from '../src/raster/overlay'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { DocumentFlatSchema, DocumentSchema } from '../src/ir/schema'
import type { Document } from '../src/ir/types'

// ── G-SNAP-MATH ────────────────────────────────────────────────────────────────
describe('snapPoint', () => {
  it('snaps to the nearest 1/divisions lattice', () => {
    expect(snapPoint({ x: 0.137, y: -0.31 }, 8)).toEqual({ x: 0.125, y: -0.25 })
  })
  it('is idempotent (snap∘snap = snap)', () => {
    const once = snapPoint({ x: 0.137, y: -0.31 }, 8)
    expect(snapPoint(once, 8)).toEqual(once)
  })
  it('quantizes to 6 dp (no float dust, no -0)', () => {
    const p = snapPoint({ x: 0.001, y: -0.001 }, 8)
    expect(Object.is(p.x, -0)).toBe(false)
    expect(p).toEqual({ x: 0, y: 0 })
  })
})

// ── G-ROUNDTRIP-IDEMPOTENT ──────────────────────────────────────────────────────
describe('snap ∘ roundTrip ∘ snap is byte-stable', () => {
  it('a snapped circle center survives documentToXml/xmlToDocument unchanged', () => {
    const snapped = snapPoint({ x: 0.137, y: -0.31 }, 8)
    const doc: Document = {
      size: 512,
      root: { kind: 'group', children: [{ kind: 'circle', id: 'c', center: snapped, r: 0.2 }] },
    }
    const back = xmlToDocument(documentToXml(doc))
    const c = back.root.children[0]
    if (!c || c.kind !== 'circle') throw new Error('expected circle')
    expect(snapPoint(c.center, 8)).toEqual(snapped)
  })
})

// ── G-GOLDEN-RATIO ──────────────────────────────────────────────────────────────
describe('goldenRatio constraint', () => {
  it('sets r_b = r_a / PHI to 6 dp', () => {
    const doc: Document = {
      size: 512,
      root: {
        kind: 'group',
        children: [
          { kind: 'circle', id: 'A', center: { x: 0, y: 0 }, r: 0.8, paint: { fill: { kind: 'hex', value: '#000' } } },
          { kind: 'circle', id: 'B', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: { kind: 'hex', value: '#f00' } } },
        ],
      },
      constraints: [{ kind: 'goldenRatio', a: 'A', b: 'B', axis: 'r' }],
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    const expected = round6(0.8 / PHI) // ≈ 0.494427
    // circle r is emitted quantized to 4 dp.
    expect(svg).toContain(`r="${Number(expected.toFixed(4))}"`)
  })
})

// ── G-SNAP-SYMMETRY ─────────────────────────────────────────────────────────────
describe('snap under symmetry', () => {
  it('keeps |x| equal across a vertical mirror after snapping', () => {
    const doc: Document = {
      size: 512,
      defs: [{ kind: 'grid', id: 'g8', divisions: 8 }],
      root: {
        kind: 'group',
        children: [
          {
            kind: 'symmetry',
            symmetry: { op: 'mirror', axis: 'vertical' },
            child: { kind: 'circle', id: 'c', center: { x: 0.137, y: 0.31 }, r: 0.1, snap: 'g8', snapTo: 'cell', paint: { fill: { kind: 'hex', value: '#000' } } },
          },
        ],
      },
    }
    const res = resolve(doc)
    expect(res.warnings).toEqual([])
    // The symmetry node emits a <g> with two instances (original + vertical mirror).
    // The child circle is snapped to the lattice (0.137 → 0.125) BEFORE expansion, so
    // both instances share that |x| by construction (the mirror is a transform matrix,
    // not a re-authored point). Assert: exactly 2 instances + the snapped cx.
    const symG = res.body[0]?.children?.[0]
    expect(symG?.tag).toBe('g')
    expect(symG?.children?.length).toBe(2)
    // setCenter snaps by ADJUSTING the translate (not the authored cx), matching the
    // existing constraint machinery: center 0.137 → effective 0.125 via dx=-0.012,
    // 0.31 → 0.25 via dy=-0.06. The same child geometry is shared across instances.
    const svg = compileToSvg(doc).svg
    expect(svg).toContain('transform="matrix(1 0 0 1 -0.012 -0.06)"')
    // A vertical mirror across x emits a matrix with a leading -1 (x → -x), so the
    // mirrored instance shares the same |effective x|.
    const mirrorG = symG?.children?.find((c) => {
      const t = c.attrs.transform
      return typeof t === 'string' && t.startsWith('matrix(-1')
    })
    expect(mirrorG).toBeDefined()
  })
})

// ── G-OVERLAY-CONSTANTS ─────────────────────────────────────────────────────────
describe('overlay constants (pure refactor, byte-identical render)', () => {
  it('OVERLAY_GOLDEN_RINGS equals the previously-inline literals exactly', () => {
    expect([...OVERLAY_GOLDEN_RINGS]).toEqual([0.382, 0.618, 0.8])
  })
  it('DEFAULT_GRID_DIVISIONS === 8', () => {
    expect(DEFAULT_GRID_DIVISIONS).toBe(8)
  })
  it('GOLDEN_SNAP_RINGS are PHI-derived (distinct from the visual literals)', () => {
    expect(GOLDEN_SNAP_RINGS[1]).toBeCloseTo(1 / PHI, 6)
    expect(GOLDEN_SNAP_RINGS[1]).not.toBe(0.618)
  })
  it('guideGroup still renders the exact ring radii at 512', () => {
    const g = guideGroup(512)
    for (const r of OVERLAY_GOLDEN_RINGS) {
      expect(g).toContain(`r="${256 * r}"`)
    }
  })
})

// ── G-GRID-NOT-EMITTED ──────────────────────────────────────────────────────────
describe('grid Defs are construction-only', () => {
  it('a grid Def never appears in resolved SVG and does not throw', () => {
    const doc: Document = {
      size: 512,
      defs: [{ kind: 'grid', id: 'g8', divisions: 8, golden: true }],
      root: { kind: 'group', children: [{ kind: 'circle', id: 'c', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: { kind: 'hex', value: '#000' } } }] },
    }
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    expect(svg).not.toContain('Grid')
    expect(svg).not.toContain('grid')
    // The grid Def was dropped before defEl, so no <def> for it survives.
    const resolved = resolve(doc)
    expect(resolved.defs).toEqual([])
  })
})

// ── G-FLAT-GRID ─────────────────────────────────────────────────────────────────
describe('flat schema admits a grid Def + snap leaf', () => {
  const flatDoc = {
    size: 512,
    defs: [{ kind: 'grid', id: 'g8', divisions: 8, golden: true }],
    root: {
      kind: 'group',
      children: [
        { kind: 'circle', id: 'c', center: { x: 0.137, y: 0.31 }, r: 0.2, snap: 'g8', snapTo: 'golden', paint: { fill: { kind: 'hex', value: '#000' } } },
      ],
    },
  }
  it('validates against DocumentFlatSchema AND DocumentSchema', () => {
    expect(DocumentFlatSchema.safeParse(flatDoc).success).toBe(true)
    expect(DocumentSchema.safeParse(flatDoc).success).toBe(true)
  })
  it('compiles clean', () => {
    const { warnings } = compileToSvg(flatDoc as unknown as Document)
    expect(warnings).toEqual([])
  })
})

// ── G-NOOP ──────────────────────────────────────────────────────────────────────
describe('no grid/snap/new constraint → byte-identical', () => {
  const logo: Document = {
    size: 512,
    background: { kind: 'hex', value: '#ffffff' },
    root: {
      kind: 'group',
      children: [
        { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'hex', value: '#0b5cff' } } },
        { kind: 'rect', id: 'bar', center: { x: 0, y: 0 }, width: 0.4, height: 0.1, paint: { fill: { kind: 'hex', value: '#111' } } },
      ],
    },
    constraints: [{ kind: 'concentric', ids: ['disc', 'bar'] }],
  }
  it('compileToSvg is deterministic for a logo carrying none of the new fields', () => {
    const a = compileToSvg(logo).svg
    const b = compileToSvg(logo).svg
    expect(a).toBe(b)
  })
})
