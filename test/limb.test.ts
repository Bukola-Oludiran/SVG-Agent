import { describe, it, expect } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { limbRibbon } from '../src/geometry/limb'
import type { Document } from '../src/ir/types'

const doc = (xml: string) =>
  xmlToDocument(`<Document size="512"><Palette><Color name="ink" hex="#3D2E28"/></Palette><Root>${xml}</Root></Document>`)

describe('Limb', () => {
  it('round-trips through MoonXML', () => {
    const d = doc(
      '<Limb id="leg" joints="0 0.5, 0.1 0.2, 0 -0.1" widths="0.1, 0.08, 0.06" smooth="false" fill="ink"/>',
    )
    const limb = d.root.kind === 'group' ? d.root.children[0]! : d.root
    expect(limb).toMatchObject({ kind: 'limb', widths: [0.1, 0.08, 0.06], smooth: false })
    expect(xmlToDocument(documentToXml(d))).toEqual(d)
  })

  it('lowers to one filled path that keeps its joints for rigging', () => {
    const { svg, warnings } = compileToSvg(
      doc('<Limb id="leg" joints="0 0.5, 0.1 0.2, 0 -0.1" widths="0.1" fill="ink"/>'),
    )
    expect(warnings).toEqual([])
    expect(svg).toMatch(/<path id="leg"[^>]*data-joints="0 0\.5, 0\.1 0\.2, 0 -0\.1"/)
  })

  it('is as wide as asked, tapering between joints, with round caps', () => {
    const ring = limbRibbon([{ x: 0, y: 0 }, { x: 0, y: 1 }], [0.2, 0.1], { smooth: false })
    const xs = ring.map((p) => p[0]!),
      ys = ring.map((p) => p[1]!)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.2, 2) // widest at the first joint
    expect(Math.min(...ys)).toBeCloseTo(-0.1, 2) // cap radius = half width at each end
    expect(Math.max(...ys)).toBeCloseTo(1.05, 2)
  })

  it('stays clean at a sharp bend (the folded inner edge is unioned away)', () => {
    const { svg, warnings } = compileToSvg(
      doc('<Limb id="elbow" joints="-0.2 0.4, 0.1 0, -0.25 -0.05" widths="0.14" fill="ink"/>'),
    )
    expect(warnings).toEqual([])
    const d = /<path id="elbow" d="([^"]+)"/.exec(svg)![1]!
    expect(d.match(/M/g)).toHaveLength(1) // one outline, no stray fold loop
  })

  it('works as a boolean operand', () => {
    const { warnings } = compileToSvg(
      doc(
        '<Boolean op="union" fill="ink"><Limb joints="-0.5 0, 0 0" widths="0.1"/><Circle center="0 0" r="0.1"/></Boolean>',
      ),
    )
    expect(warnings).toEqual([])
  })

  it('rejects bad widths clearly', () => {
    expect(() => doc('<Limb joints="0 0, 0 1" widths="0.1, 0.1, 0.1"/>')).not.toThrow()
    const bad: Document = doc('<Limb id="bad" joints="0 0, 0 1" widths="0.1, 0.1, 0.1"/>')
    expect(compileToSvg(bad).warnings.join()).toMatch(/one width or one per joint/)
    expect(() => doc('<Limb joints="0 0, 0 1" widths="0"/>')).toThrow(/positive width/)
  })
})
