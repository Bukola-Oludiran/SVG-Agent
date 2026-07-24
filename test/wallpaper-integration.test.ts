import { describe, expect, it } from 'vitest'
import { symmetryInstances, compileToSvg } from '../src/compile/resolve'
import { lowerToRings, FLATTEN_TOL, symmetryMats } from '../src/compile/booleans'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { rasterize } from '../src/raster/rasterize'
import { IR_AUTHORING_GUIDE } from '../src/llm/ir_guide'
import { isIdentity } from '../src/coords/mat'
import { WALLPAPER_GROUPS, WALLPAPER_ORDER, type WallpaperGroup, type Cell } from '../src/coords/wallpaper'
import type { Document, Shape, SymmetryOp } from '../src/ir/types'

// Representative cell basis per lattice family (the author supplies these per group).
function cellFor(g: WallpaperGroup): Cell {
  const hex = new Set(['p3', 'p3m1', 'p31m', 'p6', 'p6m'])
  const rhombic = new Set(['cm', 'cmm'])
  if (hex.has(g)) return { a: { x: 0.5, y: 0 }, b: { x: -0.25, y: 0.433 } }
  if (rhombic.has(g)) return { a: { x: 0.3, y: 0.3 }, b: { x: 0.3, y: -0.3 } }
  return { a: { x: 0.4, y: 0 }, b: { x: 0, y: 0.4 } }
}
const wp = (group: WallpaperGroup, rows = 2, cols = 2): Extract<SymmetryOp, { op: 'wallpaper' }> => ({
  op: 'wallpaper',
  group,
  cell: cellFor(group),
  rows,
  cols,
})

describe('wallpaper — resolver instances', () => {
  it('instance count == rows*cols*order for all 17 groups', () => {
    for (const g of WALLPAPER_GROUPS) {
      const mats = symmetryInstances(wp(g, 3, 2), true)
      expect(mats.length).toBe(3 * 2 * WALLPAPER_ORDER[g])
    }
  })

  it('includeOriginal:false drops exactly the one center-cell identity', () => {
    const withO = symmetryInstances(wp('p4m', 3, 3), true)
    const withoutO = symmetryInstances(wp('p4m', 3, 3), false)
    expect(withoutO.length).toBe(withO.length - 1)
    expect(withO.filter((m) => isIdentity(m)).length).toBe(1)
    expect(withoutO.filter((m) => isIdentity(m)).length).toBe(0)
  })

  it('wallpaper-p1 matches the array op (same centered lattice convention)', () => {
    const cell = { a: { x: 0.4, y: 0 }, b: { x: 0, y: 0.4 } }
    const wpP1 = symmetryInstances({ op: 'wallpaper', group: 'p1', cell, rows: 3, cols: 3 }, true)
    const arr = symmetryInstances({ op: 'array', rows: 3, cols: 3, step: { x: 0.4, y: 0.4 } }, true)
    expect(wpP1.length).toBe(arr.length)
    for (let i = 0; i < arr.length; i++) for (let k = 0; k < 6; k++) expect(wpP1[i]![k]).toBeCloseTo(arr[i]![k]!, 9)
  })

  it('deterministic: same op → deep-equal Mat[]', () => {
    expect(symmetryInstances(wp('p6m'), true)).toEqual(symmetryInstances(wp('p6m'), true))
  })

  it('CAP: a huge p6m tiling stays ≤ MAX_WALLPAPER_INSTANCES and is deterministic', () => {
    const a = symmetryInstances(wp('p6m', 1000, 1000), true)
    expect(a.length).toBeLessThanOrEqual(2000)
    expect(a.length).toBe(symmetryInstances(wp('p6m', 1000, 1000), true).length)
  })

  it('render and boolean paths produce IDENTICAL instance matrices (I5 — no drift)', () => {
    for (const g of ['p4', 'p6m', 'pgg'] as WallpaperGroup[]) {
      const sym = { kind: 'symmetry' as const, symmetry: wp(g, 3, 2), child: motif }
      expect(symmetryMats(sym.symmetry)).toEqual(symmetryInstances(sym.symmetry, true))
    }
  })

  it('an oblique-cell glide group keeps the eps-coincident tile in BOTH paths (exact-identity drop)', () => {
    // On an oblique cell a pg glide coset composes to an eps-near-identity DISTINCT tile; the exact
    // (not eps) includeOriginal drop must keep it, and render + boolean must agree.
    // cols=2 (even) ⇒ NO center cell ⇒ no exact origin-identity ⇒ exact-match drops NOTHING. eps would
    // have wrongly dropped the oblique glide's eps-near-identity tile here (the bug).
    const op: SymmetryOp = { op: 'wallpaper', group: 'pg', cell: { a: { x: 1, y: 0 }, b: { x: 0.3, y: 0.95 } }, rows: 3, cols: 2 }
    const renderFull = symmetryInstances(op, true).length
    const renderDrop = symmetryInstances(op, false).length
    expect(renderFull - renderDrop).toBe(0) // exact keeps the coincident tile (eps would drop it)
    expect(symmetryMats(op).length).toBe(renderFull) // boolean path agrees
  })

  it('a degenerate (zero-area) cell basis renders ONE instance, not NaN matrices', () => {
    const op: SymmetryOp = { op: 'wallpaper', group: 'p4', cell: { a: { x: 0.3, y: 0 }, b: { x: 0.6, y: 0 } }, rows: 3, cols: 3 }
    const mats = symmetryInstances(op, true)
    expect(mats).toEqual([[1, 0, 0, 1, 0, 0]])
    expect(symmetryMats(op)).toEqual([[1, 0, 0, 1, 0, 0]])
    // and it compiles to NaN-free SVG
    const { svg } = compileToSvg({ size: 128, root: { kind: 'group', children: [{ kind: 'symmetry', symmetry: op, child: motif }] } })
    expect(svg).not.toContain('NaN')
  })
})

