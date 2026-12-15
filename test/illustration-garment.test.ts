import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { buildDesign } from '../src/illustration/design'
const xml = readFileSync('examples/illustration/garment.xml', 'utf8')
const controls = (source: string) =>
  buildDesign(xmlToDocument(source)).controls as Record<
    string,
    { start: number[]; end: number[]; stress: number; bendDegrees: number; folds: number[][][] }
  >
test('folds gather at the shared hinge and keep their stress when the camera turns', () => {
  const a = controls(xml),
    b = controls(xml.replace('104', '14')),
    c = controls(xml.replace('height=', 'yaw="50" height='))
  expect(a.sleeve!.bendDegrees).toBeCloseTo(104)
  expect(a['left-sleeve']!.end).toEqual(a.sleeve!.start)
  expect(a.sleeve!.stress).toBeGreaterThan(b.sleeve!.stress)
  expect(a.sleeve!.stress).toBeCloseTo(c.sleeve!.stress)
  expect(a.sleeve!.folds).not.toEqual(c.sleeve!.folds)
  expect(a.sleeve!.folds).toEqual(controls(xml).sleeve!.folds)
})
test('seams, folds, trim and stitches stay in the panel clip', () => {
  const doc = xmlToDocument(xml),
    out = compileToSvg(doc)
  expect(compileToSvg(xmlToDocument(documentToXml(doc)))).toEqual(out)
  const ids = inspectSvg(out.svg).byId
  for (const name of ['hem', 'seam-0', 'fold-0', 'ridge-0', 'edge']) {
    const p = ids.get('coat-' + name)
    expect(p?.parentNode).toBe(ids.get('coat-paint'))
  }
  expect(ids.get('coat-paint')?.getAttribute('clip-path')).toBe('url(#coat-boundary)')
  expect(ids.has('sleeve-gusset')).toBe(true)
})
test('garments reject invalid hinges and excessive detail', () => {
  for (const bad of [
    xml.replace('bendJoint="rightWrist"', 'bendJoint="rightShoulder"'),
    xml.replace('folds="4"', 'folds="99"'),
  ])
    expect(() => controls(bad)).toThrow()
})
