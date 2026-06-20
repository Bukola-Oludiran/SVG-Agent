// Slice 6 — seeded imperfection (`applyImperfection()`).
//
// The deterministic resolver's LAST pass perturbs each jittered shape by draws
// from a per-shape `mulberry32(seed ^ hash(id))` stream (never Math.random), so:
//   - the SAME IR + seed reproduces byte-identical SVG (E-DETERMINISM)
//   - distinct seeds diverge, identical seeds agree (E-SEED-SENSITIVITY)
//   - reordering id'd siblings doesn't change which draw each gets (E-STABLE-ID-ORDER)
//   - a feature-free doc is byte-identical to the pre-feature output (E-OFF-BY-DEFAULT)
//   - a peelCorner emits a lifted-corner <path> that rasterizes (E-PEEL-RENDERS)
//   - `src/` never reaches for Math.random (the grep guard)

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import type { Document, Shape } from '../src/ir/types'
import { compileToSvg } from '../src/compile/resolve'

/** A small scene with two id'd, jittered siblings of identical geometry. */
function scene(opts: { seed?: number; order?: 'ab' | 'ba'; peel?: boolean } = {}): Document {
  const a: Shape = {
    kind: 'rect',
    id: 'a',
    center: { x: -0.3, y: 0 },
    width: 0.3,
    height: 0.3,
    jitter: { rotationDeg: 6, offset: 0.05 },
    paint: { fill: { kind: 'hex', value: '#c0392b' } },
  }
  const b: Shape = {
    kind: 'rect',
    id: 'b',
    center: { x: 0.3, y: 0 },
    width: 0.3,
    height: 0.3,
    jitter: { rotationDeg: 6, offset: 0.05, ...(opts.peel ? { peelCorner: 'tr' as const } : {}) },
    paint: { fill: { kind: 'hex', value: '#2980b9' } },
  }
  return {
    size: 128,
    ...(opts.seed != null ? { imperfection: { seed: opts.seed } } : {}),
    root: { kind: 'group', children: opts.order === 'ba' ? [b, a] : [a, b] },
  }
}

function colored(svg: string, width: number): number {
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: '#ffffff' }).render()
  const px = img.pixels
  let n = 0
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] ?? 0
    const g = px[i + 1] ?? 0
    const b = px[i + 2] ?? 0
    const a = px[i + 3] ?? 0
    if (a >= 8 && !(r > 247 && g > 247 && b > 247)) n++
  }
  return n
}

