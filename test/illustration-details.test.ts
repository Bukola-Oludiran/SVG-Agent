import { reviewSvg } from '../src/illustration/review'
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { compileToSvg } from '../src/compile/resolve'
import { expandBrushes } from '../src/illustration/brush'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { inspectSvg } from '../src/project/artwork'
const clip = '<Defs><ClipPath id="cheek"><Circle center="0 0" r=".5" translate=".2 .1"/></ClipPath></Defs>'
const input = (body: string) =>
  xmlToDocument('<Document size="800">' + clip + '<Root>' + body + '</Root></Document>')
const dots = (attr = '') =>
  '<DetailBrush id="dots" preset="freckles" region="cheek" color="#552211" size=".04" ' + attr + '/>'
const seam =
  '<DetailBrush id="seam" preset="stitching" variation="0" count="4" size=".1"><M to="0 0"/><L to="0 .1"/><L to="0 1"/></DetailBrush>'

test('detail marks follow arc length and the convention for rotation', () => {
  const group = expandBrushes(input(seam)).root.children[0]!
  if (group.kind !== 'group') throw Error('Expected a group')
  expect(group.children.map((s) => s.transform?.translate?.y)).toEqual([0.125, 0.375, 0.625, 0.875])
  expect(group.children.every((s) => s.transform?.rotate === 90)).toBe(true)
})
test('clip bounds, explicit colors, density, IDs and seeded stability', () => {
  const marks = dots('seed="42" count="40" density=".5"')
  const compiled = (body: string) => compileToSvg(input(body)).svg
  const group = (body: string) => expandBrushes(input(body)).root.children.at(-1)
  expect(group(seam + marks)).toEqual(group(marks))
  expect(compiled(marks)).not.toEqual(compiled(marks.replace('42', '43')))
  const g = group(marks)
  if (g?.kind !== 'group') throw Error('Expected a group')
  expect(g.clip).toBe('cheek')
  expect(g.children).toHaveLength(20)
  for (const mark of g.children) {
    const { x, y } = mark.transform!.translate!
    expect(Math.hypot(x - 0.2, y - 0.1)).toBeLessThanOrEqual(0.5)
  }
  const art = inspectSvg(compiled(marks))
  expect(art.bindings.filter((b) => b.editable)).toHaveLength(20)
  expect(art.byId.get('dots-mark-1')?.getAttribute('fill')).toBe('#552211')
})
test('both brush recipes survive a complete MoonXML round trip', () => {
  const doc = xmlToDocument(readFileSync('examples/illustration/details.xml', 'utf8'))
  const copy = documentToXml(doc)
  expect(copy).toContain('<DetailBrush')
  expect(compileToSvg(xmlToDocument(copy))).toEqual(compileToSvg(doc))
  const ids = inspectSvg(compileToSvg(doc).svg).bindings.filter((x) => x.editable && x.id.includes('-mark-'))
  expect(ids).toHaveLength(198)
  expect(reviewSvg(compileToSvg(doc).svg).findings).toEqual([])
})
test('invalid counts, conflicting geometry, missing clips and generated ID collisions fail', () => {
  for (const body of [
    dots('count="257"'),
    dots('density="0"'),
    dots().replace('cheek', 'missing'),
    seam.replace('id="seam"', 'region="cheek" id="seam"'),
    dots() + '<Circle id="dots-mark-1" center="0 0" r=".1"/>',
    seam.replace('id="seam"', ''),
    dots() + dots(),
  ]) {
    expect(() => compileToSvg(input(body))).toThrow()
  }
})
