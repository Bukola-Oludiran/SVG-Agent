import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { buildDesign } from '../src/illustration/design'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { prepareIllustration } from '../src/illustration/timeline'
const xml = `<Document size="400" background="#ffffff"><Root>
<Surface id="panel" axis="0 .6 0 -.6" radii=".48 .48" key="-1 0 1" base="#ffffff" cutoff="-1" sheen="0" lineWidth="0"/>
<Group translate="-.15 0" rotate="90"><Circle id="button" center="0 0" r=".12" fill="#00aabb"/></Group>
<CastShadow id="mark" caster="button" receiver="panel" separation=".36" tint="#000000" strength="1"/>
</Root></Document>`
test('shadow pixels follow nested transforms, light direction and receiver clip', () => {
  const read = (src: string, x: number) => {
    const doc = xmlToDocument(src)
    const svg = compileToSvg(doc).svg
    const pixels = new Resvg(svg).render().pixels
    const at = 4 * (400 * 200 + Math.round(200 + x * 200))
    return [...pixels.slice(at, at + 3)]
  }
  expect(read(xml, 0.21)).toEqual([0, 0, 0])
  const reversed = xml.replace('key="-1', 'key="1')
  expect(read(reversed, 0.21)).toEqual([255, 255, 255])
  expect(read(reversed, -0.44)).toEqual([0, 0, 0])
  expect(read(reversed, -0.52)).toEqual([255, 255, 255])
})
test('the live fringe casts a new silhouette on a fractional seek', () => {
  const doc = xmlToDocument(readFileSync('examples/illustration/breeze.xml', 'utf8'))
  const { seek } = prepareIllustration(
    doc,
    JSON.parse(readFileSync('examples/illustration/turn.json', 'utf8')),
  )
  const sample = (t: number) => {
    const out = compileToSvg(seek(t))
    const ids = inspectSvg(out.svg).byId
    expect(ids.get('shadow-nova-cast')?.parentNode).toBe(ids.get('nova-face-paint'))
    expect(ids.get('shadow-chin')?.parentNode).toBe(ids.get('collar-paint'))
    return ids.get('shadow-nova-cast-0')!.getAttribute('d')
  }
  expect(sample(0.24)).not.toBe(sample(1.475))
  expect(compileToSvg(xmlToDocument(documentToXml(doc))).svg === compileToSvg(doc).svg).toBe(true)
})
test('shadow references, light depth and emitted IDs are checked', () => {
  for (const src of [
    xml.replace('caster="button"', 'caster="bad"'),
    xml.replace('receiver="panel"', 'receiver="button"'),
    xml.replace('-1 0 1', '-1 0 0'),
    xml.replace('</Root>', '<Circle id="shadow-mark" center="0 0" r=".1"/></Root>'),
  ])
    expect(() => buildDesign(xmlToDocument(src))).toThrow()
})
