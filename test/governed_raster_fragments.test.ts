import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'
import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { tornPaper } from '../src/components'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import type { Document, GovernedRasterAsset } from '../src/ir/types'
import {
  createGovernedRasterAsset,
  validateGovernedRasterAsset,
} from '../src/raster/governed-fragment'

function sourceAsset(): GovernedRasterAsset {
  const png = new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="10" height="10" fill="#ff0000"/><rect x="10" width="10" height="10" fill="#00ff00"/><rect y="10" width="10" height="10" fill="#0000ff"/><rect x="10" y="10" width="10" height="10" fill="#ffff00"/></svg>',
  ).render().asPng()
  return createGovernedRasterAsset({
    id: 'owned-quadrants',
    dataBase64: Buffer.from(png).toString('base64'),
    description: 'Owned four-colour crop calibration image',
    provenance: { license: 'owned', sourceRef: 'test-fixture:quadrants', attestedBy: 'test-suite' },
  })
}

function fragmentDoc(asset: GovernedRasterAsset, crop: { x: number; y: number; width: number; height: number }): Document {
  return {
    size: 128,
    background: { kind: 'hex', value: '#ffffff' },
    rasterAssets: [asset],
    root: {
      kind: 'group',
      children: [{
        kind: 'rasterFragment', id: 'fragment', assetId: asset.id, center: { x: 0, y: 0 },
        width: 1.5, height: 1.5, crop, alt: 'Crop calibration fragment',
      }],
    },
  }
}

function centerRgb(svg: string): [number, number, number] {
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: 128 } }).render()
  const x = Math.floor(image.width / 2)
  const y = Math.floor(image.height / 2)
  const index = (y * image.width + x) * 4
  return [image.pixels[index]!, image.pixels[index + 1]!, image.pixels[index + 2]!]
}

describe('governed raster fragments', () => {
  it('derives immutable PNG dimensions and digest from owned bytes', () => {
    const asset = sourceAsset()
    expect(asset).toMatchObject({ mediaType: 'image/png', width: 20, height: 20 })
    expect(asset.sha256).toBe(createHash('sha256').update(Buffer.from(asset.dataBase64, 'base64')).digest('hex'))
    expect(validateGovernedRasterAsset(asset)).toEqual(asset)
  })

  it('embeds no external URL and crops source coordinates deterministically without vertical inversion', () => {
    const asset = sourceAsset()
    const topLeft = compileToSvg(fragmentDoc(asset, { x: 0, y: 0, width: 0.5, height: 0.5 }))
    const bottomRight = compileToSvg(fragmentDoc(asset, { x: 0.5, y: 0.5, width: 0.5, height: 0.5 }))
    expect(topLeft.warnings).toEqual([])
    expect(topLeft.svg).toContain('href="data:image/png;base64,')
    expect(topLeft.svg).not.toMatch(/href="https?:\/\//)
    expect(topLeft.svg).toContain('viewBox="0 0 10 10"')
    expect(compileToSvg(fragmentDoc(asset, { x: 0, y: 0, width: 0.5, height: 0.5 })).svg).toBe(topLeft.svg)
    expect(centerRgb(topLeft.svg)[0]).toBeGreaterThan(240)
    const [r, g, b] = centerRgb(bottomRight.svg)
    expect(r).toBeGreaterThan(240)
    expect(g).toBeGreaterThan(240)
    expect(b).toBeLessThan(20)
  })

  it('rejects digest drift, license omissions, unknown slots, and out-of-bounds crops', () => {
    const asset = sourceAsset()
    expect(() => validateGovernedRasterAsset({ ...asset, sha256: '0'.repeat(64) })).toThrow(/sha256/)
    expect(() => validateGovernedRasterAsset({ ...asset, provenance: { license: 'licensed', sourceRef: 'vendor:1', attestedBy: 'owner' } })).toThrow(/licenseId/)
    expect(() => createGovernedRasterAsset({
      id: 'truncated',
      dataBase64: Buffer.from(Buffer.from(asset.dataBase64, 'base64').subarray(0, -5)).toString('base64'),
      description: 'Truncated fixture',
      provenance: { license: 'owned', sourceRef: 'test:truncated', attestedBy: 'test-suite' },
    })).toThrow(/truncated|IEND/)
    expect(() => compileToSvg({ size: 64, root: { kind: 'group', children: [{ kind: 'rasterFragment', assetId: 'missing', center: { x: 0, y: 0 }, width: 1, height: 1, alt: 'Missing' }] } })).toThrow(/unknown governed asset/)
    expect(() => xmlToDocument('<Document size="64"><Root><RasterFragment assetId="x" center="0 0" width="1" height="1" crop="0.8 0 0.4 1" alt="Bad crop"/></Root></Document>', { rasterAssets: [asset] })).toThrow(/crop must remain/)
  })

  it('injects approved slots out-of-band and forbids model-authored payloads on the agent surface', () => {
    const asset = sourceAsset()
    const xml = '<Document size="128"><Root><RasterFragment id="photo" assetId="owned-quadrants" center="0 0" width="1" height="1" crop="0 0 0.5 0.5" alt="Owned calibration crop"/></Root></Document>'
    const doc = xmlToDocument(xml, { rasterAssets: [asset], allowEmbeddedRasterAssets: false })
    expect(doc.rasterAssets?.[0]?.sha256).toBe(asset.sha256)
    expect(compileToSvg(doc).warnings).toEqual([])

    const embedded = documentToXml(doc)
    expect(embedded).toContain('<RasterAssets>')
    expect(() => xmlToDocument(embedded, { rasterAssets: [asset], allowEmbeddedRasterAssets: false })).toThrow(/embedded <RasterAssets> are not allowed/)
    expect(xmlToDocument(embedded)).toEqual(doc)
  })

  it('builds stable bounded torn-paper silhouettes that work as raster masks', () => {
    const first = tornPaper({ id: 'tear', width: 1.5, height: 1.2, teethPerEdge: 12, roughness: 0.025, seed: 7 })
    const second = tornPaper({ id: 'tear', width: 1.5, height: 1.2, teethPerEdge: 12, roughness: 0.025, seed: 7 })
    expect(first).toEqual(second)
    expect(first.points).toHaveLength(48)

    const asset = sourceAsset()
    const doc: Document = {
      ...fragmentDoc(asset, { x: 0, y: 0, width: 1, height: 1 }),
      defs: [{ kind: 'mask', id: 'paper-edge', shape: { ...first, paint: { fill: { kind: 'hex', value: '#ffffff' } } } }],
    }
    doc.root.children[0]!.mask = 'paper-edge'
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    expect(svg).toContain('mask="url(#paper-edge)"')
    expect(svg).toContain('<polygon')
    expect(new Resvg(svg).render().pixels.some((value) => value !== 0)).toBe(true)

    const authored = xmlToDocument('<Document size="64"><Defs><Mask id="tear-mask"><TornPaper id="tear" center="0 0" width="1" height="1" teethPerEdge="8" roughness="0.02" seed="3" fill="#ffffff"/></Mask></Defs><Root><Rect center="0 0" width="1" height="1" fill="#222222" mask="tear-mask"/></Root></Document>')
    const mask = authored.defs?.find((item) => item.kind === 'mask')
    expect(mask?.kind === 'mask' ? mask.shape.kind : undefined).toBe('polygon')
    expect(compileToSvg(authored).warnings).toEqual([])
  })
})
