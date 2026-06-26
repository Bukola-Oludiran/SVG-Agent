// lighting Def — the relightable BUMP-MAP primitive: derive a height field from a shape's alpha, light
// it with a directional lamp, multiply the shading over the shape's own fill, clip back to the shape.
// Falsifiable on the REAL resvg raster: the rim toward the light is brighter than the rim away (and the
// asymmetry FLIPS when the light direction flips); a flat interior keeps its colour (the diffuse response
// is normalized so lighting models curvature, it doesn't globally dim); specular blows a real highlight;
// a tinted lamp tints the shading; the lit result is clipped to the shape. Plus the filter-graph shape
// and a MoonXML codec round-trip.

import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import type { Def, Document, Shape } from '../src/ir/types'

const W = 256

/** A filled circle (optionally relit) on white, lit from a given azimuth. */
function circleDoc(opts: { lighting?: Partial<Extract<Def, { kind: 'lighting' }>>; angleDeg?: number; r?: number; fill?: string }): Document {
  const lit = opts.lighting
  const circle: Shape = {
    kind: 'circle',
    center: { x: 0, y: 0 },
    r: opts.r ?? 0.7,
    paint: { fill: { kind: 'hex', value: opts.fill ?? '#3b82f6' }, stroke: { kind: 'none' }, ...(lit ? { filter: ['lit'] } : {}) },
  }
  return {
    size: W,
    background: { kind: 'hex', value: '#ffffff' },
    globalLight: { angleDeg: opts.angleDeg ?? 135, elevation: 45 },
    ...(lit ? { defs: [{ kind: 'lighting', id: 'lit', ...lit }] } : {}),
    root: { kind: 'group', children: [circle] },
  }
}

function raster(doc: Document): Uint8Array {
  const { svg, warnings } = compileToSvg(doc)
  expect(warnings).toHaveLength(0)
  expect(svg).not.toContain('NaN')
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().pixels
}

const luma = (px: Uint8Array, i: number) => 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!

/** Mean luma in a floored box centred at (cx,cy). */
function boxLuma(px: Uint8Array, cx: number, cy: number, r = 14): number {
  let s = 0
  let n = 0
  for (let y = Math.floor(cy - r); y < cy + r; y++)
    for (let x = Math.floor(cx - r); x < cx + r; x++) {
      s += luma(px, (y * W + x) * 4)
      n++
    }
  return s / n
}
/** Mean of one channel (0=R,1=G,2=B) in a box. */
function boxChannel(px: Uint8Array, ch: number, cx: number, cy: number, r = 14): number {
  let s = 0
  let n = 0
  for (let y = Math.floor(cy - r); y < cy + r; y++)
    for (let x = Math.floor(cx - r); x < cx + r; x++) {
      s += px[(y * W + x) * 4 + ch]!
      n++
    }
  return s / n
}
function maxInteriorLuma(px: Uint8Array): number {
  let m = 0
  for (let y = W * 0.3; y < W * 0.7; y++)
    for (let x = W * 0.3; x < W * 0.7; x++) m = Math.max(m, luma(px, (Math.floor(y) * W + Math.floor(x)) * 4))
  return m
}

// For a big disk (r=0.7 → ~90px radius) lit from the top-left, the 45° rim points: TL ≈ (70,70) lit,
// BR ≈ (186,186) shadowed.
const TLx = 70
const TLy = 70
const BRx = 186
const BRy = 186

