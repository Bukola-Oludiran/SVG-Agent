import { test, expect } from 'vitest'
import { inkOutline } from '../src/illustration/brush'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import type { PathCmd } from '../src/ir/types'
const line: PathCmd[] = [
  { op: 'M', to: { x: 0, y: 0 } },
  { op: 'L', to: { x: 1, y: 0 } },
]
const ink = { type: 'ink', brush: 'anime-ink', width: 0.2 } as const
const points = (path: PathCmd[]) => path.flatMap((c) => (c.op === 'Z' ? [] : [c.to]))
const doc = (attrs = '', path = '<M to="0 0"/><Q c="-.3 .6" to=".6 .4"/>') =>
  xmlToDocument(
    '<Document size="800"><Root><InkStroke id="lid" width=".04" color="#242348" ' +
      attrs +
      '>' +
      path +
      '</InkStroke></Root></Document>',
  )
test('centerline and pressure survive round trip and compile into one editable filled outline', () => {
  const input = doc('pressure="0 .9 .3 0" smoothing=".5" seed="23"')
  const copy = structuredClone(input)
  const xml = documentToXml(input)
  expect(xml).toContain('<InkStroke')
  const out = compileToSvg(input)
  expect(out.warnings).toEqual([])
  expect(out.svg).toContain('id="lid"')
  expect(out.svg).toContain('fill="#242348"')
  expect(out.svg.match(/<path/g)).toHaveLength(1)
  expect(compileToSvg(xmlToDocument(xml))).toEqual(out)
  expect(input).toEqual(copy)
})
test('pressure interpolates by distance with exact zero tips', () => {
  const ps = points(inkOutline(line, { ...ink, pressure: [0, 1, 0] }))
  expect(Math.max(...ps.map((p) => p.y))).toBeCloseTo(0.1)
  expect(ps.filter((p) => p.x === 0 || p.x === 1).every((p) => p.y === 0)).toBe(true)
  expect(ps.some((p) => p.x === 0.5 && Math.abs(p.y) === 0.1)).toBe(true)
})
test('nib angle, grain and smoothing affect the result deterministically', () => {
  const width = (angle: number) =>
    Math.max(...points(inkOutline(line, { ...ink, brush: 'liner', aspect: 0.2, angle })).map((p) => p.y))
  expect(width(90) / width(0)).toBeCloseTo(5)
  const dry = (seed: number) => inkOutline(line, { ...ink, brush: 'dry-ink', seed })
  expect(dry(1)).toEqual(dry(1))
  expect(dry(2)).not.toEqual(dry(1))
  expect(inkOutline(line, { ...ink, smoothing: 0 })).not.toEqual(inkOutline(line, { ...ink, smoothing: 1 }))
})
test('rejects invalid settings and ambiguous spines', () => {
  for (const attr of ['pressure="0 2"', 'angle="NaN"', 'aspect="0"', 'brush="unknown"'])
    expect(() => doc(attr)).toThrow()
  expect(() => doc('', '<M to="0 1"/><Q to="1 1"/>')).toThrow()
  expect(() => inkOutline(line, { ...ink, pressure: [0, 0] })).toThrow()
  expect(() => inkOutline([...line, ...line], ink)).toThrow()
  expect(() => inkOutline([line[0]!, { op: 'L', to: { x: 0, y: 0 } }], ink)).toThrow()
})
test('self-crossing cubic ink stays finite and keeps the original recipe', () => {
  const out = compileToSvg(doc('brush="liner"', '<M to="-.5 0"/><C c1=".8 .8" c2="-.8 .8" to=".5 0"/>'))
  expect(out.svg).not.toMatch(/NaN|Infinity/)
  expect(out.svg).toContain('evenodd')
})
