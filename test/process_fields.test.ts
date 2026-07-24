import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { halftoneField, pixelGrid, stippleField } from '../src/components'
import { xmlToDocument } from '../src/ir/xml'
import { rasterize } from '../src/raster/rasterize'

const ink = { fill: { kind: 'hex' as const, value: '#111111' } }

describe('governed print and pixel process fields', () => {
  it('maps linear tone to bounded halftone dot area', () => {
    const field = halftoneField({ width: 1.6, height: 1, columns: 8, rows: 4, tone: 'linear', minTone: 0.05, maxTone: 0.95, paint: ink })
    expect(field.children).toHaveLength(32)
    expect(field.children.every((child) => child.kind === 'circle')).toBe(true)
    const radii = field.children.map((child) => child.kind === 'circle' ? child.r : 0)
    expect(Math.max(...radii)).toBeGreaterThan(Math.min(...radii) * 2)
    expect(Math.max(...radii)).toBeLessThanOrEqual(0.1)
  })

  it('produces byte-stable density stipple for a fixed seed and id', () => {
    const opts = { id: 'shade', width: 1.4, height: 1.2, columns: 12, rows: 10, tone: 'radial' as const, seed: 42, maxDotsPerCell: 4, paint: ink }
    const first = stippleField(opts)
    const second = stippleField(opts)
    expect(first).toEqual(second)
    expect(first.children.length).toBeGreaterThan(20)
    expect(first.children.length).toBeLessThanOrEqual(480)
    expect(new Set(first.children.map((child) => child.id)).size).toBe(first.children.length)
  })

  it('turns an explicit row-major value map into aligned binary vector cells', () => {
    const field = pixelGrid({
      id: 'sprite', width: 0.8, height: 0.8, columns: 4, rows: 4,
      values: [0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0], paint: ink,
    })
    expect(field.children).toHaveLength(8)
    expect(field.children.every((child) => child.kind === 'rect' && child.width === 0.2 && child.height === 0.2)).toBe(true)
  })

  it('accepts all three bounded MoonXML authoring tags and compiles ordinary SVG primitives', () => {
    const doc = xmlToDocument(`
      <Document size="256" background="#ffffff">
        <Root>
          <HalftoneField id="half" center="-0.5 0" width="0.7" height="1.2" columns="6" rows="8" tone="linear" angleDeg="90" minTone="0.1" maxTone="0.9" fill="#ef3340" />
          <StippleField id="dots" center="0.5 0.4" width="0.7" height="0.4" columns="8" rows="4" tone="radial" seed="8" maxDotsPerCell="3" fill="#111111" />
          <PixelGrid id="pixels" center="0.5 -0.4" width="0.6" height="0.6" columns="3" rows="3" values="0 1 0, 1 1 1, 0 1 0" fill="#2457ff" />
        </Root>
      </Document>
    `)
    expect(doc.root.children.map((child) => child.kind)).toEqual(['group', 'group', 'group'])
    expect(doc.root.children.map((child) => child.id)).toEqual(['half', 'dots', 'pixels'])
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    expect(svg).toContain('<circle')
    expect(svg).toContain('<rect')
    expect(rasterize(svg, { width: 128 }).byteLength).toBeGreaterThan(1_000)
  })

  it('fails closed on unbounded fields and malformed value maps', () => {
    expect(() => halftoneField({ width: 1, height: 1, columns: 65, rows: 1 })).toThrow(/columns/)
    expect(() => pixelGrid({ width: 1, height: 1, columns: 2, rows: 2, values: [1, 0] })).toThrow(/exactly 4/)
    expect(() => xmlToDocument('<Document size="64"><Root><StippleField width="1" height="1" columns="2" rows="2" tone="noise" /></Root></Document>')).toThrow(/tone must be/)
  })
})
