// Static stroke styling on Paint (Track A #1+#4): strokeDasharray / strokeLinecap / strokeLinejoin /
// vectorEffect. Proves the four coordinated touch-points round-trip: zod validation, SVG emission
// (kebab-case, dash in the SAME normalized scale as strokeWidth), .pml serialize/parse, and the
// drawOn-override guard.

import { describe, it, expect } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { validateDocument } from '../src/ir/schema'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import type { Document, Paint, Shape } from '../src/ir/types'

const ink: Paint['stroke'] = { kind: 'hex', value: '#16140f' }

function doc(shapes: Shape[]): Document {
  return { size: 512, root: { kind: 'group', children: shapes } }
}

function dashedCircle(paint: Paint): Document {
  return doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.5, paint }])
}

describe('paint stroke styling — SVG emission', () => {
  it('emits stroke-dasharray (kebab-case) with values at the same 4dp scale as stroke-width', () => {
    const { svg } = compileToSvg(dashedCircle({ stroke: ink, strokeWidth: 0.01, strokeDasharray: [0.02, 0.04] }))
    expect(svg).toContain('stroke-dasharray="0.02 0.04"')
    expect(svg).toContain('stroke-width="0.01"')
  })

  it('a single-value dash + round cap is the dotted-line idiom', () => {
    const { svg } = compileToSvg(dashedCircle({ stroke: ink, strokeWidth: 0.008, strokeDasharray: [0.001], strokeLinecap: 'round' }))
    expect(svg).toContain('stroke-dasharray="0.001"')
    expect(svg).toContain('stroke-linecap="round"')
  })

  it('emits stroke-linejoin and vector-effect verbatim (kebab-case)', () => {
    const { svg } = compileToSvg(
      doc([{ kind: 'path', commands: [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } }], paint: { stroke: ink, strokeWidth: 0.01, strokeLinejoin: 'bevel', vectorEffect: 'non-scaling-stroke' } }]),
    )
    expect(svg).toContain('stroke-linejoin="bevel"')
    expect(svg).toContain('vector-effect="non-scaling-stroke"')
  })

  it('rounds dash lengths to 4dp (no precision drift vs geometry)', () => {
    const { svg } = compileToSvg(dashedCircle({ stroke: ink, strokeWidth: 0.01, strokeDasharray: [0.123456, 0.05] }))
    expect(svg).toContain('stroke-dasharray="0.1235 0.05"')
  })

  it('omits the attrs entirely when not set (solid stroke unchanged, byte-stable)', () => {
    const { svg } = compileToSvg(dashedCircle({ stroke: ink, strokeWidth: 0.01 }))
    expect(svg).not.toContain('stroke-dasharray')
    expect(svg).not.toContain('stroke-linecap')
    expect(svg).not.toContain('vector-effect')
  })
})

describe('paint stroke styling — validation', () => {
  it('validateDocument accepts the new optional Paint fields', () => {
    const res = validateDocument(dashedCircle({ stroke: ink, strokeWidth: 0.01, strokeDasharray: [0.02, 0.02], strokeLinecap: 'round', strokeLinejoin: 'round', vectorEffect: 'non-scaling-stroke' }))
    expect(res.ok).toBe(true)
  })

  it('rejects a bad linecap enum', () => {
    const bad = dashedCircle({ stroke: ink, strokeLinecap: 'pointy' as unknown as 'round' })
    expect(validateDocument(bad).ok).toBe(false)
  })
})

describe('paint stroke styling — .pml round-trip', () => {
  it('serialize → parse preserves dash, caps, join, vector-effect', () => {
    const p: Paint = { stroke: ink, strokeWidth: 0.01, strokeDasharray: [0.02, 0.04], strokeLinecap: 'round', strokeLinejoin: 'bevel', vectorEffect: 'non-scaling-stroke' }
    const back = xmlToDocument(documentToXml(dashedCircle(p)))
    const circle = back.root.children[0]!
    expect(circle.paint?.strokeDasharray).toEqual([0.02, 0.04])
    expect(circle.paint?.strokeLinecap).toBe('round')
    expect(circle.paint?.strokeLinejoin).toBe('bevel')
    expect(circle.paint?.vectorEffect).toBe('non-scaling-stroke')
  })
})

describe('paint stroke styling — vector-effect under scaling', () => {
  it('non-scaling-stroke lands on the SHAPE and survives a heavy fit scale (its whole purpose)', () => {
    const c: Document = {
      size: 512,
      root: { kind: 'group', children: [{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.25, paint: { stroke: ink, strokeWidth: 0.01, vectorEffect: 'non-scaling-stroke' } }] },
      fit: { margin: 0 },
    }
    const { svg } = compileToSvg(c)
    expect(svg).toContain('matrix(1024 0 0 -1024 256 256)') // fit scaled ×4
    // the attribute is on the circle element, not the outer group
    expect(/<circle[^>]*vector-effect="non-scaling-stroke"/.test(svg)).toBe(true)
  })
})

describe('paint stroke styling — drawOn collision', () => {
  it('drawOn overrides a static dash and warns (different unit systems)', () => {
    const { svg, warnings } = compileToSvg(
      doc([{ kind: 'path', commands: [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } }], paint: { stroke: ink, strokeWidth: 0.01, strokeDasharray: [0.02, 0.04] }, animate: [{ kind: 'drawOn', dur: 1 }] }]),
    )
    // drawOn wins: the pathLength-normalized dasharray of 1, not the authored 0.02 0.04.
    expect(svg).toContain('stroke-dasharray="1"')
    expect(svg).not.toContain('stroke-dasharray="0.02 0.04"')
    expect(warnings.some((w) => w.includes('overrides its strokeDasharray'))).toBe(true)
  })
})
