import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { drawHair, hair } from '../src/illustration/hair'

const settings = {
  type: 'HairLock',
  flow: [-0.3, 0.8, 0.5, 0.3, -0.3, -0.4, 0.2, -0.7],
  widths: [0.03, 0.35, 0.2, 0],
  scalp: 0.12,
  clumps: 3,
}
function frame(tick: number, wind = [9, 1]) {
  const result = drawHair('tail', hair.parse({ ...settings, wind, tick }))
  return result.controls as {
    roots: number[][]
    tips: number[][]
    maxLengthError: number
    maxPinDrift: number
  }
}
test('wind moves the tips, pins all roots and is independent of seek order', () => {
  const first = frame(0),
    gust = frame(60)
  expect(first.roots).toEqual(gust.roots)
  expect(first.tips).not.toEqual(gust.tips)
  expect(gust.maxPinDrift).toBe(0)
  expect(gust.maxLengthError).toBeLessThan(0.02)
  expect(frame(0)).toEqual(first)
  expect(frame(60)).toEqual(gust)
  expect(frame(60, [0, 0]).tips[1]![1]).toBeCloseTo(-0.7, 6)
})
test('nested lock artwork and gradients stay editable across ticks', () => {
  const xml = readFileSync('examples/illustration/hair.xml', 'utf8')
  const source = xmlToDocument(xml)
  const a = compileToSvg(source)
  expect(compileToSvg(xmlToDocument(documentToXml(source))).svg === a.svg).toBe(true)
  const b = compileToSvg(xmlToDocument(xml.replaceAll('tick="36"', 'tick="60"')))
  const before = inspectSvg(a.svg),
    after = inspectSvg(b.svg)
  expect([...before.byId.keys()]).toEqual([...after.byId.keys()])
  for (const name of ['base', 'shade', 'rim', 'strand-0', 'gloss-2']) {
    const key = 'cascade-lock-0-' + name
    expect(before.byId.get(key)?.getAttribute('d') === after.byId.get(key)?.getAttribute('d')).toBe(false)
  }
})
test('hair settings reject invalid geometry and resource counts', () => {
  expect(() => hair.parse({ ...settings, clumps: 200 })).toThrow()
  expect(() => drawHair('a', hair.parse({ ...settings, widths: [0, 0] }))).toThrow()
  expect(() => drawHair('a', hair.parse({ ...settings, flow: Array(8).fill(0) }))).toThrow()
})