describe('seeded imperfection (Slice 6)', () => {
  it('E-DETERMINISM: same IR + seed → byte-identical SVG', () => {
    const doc = scene({ seed: 11 })
    const a = compileToSvg(doc).svg
    const b = compileToSvg(structuredClone(doc)).svg
    expect(a).toBe(b)
  })

  it('E-SEED-SENSITIVITY: seed 7 ≠ seed 8, but seed 7 twice is identical', () => {
    const s7a = compileToSvg(scene({ seed: 7 })).svg
    const s7b = compileToSvg(scene({ seed: 7 })).svg
    const s8 = compileToSvg(scene({ seed: 8 })).svg
    expect(s7a).toBe(s7b)
    expect(s7a).not.toBe(s8)
  })

  it('E-STABLE-ID-ORDER: reordering id\'d siblings does not change which draw each gets', () => {
    // Extract the emitted transform for shape #a, regardless of sibling order.
    const transformOf = (svg: string, id: string): string => {
      const m = svg.match(new RegExp(`id="${id}"[^>]*transform="([^"]*)"`))
      return m?.[1] ?? ''
    }
    const ab = compileToSvg(scene({ seed: 5, order: 'ab' })).svg
    const ba = compileToSvg(scene({ seed: 5, order: 'ba' })).svg
    expect(transformOf(ab, 'a')).toBe(transformOf(ba, 'a'))
    expect(transformOf(ab, 'b')).toBe(transformOf(ba, 'b'))
    // And the jitter actually moved the shape (a non-empty transform).
    expect(transformOf(ab, 'a')).not.toBe('')
  })

  it('E-OFF-BY-DEFAULT: no imperfection ⇒ byte-identical to the pre-feature output', () => {
    const withFlag = scene({ seed: 9 })
    const { imperfection: _omit, ...withoutFlag } = withFlag
    // A doc carrying jitter hints but NO imperfection seed must compile exactly as
    // if the imperfection pass did not exist (the pass is a total no-op).
    const off = compileToSvg(withoutFlag as Document).svg
    // Re-derive the "pre-feature" baseline by stripping jitter entirely: the seedless
    // doc with jitter present must equal the doc with jitter removed.
    const stripped: Document = structuredClone(withoutFlag as Document)
    for (const c of stripped.root.children) delete (c as Shape).jitter
    expect(off).toBe(compileToSvg(stripped).svg)
  })

  it('E-PEEL-RENDERS: jitterPeel="tr" emits a lifted-corner <path> sibling and rasterizes non-flat', () => {
    const noPeel = scene({ seed: 3, peel: false })
    const peeled = scene({ seed: 3, peel: true })
    const svgNoPeel = compileToSvg(noPeel).svg
    const svgPeel = compileToSvg(peeled).svg
    // The peel adds exactly one extra <path> (the flap) over the no-peel scene.
    const paths = (s: string) => (s.match(/<path /g) ?? []).length
    expect(paths(svgPeel)).toBe(paths(svgNoPeel) + 1)
    // The flap shifts coverage — the rasters differ and the peeled one paints pixels.
    expect(svgPeel).not.toBe(svgNoPeel)
    expect(colored(svgPeel, 128)).toBeGreaterThan(0)
  })

  // Fix 7: applyImperfection keys id-less shapes by STRUCTURAL PATH, not a flat
  // pre-order counter. A preceding brushed-metal conic expands into N id-less wedge
  // children; a flat counter would bump the index of every later id-less jittered
  // shape, coupling its key (and jitter) to the wedge count and breaking determinism.
  it('E-CONIC-DETERMINISM: id-less jittered shape is stable with a brushed-metal conic present', () => {
    // Scene: a brushed-metal disc (expands to a wedge-fan of id-less paths) followed
    // by an ID-LESS jittered rect. The rect carries no id, so it keys on its path.
    const sceneWithConic = (): Document => ({
      size: 128,
      imperfection: { seed: 13 },
      globalLight: { angleDeg: 90 },
      root: {
        kind: 'group',
        children: [
          // brushed-metal, no explicit fill → applyMaterials assigns a conicGradient
          // that expandConics turns into many id-less wedge <path>s.
          { kind: 'circle', id: 'platter', center: { x: -0.3, y: 0 }, r: 0.3, material: 'brushed-metal' },
          // ID-LESS jittered sibling AFTER the conic host.
          {
            kind: 'rect',
            center: { x: 0.3, y: 0 },
            width: 0.3,
            height: 0.3,
            jitter: { rotationDeg: 6, offset: 0.05 },
            paint: { fill: { kind: 'hex', value: '#2980b9' } },
          },
        ],
      },
    })
    // Same IR rendered twice → byte-identical (the wedge insertion is deterministic
    // and the id-less rect's path-key is unaffected by it).
    const a = compileToSvg(sceneWithConic()).svg
    const b = compileToSvg(structuredClone(sceneWithConic())).svg
    expect(a).toBe(b)

    // The id-less rect's jitter must be DECOUPLED from the wedge count: removing the
    // conic material (so no wedges are inserted) leaves the rect at the same sibling
    // path, so its emitted jitter transform is identical either way.
    const transformOfBlueRect = (svg: string): string => {
      // The blue rect is the only element with fill #2980b9 (or its url-free rect).
      const m = svg.match(/<rect[^>]*fill="#2980b9"[^>]*transform="([^"]*)"/)
        ?? svg.match(/transform="([^"]*)"[^>]*fill="#2980b9"/)
      return m?.[1] ?? ''
    }
    const noConic = structuredClone(sceneWithConic())
    // Drop the material so the first child stays a plain circle (no wedge expansion),
    // keeping the blue rect at the SAME structural path (sibling index 1).
    delete (noConic.root.children[0] as Shape & { material?: unknown }).material
    const svgNoConic = compileToSvg(noConic).svg
    const tWith = transformOfBlueRect(a)
    const tWithout = transformOfBlueRect(svgNoConic)
    expect(tWith).not.toBe('') // jitter actually moved it
    expect(tWith).toBe(tWithout) // and is independent of the inserted wedges
  })

  it('Math.random grep guard: src/ never uses Math.random', () => {
    const offenders: string[] = []
    const walk = (dir: string): void => {
      for (const ent of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, ent.name)
        if (ent.isDirectory()) walk(p)
        else if (ent.name.endsWith('.ts')) {
          const txt = readFileSync(p, 'utf8')
          // Allow the word inside a comment that explicitly forbids it; flag real calls.
          if (/Math\.random\s*\(/.test(txt)) offenders.push(p)
        }
      }
    }
    walk(join(__dirname, '..', 'src'))
    expect(offenders).toEqual([])
  })
})