const motif: Shape = { kind: 'polygon', points: [{ x: 0, y: 0 }, { x: 0.12, y: 0 }, { x: 0.12, y: 0.06 }, { x: 0.05, y: 0.06 }, { x: 0.05, y: 0.12 }, { x: 0, y: 0.12 }] }
function tiledDoc(group: WallpaperGroup): Document {
  return {
    size: 256,
    root: { kind: 'group', children: [{ kind: 'symmetry', symmetry: wp(group, 3, 3), child: { ...motif, paint: { fill: { kind: 'hex', value: '#5b6bff' } } } }] },
  }
}

describe('wallpaper — codec + compile', () => {
  it('retains authored ids on only one visual instance of a repeated motif', () => {
    const doc: Document = {
      size: 128,
      root: {
        kind: 'group',
        children: [{
          kind: 'symmetry',
          id: 'repeat',
          symmetry: { op: 'radial', count: 3 },
          child: {
            kind: 'group',
            id: 'motif',
            children: [{ kind: 'circle', id: 'dot', center: { x: 0.4, y: 0 }, r: 0.08 }],
          },
        }],
      },
    }
    const { svg } = compileToSvg(doc)

    expect(svg.match(/\bid="repeat"/g)).toHaveLength(1)
    expect(svg.match(/\bid="motif"/g)).toHaveLength(1)
    expect(svg.match(/\bid="dot"/g)).toHaveLength(1)
  })

  it('round-trips deep-equal through MotionXML for every one of the 17 groups', () => {
    for (const g of WALLPAPER_GROUPS) {
      const doc = tiledDoc(g)
      expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
    }
  })

  it('a non-wallpaper symmetry doc is byte-identical (additive invariant)', () => {
    const doc: Document = {
      size: 256,
      root: { kind: 'group', children: [{ kind: 'symmetry', symmetry: { op: 'array', rows: 2, cols: 2, step: { x: 0.4, y: 0.4 } }, child: motif }] },
    }
    expect(documentToXml(doc)).not.toContain('wallpaper')
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
  })

  it('compiles a p4m tiling to well-formed SVG with the right instance count', () => {
    const { svg, warnings } = compileToSvg(tiledDoc('p4m'))
    expect(warnings).toHaveLength(0)
    expect(svg).toContain('</svg>')
    expect((svg.match(/<polygon/g) ?? []).length).toBe(3 * 3 * WALLPAPER_ORDER.p4m)
  })

  it('a p6m hex tiling rasterizes to a valid, non-flat PNG (resvg smoke)', () => {
    const { svg } = compileToSvg(tiledDoc('p6m'))
    const png = rasterize(svg, { width: 256 })
    expect(png[0]).toBe(0x89) // PNG magic
    expect(png[1]).toBe(0x50)
    // non-flat: a tiled motif over the canvas yields a materially larger PNG than a blank one.
    const blank = rasterize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"></svg>', { width: 256 })
    expect(png.length).toBeGreaterThan(blank.length + 200)
  })

  it('the authoring guide teaches the wallpaper vocabulary', () => {
    expect(IR_AUTHORING_GUIDE).toContain('wallpaper')
    expect(IR_AUTHORING_GUIDE).toContain('p4m')
    expect(IR_AUTHORING_GUIDE).toContain('p6m')
  })

  it('the boolean kernel lowers a wallpaper symmetry to many polygon copies (not the [IDENT] fallback — I5)', () => {
    const sym: Shape = { kind: 'symmetry', symmetry: wp('p4', 2, 2), child: motif }
    const rings = lowerToRings(sym, FLATTEN_TOL)
    // The boolean kernel handles wallpaper: lowering yields multiple instance polygons (the union may
    // merge some), strictly more than the old default:[IDENT] single-copy fallback (which gave 1).
    expect(rings.length).toBeGreaterThan(1)
  })
})
