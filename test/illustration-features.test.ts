import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { inspectSvg } from '../src/project/artwork'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { buildDesign } from '../src/illustration/design'
import { compileToSvg } from '../src/compile/resolve'
import { eyeDrawings, validateEyeDrawings } from '../src/characters/eye-drawings'

const doc = (body: string) => xmlToDocument('<Document size="640"><Root>' + body + '</Root></Document>')
test('face study binds blink drawings, pupil motion and a single active mouth', () => {
  const source = xmlToDocument(readFileSync('examples/illustration/face.xml', 'utf8'))
  const result = compileToSvg(source)
  expect(result.warnings).toEqual([])
  expect(compileToSvg(xmlToDocument(documentToXml(source))).svg === result.svg).toBe(true)
  const { byId } = inspectSvg(result.svg)
  const { controls } = buildDesign(source)
  for (const id of ['near', 'far']) {
    const rig = eyeDrawings.parse((controls[id] as { drawings: unknown }).drawings)
    validateEyeDrawings(byId, id, rig)
    expect(rig.poses).toHaveLength(7)
    expect(byId.get(rig.poses[0]!.pupil!)?.getAttribute('data-motion-units')).toBe('document')
    expect(byId.get(rig.poses.at(-1)!.target)?.getElementsByTagName('ellipse').length).toBe(0)
  }
  expect(
    Array.from(byId.entries()).filter(
      ([id, n]) => /^mouth-pose-\d+$/.test(id) && n.getAttribute('opacity') === '1',
    ),
  ).toHaveLength(1)
})
test('a closed eyelid removes the whole interior and the pupil never squashes', () => {
  const draw = (v: number) =>
    inspectSvg(compileToSvg(doc('<Eye id="eye" openness="' + v + '" pupilShape="slit" gaze=".2 -.3"/>')).svg)
      .byId
  expect(draw(0).has('eye-pose-0-inside')).toBe(false)
  for (const field of ['rx', 'ry', 'cx', 'cy'])
    expect(draw(1).get('eye-pose-0-core')?.getAttribute(field)).toBe(
      draw(0.31).get('eye-pose-0-core')?.getAttribute(field),
    )
})
test('invalid controls and collisions fail', () => {
  for (const body of [
    '<Eye id="a" gaze="2 0"/>',
    '<Eye id="a" poses="2"/>',
    '<Nose/>',
    '<Eye id="a"/><Brow id="a-iris"/>',
  ])
    expect(() => compileToSvg(doc(body))).toThrow()
})
