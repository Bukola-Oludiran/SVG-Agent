import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { surface, frame, drawSurface, surfaceMap } from '../src/illustration/surface'
import { buildDesign } from '../src/illustration/design'
const xml = readFileSync('examples/illustration/surface.xml', 'utf8').replace(
  '<Root>',
  `<Root>
<Anatomy id="model" mode="hidden" height="1.77" leftArm="46 6 65 -35"/>
<Surface id="chest" anchor="model" startJoint="sternum" endJoint="pelvis" radii=".69 .75 .65 .53 .58"/>
<Surface id="arm" anchor="model" startJoint="leftShoulder" endJoint="leftElbow" radii=".04 .22 .23 .19 .165"/>
`,
)
const recipe = (params: object) => surface.parse({ type: 'Surface', radii: [0.4, 0.4], ...params })
test('the light side follows the key while the silhouette stays fixed', () => {
  const left = recipe({ key: [-1, 0, 0] }),
    right = recipe({ key: [1, 0, 0] })
  const a = surfaceMap(left, frame(left)),
    b = surfaceMap(right, frame(right))
  expect(a.light(0.5, -1)).toBeCloseTo(1)
  expect(b.light(0.5, -1)).toBeCloseTo(-1)
  expect(drawSurface('obj', left).parts[0]).toEqual(drawSurface('obj', right).parts[0])
  expect(drawSurface('obj', left).parts[1]).not.toEqual(drawSurface('obj', right).parts[1])
  const tapered = recipe({ key: [0, 1, 0], radii: [0.1, 0.5, 0.1] })
  expect(surfaceMap(tapered, frame(tapered)).light(0.2, 0)).toBeGreaterThan(0)
})
test('projected endpoints, real clipping and XML survive a round trip', () => {
  const doc = xmlToDocument(xml),
    { controls } = buildDesign(doc)
  expect(controls.chest).toMatchObject({
    start: (controls.model as any).joints.sternum.point,
    end: (controls.model as any).joints.pelvis.point,
  })
  const result = compileToSvg(doc)
  expect(compileToSvg(xmlToDocument(documentToXml(doc)))).toEqual(result)
  const ids = inspectSvg(result.svg).byId
  expect(ids.get('pot-paint')?.getAttribute('clip-path')).toBe('url(#pot-boundary)')
  for (const id of ['shadow-pot', 'shine-pot', 'orb-outline'])
    expect(ids.get(id)?.getAttribute('d')).toMatch(/Z$/)
  expect(result.svg).not.toMatch(/NaN|Infinity/)
})
test('invalid axes, missing bindings and zero keys fail explicitly', () => {
  for (const params of [{ axis: [0, 0, 0, 0] }, { key: [0, 0, 0] }, { anchor: 'bad' }, { radii: [-1, 0] }])
    expect(() => drawSurface('bad', recipe(params))).toThrow()
  expect(() => compileToSvg(xmlToDocument(xml.replace('leftElbow', 'unknown')))).toThrow(/joint/)
})