describe('lighting Def — relightable bump-map primitive', () => {
  it('emits the diffuse-light → ambient-lift → multiply → clip graph (dome), sRGB', () => {
    const { svg } = compileToSvg(circleDoc({ lighting: { depth: 6 } }))
    expect(svg).toContain('color-interpolation-filters="sRGB"')
    expect(svg).toContain('feGaussianBlur') // dome relief = blurred SourceAlpha
    expect(svg).toContain('feDiffuseLighting')
    expect(svg).toContain('feDistantLight')
    expect(svg).toContain('feComponentTransfer') // ambient lift
    expect(svg).toContain('feFuncR')
    expect(svg).toContain('type="linear"')
    expect(svg).toContain('mode="multiply"') // shade × source colour
    expect(svg).toContain('operator="in"') // clip to the silhouette
    expect(svg).not.toContain('feSpecularLighting') // specular defaults off
  })

  it('relief source switches the height primitive (noise → turbulence, flat → neither)', () => {
    const noise = compileToSvg(circleDoc({ lighting: { relief: 'noise' } })).svg
    expect(noise).toContain('feTurbulence')
    expect(noise).toContain('numOctaves')
    const flat = compileToSvg(circleDoc({ lighting: { relief: 'flat' } })).svg
    expect(flat).not.toContain('feGaussianBlur')
    expect(flat).not.toContain('feTurbulence')
    expect(flat).toContain('feDiffuseLighting')
  })

  it('lights the rim toward the lamp brighter than the rim away (a flat control is symmetric)', () => {
    const flat = raster(circleDoc({}))
    expect(Math.abs(boxLuma(flat, TLx, TLy) - boxLuma(flat, BRx, BRy))).toBeLessThan(2)

    const lit = raster(circleDoc({ lighting: { depth: 10 }, angleDeg: 135 }))
    // Top-left lamp ⇒ TL rim catches the light, BR rim falls into shadow.
    expect(boxLuma(lit, TLx, TLy) - boxLuma(lit, BRx, BRy)).toBeGreaterThan(6)
  })

  it('the shading asymmetry FLIPS when the light direction flips (discriminator)', () => {
    const tl = raster(circleDoc({ lighting: { depth: 10 }, angleDeg: 135 })) // light from top-left
    const br = raster(circleDoc({ lighting: { depth: 10 }, angleDeg: -45 })) // light from bottom-right
    const tlDelta = boxLuma(tl, TLx, TLy) - boxLuma(tl, BRx, BRy)
    const brDelta = boxLuma(br, TLx, TLy) - boxLuma(br, BRx, BRy)
    expect(tlDelta).toBeGreaterThan(6) // TL lamp → TL brighter
    expect(brDelta).toBeLessThan(-6) // BR lamp → BR brighter (sign flipped)
  })

  it('keeps a flat region at its FULL colour (normalized: models curvature, not global dimming)', () => {
    const flat = raster(circleDoc({}))
    const lit = raster(circleDoc({ lighting: { depth: 4 } }))
    // The disk centre is flat (no curvature) → its luma must stay near the un-lit fill, not dim by the
    // elevation cosine (which would drop ~123 → ~100 without the normalization).
    expect(Math.abs(boxLuma(lit, W / 2, W / 2) - boxLuma(flat, W / 2, W / 2))).toBeLessThan(8)
  })

  it('depth 0 is a near no-op (no relief → no directional shading)', () => {
    const lit = raster(circleDoc({ lighting: { depth: 0 } }))
    expect(Math.abs(boxLuma(lit, TLx, TLy) - boxLuma(lit, BRx, BRy))).toBeLessThan(2)
  })

  it('specular adds a real highlight (interior luma blows toward white)', () => {
    const matte = raster(circleDoc({ lighting: { depth: 6 } }))
    const glossy = raster(circleDoc({ lighting: { depth: 6, specular: 1.4, shininess: 18 } }))
    expect(maxInteriorLuma(glossy)).toBeGreaterThan(maxInteriorLuma(matte) + 40)
    expect(maxInteriorLuma(glossy)).toBeGreaterThan(230)
  })

  it('a tinted lamp tints the shading (red lamp → lit rim skews red vs a white lamp)', () => {
    const white = raster(circleDoc({ lighting: { depth: 8 }, fill: '#bdbdbd' }))
    const red = raster(circleDoc({ lighting: { depth: 8, lightColor: { kind: 'hex', value: '#ff5050' } }, fill: '#bdbdbd' }))
    const whiteSkew = boxChannel(white, 0, TLx, TLy) - boxChannel(white, 2, TLx, TLy) // R − B
    const redSkew = boxChannel(red, 0, TLx, TLy) - boxChannel(red, 2, TLx, TLy)
    expect(redSkew).toBeGreaterThan(whiteSkew + 25) // the red lamp pushes R well above B
  })

  it('clips the lit result to the shape (no lighting bleed onto the background)', () => {
    const lit = raster(circleDoc({ lighting: { depth: 12 }, r: 0.4 }))
    // A corner well outside the r=0.4 disk must stay the white background.
    expect(boxLuma(lit, 18, 18, 10)).toBeGreaterThan(250)
  })

  it('scene globalLight.intensity scales the shading (coherent with bevel/specular)', () => {
    // Dimming the scene light must dim relit shading too — same convention as the material rows. A flat
    // face renders at intensity×(full colour), so a dim light visibly darkens the disc interior. Without
    // the intensity wiring the two renders would be byte-identical.
    const full = circleDoc({ lighting: { depth: 10 }, angleDeg: 135 })
    const dim = { ...full, globalLight: { angleDeg: 135, elevation: 45, intensity: 0.3 } }
    expect(boxLuma(raster(full), W / 2, W / 2)).toBeGreaterThan(boxLuma(raster(dim), W / 2, W / 2) + 15)
  })

  it('round-trips through MoonXML and validates', () => {
    const doc = circleDoc({
      lighting: { depth: 5, relief: 'noise', reliefPx: 18, lightDeg: 40, elevationDeg: 60, lightColor: { kind: 'hex', value: '#ffd9a0' }, diffuse: 0.8, specular: 0.6, shininess: 30, ambient: 0.25, seed: 7 },
    })
    const back = xmlToDocument(documentToXml(doc))
    expect(() => validateDocument(back)).not.toThrow()
    const def = back.defs!.find((d) => d.kind === 'lighting') as Extract<Def, { kind: 'lighting' }>
    expect(def).toMatchObject({ depth: 5, relief: 'noise', reliefPx: 18, lightDeg: 40, elevationDeg: 60, diffuse: 0.8, specular: 0.6, shininess: 30, ambient: 0.25, seed: 7 })
    expect(def.lightColor).toMatchObject({ kind: 'hex', value: '#ffd9a0' })
  })
})
