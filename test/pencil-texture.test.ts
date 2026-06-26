// pencilTexture Def — the colored-pencil primitive: a gentle edge waver (feTurbulence → feDisplacementMap)
// plus a fine multiplicative grain ("paper tooth"). Falsifiable on the REAL resvg raster: grain mottles a
// flat fill (interior luminance VARIANCE rises); grain=0 is a near no-op. Plus the px→normalized frequency
// conversion, the grain clamp, and a MoonXML codec round-trip.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import type { Def, Document, Shape } from '../src/ir/types'

const W = 256

function rectDoc(opts: { fill: string; filter?: string[]; defs?: Def[] }): Document {
  const rect: Shape = {
    kind: 'rect',
    center: { x: 0, y: 0 },
    width: 1.2,
    height: 1.2,
    paint: { fill: { kind: 'hex', value: opts.fill }, stroke: { kind: 'none' }, ...(opts.filter ? { filter: opts.filter } : {}) },
  }
  return {
    size: W,
    background: { kind: 'hex', value: '#ffffff' },
    ...(opts.defs ? { defs: opts.defs } : {}),
    root: { kind: 'group', children: [rect] },
  }
}

function raster(doc: Document): Uint8Array {
  const { svg, warnings } = compileToSvg(doc)
  expect(warnings).toHaveLength(0)
  expect(svg).not.toContain('NaN')
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().pixels
}

const luma = (px: Uint8Array, i: number) => 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!

/** Luminance variance over the central region (inside the fill, away from the wavering rim). */
function interiorVariance(px: Uint8Array): number {
  const vals: number[] = []
  for (let y = W * 0.3; y < W * 0.7; y++) {
    for (let x = W * 0.3; x < W * 0.7; x++) {
      vals.push(luma(px, (Math.floor(y) * W + Math.floor(x)) * 4))
    }
  }
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length
  return vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length
}

describe('pencilTexture Def — colored-pencil primitive', () => {
  it('emits the edge-waver + 3 layers: dark strokes (multiply) + light blotch & tooth (screen), px→normalized freqs (sRGB)', () => {
    const { svg } = compileToSvg(rectDoc({ fill: '#888888', filter: ['pencil'], defs: [{ kind: 'pencilTexture', id: 'pencil' }] }))
    expect(svg).toContain('color-interpolation-filters="sRGB"')
    expect(svg).toContain('feDisplacementMap')
    // strokes darken (1 multiply); blotch + tooth lighten as paper (2 screen)
    expect((svg.match(/mode="multiply"/g) ?? []).length).toBe(1)
    expect((svg.match(/mode="screen"/g) ?? []).length).toBe(2)
    expect(svg).toContain('0 0 0 0 1') // white speckle (light paper grain), not only black
    // default edgePx=26, grainPx=2.4 at size 256 → half=128 → baseFrequency = half/px.
    expect(svg).toContain('baseFrequency="4.9231"') // 128/26 edge waver
    expect(svg).toContain('baseFrequency="53.3333"') // 128/2.4 fine tooth
    expect(svg).toContain('baseFrequency="5.8182"') // 128/22 coarse blotch
    // directional strokes = ANISOTROPIC baseFrequency (two values, strokePx 3.5 → along 128/12.25, across 128/3.5)
    expect(svg).toContain('baseFrequency="10.449 36.5714"')
    // default roughnessPx=1.4 → dispScale 1.4/128.
    expect(svg).toContain('scale="0.01094"')
  })

  it('each layer (grain / stroke / blotch) independently mottles a flat fill', () => {
    const plain = interiorVariance(raster(rectDoc({ fill: '#888888' })))
    expect(plain).toBeLessThan(5) // a flat fill is near-uniform
    const only = (over: Record<string, number>) =>
      interiorVariance(raster(rectDoc({ fill: '#888888', filter: ['pencil'], defs: [{ kind: 'pencilTexture', id: 'pencil', roughnessPx: 0, grain: 0, stroke: 0, blotch: 0, ...over }] })))
    expect(only({ grain: 0.3 })).toBeGreaterThan(plain * 5)
    expect(only({ stroke: 0.4 })).toBeGreaterThan(plain * 5)
    expect(only({ blotch: 0.4 })).toBeGreaterThan(plain * 3) // coarse → fewer distinct values but still uneven
  })

  it('all strengths 0 + roughness 0 is a near no-op', () => {
    const plain = interiorVariance(raster(rectDoc({ fill: '#888888' })))
    const flat = interiorVariance(
      raster(rectDoc({ fill: '#888888', filter: ['pencil'], defs: [{ kind: 'pencilTexture', id: 'pencil', grain: 0, stroke: 0, blotch: 0, roughnessPx: 0 }] })),
    )
    expect(flat).toBeLessThan(plain + 2)
  })

  it('clamps grain to [0,1] so the speckle alpha never exceeds 1', () => {
    const { svg } = compileToSvg(rectDoc({ fill: '#888888', filter: ['pencil'], defs: [{ kind: 'pencilTexture', id: 'pencil', grain: 2 }] }))
    // the feColorMatrix alpha row ends with the clamped grain (1), never "2".
    expect(svg).toContain('0 0 0 1 0"')
    expect(svg).not.toContain('0 0 0 2 0"')
  })

  it('round-trips through MoonXML and validates', () => {
    const doc = rectDoc({ fill: '#888888', filter: ['pencil'], defs: [{ kind: 'pencilTexture', id: 'pencil', roughnessPx: 2, edgePx: 30, grain: 0.2, grainPx: 3, stroke: 0.3, strokePx: 4, blotch: 0.18, blotchPx: 20, seed: 9 }] })
    const back = xmlToDocument(documentToXml(doc))
    expect(() => validateDocument(back)).not.toThrow()
    const def = back.defs!.find((d) => d.kind === 'pencilTexture') as Extract<Def, { kind: 'pencilTexture' }>
    expect(def).toMatchObject({ roughnessPx: 2, edgePx: 30, grain: 0.2, grainPx: 3, stroke: 0.3, strokePx: 4, blotch: 0.18, blotchPx: 20, seed: 9 })
  })
})
