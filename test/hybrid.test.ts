import { expect, it } from 'vitest'
import { parseProject, emptyMotion, compileMotion } from '../src/motion/core'
import { addSet, cameraRevision } from '../src/spatial/hybrid'
import { projectSet, setSchema, type StageSet } from '../src/spatial/set'
import { lensAt, type Stage } from '../src/spatial/schema'

function fixture() {
  const camera = (frame: number, x: number): Stage['camera'][number] => ({
    frame,
    position: [x, 0, 0],
    yaw: 0,
    roll: 0,
    pitch: 0,
    focal: 10,
    near: 1,
    principal: [0, 0],
    ease: 'linear',
  })
  const stage: Stage = {
    version: 1,
    groundY: 12,
    actors: [],
    props: [],
    layers: [],
    camera: [camera(0, 0), camera(2, 2), camera(4, 0)],
  }
  const set: StageSet = {
    version: 1,
    id: 'terminal',
    layers: [
      {
        id: 'desk',
        hull: [
          [0, 0, 5],
          [5, 0, 5],
          [5, 5, 5],
          [0, 5, 5],
          [5, 5, 10],
          [0, 0, 10],
        ],
        surfaces: [
          {
            id: 'light',
            fill: '#ff5566',
            effect: true,
            cull: true,
            points: [
              [0, 0, 5],
              [5, 0, 5],
              [5, 5, 5],
            ],
          },
        ],
      },
    ],
  }
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25"><g id="actor"/></svg>'
  const base = parseProject({
    version: 1,
    asset: { kind: 'svg', source },
    source: { kind: 'svg', text: source },
    motion: emptyMotion(),
  })
  const clock = { fps: 24, frames: 5 }
  const project = addSet(base, stage, set, clock)
  const lenses = Array.from({ length: 5 }, (_, i) => lensAt(stage, i))
  return { base, project, stage, clock, set, lenses }
}
it('projects near and far corners independently and clips the set to the same rim', () => {
  const { set, lenses } = fixture()
  const v = projectSet(set, lenses[2]!)
  expect(v.get('light')).toBe('-4.0000,0.0000 6.0000,0.0000 6.0000,10.0000')
  expect(v.get('desk-mask')).toBe(v.get('desk-rim'))
  set.layers[0]!.surfaces[0]!.points.reverse()
  expect(projectSet(set, lenses[0]!).get('light')).toBe('')
})
it('steps projection frames on the native motion clock in either direction', () => {
  const { project } = fixture()
  const player = compileMotion(
    parseProject(JSON.parse(JSON.stringify(project))).motion,
  )
  expect(
    [4, 2.99, 0, 1, 4].map((f) => player.sample(f / 24)[0]!.value),
  ).toEqual([4, 2, 0, 1, 4])
})
it('detects only sampled camera changes and preserves audio and unmodified ranges', () => {
  const { set, lenses, stage } = fixture()
  stage.camera[1]!.position[0] += 2
  const next = lenses.map((_, i) => lensAt(stage, i))
  const delta = cameraRevision({ set, lenses }, { set, lenses: next })
  expect(delta.ranges).toEqual([{ first: 1, last: 3 }])
  expect(delta.rebuild).toEqual(
    expect.arrayContaining(['desk-mask', 'cast', 'light', 'grips']),
  )
  expect(delta.retain).toContain('sound mix')
  expect(
    cameraRevision(
      { set, lenses },
      { set, lenses: lenses.map((l) => Object.assign({ near: l.near }, l)) },
    ).ranges,
  ).toEqual([])
})
it('rejects invalid colors, duplicate bindings and masks collapsed to a line', () => {
  const { set, lenses } = fixture()
  const layer = set.layers[0]!
  layer.surfaces[0]!.fill = 'url(#unsafe)'
  expect(() => setSchema.parse(set)).toThrow()
  layer.surfaces[0]!.fill = '#111111'
  layer.surfaces[0]!.id = 'desk-mask'
  expect(() => setSchema.parse(set)).toThrow(/Duplicate/)
  layer.hull = [
    [0, 0, 3],
    [0, 0, 5],
    [0, 0, 8],
  ]
  expect(() => projectSet(set, lenses[0]!)).toThrow(/Degenerate/)
})
it('rejects near plane crossings even after frame zero', () => {
  const { base, stage, set, clock } = fixture()
  stage.camera[1]!.position[2] = 4
  expect(() => addSet(base, stage, set, clock)).toThrow(/near plane/)
  expect(() => addSet(base, stage, set, { ...clock, fps: 0 })).toThrow(/clock/)
})
it('requires one valid set clock and intact mounted geometry', () => {
  const { project } = fixture()
  if (project.asset.kind !== 'svg') throw Error()
  const track = project.motion.tracks[0]!
  track.keys[1]!.value = 7
  expect(() => parseProject(project)).toThrow(/projectionFrame/)
  track.keys[1]!.value = 1
  project.asset.source = project.asset.source.replace(
    'id="desk-mask"',
    'id="other"',
  )
  expect(() => parseProject(project)).toThrow(/set mask/)
})
