import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { hand, drawHand } from '../src/illustration/hand'
import type { Landmark } from '../src/illustration/mannequin'
import { buildDesign } from '../src/illustration/design'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { apply, compose, rotate, scale, translate } from '../src/coords/mat'

const study = (name: string) => xmlToDocument(readFileSync('examples/illustration/' + name + '.xml', 'utf8'))
type Controls = {
  wrist: Landmark
  digits: Record<string, { nodes: Landmark[]; angle: number[] }>
  order: string[]
  error: number
  binding: { translate: { x: number; y: number }; scale: number; rotate: number }
}
const pose = (input: object) => drawHand('p', hand.parse({ type: 'Hand', ...input })).controls as Controls

test('the same extended hand mirrors with unchanged lengths', () => {
  const left = pose({ side: 'left', pose: 'open' }),
    right = pose({ side: 'right', pose: 'open' })
  expect(Object.keys(left.digits)).toHaveLength(5)
  for (const [key, digit] of Object.entries(left.digits)) {
    expect(digit.nodes.length).toBe(4)
    for (const [i, j] of digit.nodes.entries()) {
      const other = right.digits[key]!.nodes[i]!
      expect(j.point[0]).toBeCloseTo(-other.point[0])
      expect(j.point[1]).toBeCloseTo(other.point[1])
    }
  }
})
test('a bounded finger solve meets a pad target or reports it unreachable', () => {
  const contact = pose({ pose: 'touch-headphone', target: [0.34, 0.72], prop: 'headphone' })
  expect(contact.error).toBeLessThan(0.004)
  expect(contact.digits.index!.angle[1]).toBeGreaterThan(0)
  expect(() => pose({ target: [5, 7] })).toThrow('Unreachable')
  expect(() => pose({ middle: [15, 154, 21] })).toThrow()
})
test('grip contacts the padded handle at the first segment and reverses visible overlap', () => {
  const palm = pose({ pose: 'grip', prop: 'rail' }),
    back = pose({ pose: 'grip', prop: 'rail', palmRotation: 180 })
  for (const [index, name] of ['index', 'middle', 'ring', 'little'].entries()) {
    const [root, knuckle] = palm.digits[name]!.nodes
    const [, y, z] = root!.world
    const dy = knuckle!.world[1] - y,
      dz = knuckle!.world[2] - z
    const distance = Math.abs(dy * (-0.285 - z) - dz * (-0.088 - y)) / Math.hypot(dy, dz)
    expect(distance).toBeCloseTo(0.138 + [0.091, 0.097, 0.092, 0.078][index]!, 6)
    expect(palm.order.indexOf('p-' + name)).toBeGreaterThan(palm.order.indexOf('p-rail'))
    expect(back.order.indexOf('p-' + name)).toBeLessThan(back.order.indexOf('p-rail'))
  }
  expect(back.order.indexOf('p-palm')).toBeGreaterThan(back.order.indexOf('p-rail'))
})
test('anatomical wrist sockets coincide after scaling and rotation', () => {
  const art = study('attached')
  const { controls } = buildDesign(art)
  for (const [key, side] of [
    ['open', 'right'],
    ['grip', 'left'],
  ] as const) {
    const { binding: b, wrist } = controls[key] as Controls
    const point = apply(compose(translate(b.translate.x, b.translate.y), rotate(b.rotate), scale(b.scale)), {
      x: wrist.point[0],
      y: wrist.point[1],
    })
    const target = (controls.mira as { joints: Record<string, Landmark> }).joints[side + 'Wrist']!
    expect(point.x).toBeCloseTo(target.point[0], 9)
    expect(point.y).toBeCloseTo(target.point[1], 9)
    expect(b.scale / target.scale).toBeCloseTo(0.47)
  }
  expect(() =>
    compileToSvg(
      xmlToDocument('<Document size="512"><Root><Hand id="p" anchor="missing"/></Root></Document>'),
    ),
  ).toThrow('anchored')
})
test('contact art and back-facing nails round trip as uniquely named editable paths', () => {
  const doc = study('hands'),
    result = compileToSvg(doc)
  expect(result.svg === compileToSvg(xmlToDocument(documentToXml(doc))).svg).toBe(true)
  const { byId } = inspectSvg(result.svg)
  expect(byId.has('back-index-nail')).toBe(true)
  expect(byId.has('wave-index-nail')).toBe(false)
  expect(byId.has('hold-handle')).toBe(true)
})
