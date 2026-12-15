import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { anatomy, mannequin, type Landmark } from '../src/illustration/mannequin'
import { diff } from '../src/spatial/geometry'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
const pose = (yaw: number, mode = 'construction') =>
  mannequin(
    'figure',
    anatomy.parse({
      type: 'Anatomy',
      yaw,
      mode,
      distance: 10,
      twist: 17,
      lean: 11,
      leftArm: [36, 21, 72, -35],
      rightLeg: [2, 43, 84],
    }),
  )
const skeleton = (yaw: number, mode?: string) =>
  (pose(yaw, mode).controls as { joints: Record<string, Landmark> }).joints
test('angles preserve bone lengths and anatomical sides through the camera', () => {
  for (const yaw of [-160, -44, 0, 63, 145]) {
    const j = skeleton(yaw)
    expect(Object.keys(j)).toHaveLength(19)
    const length = (a: string, b: string) => Math.hypot(...diff(j[a]!.world, j[b]!.world))
    expect(length('leftShoulder', 'leftElbow')).toBeCloseTo(7.5 * 0.18)
    expect(length('leftElbow', 'leftWrist')).toBeCloseTo(7.5 * 0.151)
    expect(length('rightHip', 'rightKnee')).toBeCloseTo((7.5 * 0.5 - 0.28) * 0.51)
    expect(length('rightKnee', 'rightAnkle')).toBeCloseTo((7.5 * 0.5 - 0.28) * 0.49)
  }
  expect(skeleton(60).leftShoulder!.scale).toBeGreaterThan(skeleton(60).rightShoulder!.scale)
  expect(skeleton(-60).leftShoulder!.scale).toBeLessThan(skeleton(-60).rightShoulder!.scale)
})
test('layers can be suppressed without losing the landmarks', () => {
  const joints = skeleton(35)
  for (const mode of ['volumes', 'hidden', 'skeleton']) expect(skeleton(35, mode)).toEqual(joints)
  expect(pose(0, 'hidden').parts).toEqual([])
  expect(pose(0, 'skeleton').parts[0]!.id).toBe('figure-guides')
  expect(pose(0, 'volumes').parts[0]!.id).toBe('figure-volumes')
})
test('body guide survives XML and generates editable muscle contours', () => {
  const doc = xmlToDocument(readFileSync('examples/illustration/anatomy.xml', 'utf8'))
  const out = compileToSvg(doc)
  expect(compileToSvg(xmlToDocument(documentToXml(doc)))).toEqual(out)
  expect(inspectSvg(out.svg).byId.get('mira-rightCalf')?.getAttribute('d')).toContain('Q')
  expect(() => anatomy.parse({ type: 'Anatomy', rightLeg: [0, 10, 171] })).toThrow()
})
