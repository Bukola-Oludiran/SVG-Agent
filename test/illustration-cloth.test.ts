import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { buildDesign } from '../src/illustration/design'
import { prepareIllustration } from '../src/illustration/timeline'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { simulateCloth } from '../src/illustration/cloth'
import { garment } from '../src/illustration/garment'
import { surfaceMap, surface, frame } from '../src/illustration/surface'
const source = xmlToDocument(readFileSync('examples/illustration/breeze.xml', 'utf8'))
const { seek } = prepareIllustration(
  source,
  JSON.parse(readFileSync('examples/illustration/breeze.json', 'utf8')),
)
type Evidence = ReturnType<typeof simulateCloth>['controls']
const sample = (time: number) => {
  const { controls } = buildDesign(seek(time))
  const read = (name: string) => (controls[name] as { cloth: Evidence }).cloth
  return { tail: read('ribbon'), sleeve: read('west') }
}
test('the hem moves, attachment rows stay pinned and the cloth settles after the gust', () => {
  const rest = sample(0),
    peak = sample(1.5),
    settled = sample(4)
  expect(peak.tail.pins).toHaveLength(5)
  expect(peak.sleeve.pins).toHaveLength(10)
  for (const id of ['tail', 'sleeve'] as const) {
    expect(peak[id].maxPinDrift).toBe(0)
    for (const index of peak[id].pins) expect(peak[id].positions[index]).toEqual(rest[id].positions[index])
    expect(peak[id].maxStrain).toBeLessThan(0.1)
  }
  const delta = (v: Evidence) => Math.abs(v.positions[62]![1] - rest.tail.positions[62]![1])
  expect(delta(peak.tail)).toBeGreaterThan(0.22)
  expect(delta(settled.tail)).toBeLessThan(0.012)
  expect(sample(1.5)).toEqual(peak)
})
test('piping, hem, outline, cast shadow and surface clip follow the same moving mesh', () => {
  const svg = (time: number) => inspectSvg(compileToSvg(seek(time)).svg).byId
  const a = svg(0),
    b = svg(1.4)
  for (const id of [
    'ribbon-base',
    'ribbon-fold-1',
    'ribbon-hem',
    'ribbon-piping-0',
    'ribbon-outline',
    'shadow-silk-0',
  ]) {
    const p = a.get(id)!.getAttribute('d')
    expect(p).not.toBe(b.get(id)!.getAttribute('d'))
  }
  expect(b.get('ribbon-boundary-edge')!.getAttribute('d')).toBe(b.get('ribbon-base')!.getAttribute('d'))
  expect(compileToSvg(source).svg === compileToSvg(xmlToDocument(documentToXml(source))).svg).toBe(true)
})
test('cloth nodes respect a circular obstacle and impossible pinned contacts fail', () => {
  const s = surface.parse({ type: 'Surface', radii: [0.22, 0.22] }),
    base = surfaceMap(s, frame(s))
  const sim = (obstacle: number[]) =>
    simulateCloth(
      base,
      garment.parse({ type: 'Garment', radii: s.radii, cloth: 'drape', wind: [2, 0], tick: 70, obstacle }),
    )
  for (const [x, y] of sim([0.25, 0, 0.125]).controls.positions)
    expect(Math.hypot(x - 0.25, y)).toBeGreaterThanOrEqual(0.125 - 1e-8)
  expect(() => sim([0, 0.75, 0.1])).toThrow(/pinned/)
})
test('tick zero matches an unmodified panel', () => {
  const build = (mode: string) =>
    compileToSvg(
      xmlToDocument(
        '<Document size="512"><Root><Garment id="g" radii=".12 .38 .22" cloth="' +
          mode +
          '"/></Root></Document>',
      ),
    ).svg
  expect(build('drape') === build('off')).toBe(true)
})
