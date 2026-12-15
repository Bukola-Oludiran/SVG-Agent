import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { drawAccessory, accessory } from '../src/illustration/accessory'
import { apply, compose, rotate, scale, translate } from '../src/coords/mat'
import type { Point } from '../src/illustration/art'
const recipe = (o: object) => accessory.parse({ type: 'Accessory', ...o })
test('both hand pads stay on a headset button at different angles and scales', () => {
  for (const touch of ['left', 'right'])
    for (const size of [0.62, 1.6])
      for (const angle of [0, 42, -17]) {
        const d = drawAccessory(
          'cup',
          recipe({ preset: 'headset', touch, handAngle: angle, handScale: size }),
        )
        const c = (d.controls as { contact: { target: Point; pad: Point } }).contact
        const t = d.parts.at(-1)!.transform!
        const p = apply(
          compose(translate(t.translate!.x, t.translate!.y), rotate(t.rotate!), scale(t.scale as number)),
          { x: c.pad[0], y: c.pad[1] },
        )
        expect(p.x).toBeCloseTo(c.target[0], 9)
        expect(p.y).toBeCloseTo(c.target[1], 9)
        expect(Math.sign(p.x)).toBe(touch === 'right' ? 1 : -1)
      }
})
test('the headset and pin export independent editable pieces', () => {
  const xml = readFileSync('examples/illustration/accessory.xml', 'utf8')
  const doc = xmlToDocument(xml),
    out = compileToSvg(doc)
  expect(compileToSvg(xmlToDocument(documentToXml(doc)))).toEqual(out)
  const ids = inspectSvg(out.svg).byId
  for (const name of [
    'cans-left-tick-0',
    'cans-right-emblem',
    'cans-boom',
    'cans-hand',
    'planet-center-moon',
    'wing-center-bolt',
  ])
    expect(ids.has(name)).toBe(true)
  expect(ids.has('planet-center-tick-12')).toBe(false)
})
test('rejects impossible accessory combinations', () => {
  expect(() => drawAccessory('pin', recipe({ preset: 'pin', touch: 'right' }))).toThrow(/earcup/)
  expect(() => recipe({ ticks: 128 })).toThrow()
})
