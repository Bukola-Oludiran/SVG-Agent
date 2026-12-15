import { it, expect } from 'vitest'
import { emptyMotion, parseProject } from '../src/motion/core'
import { parseFilm } from '../src/film/core'
import {
  compileSeries,
  uses,
  assetPin,
  applyReplacement,
  previewReplacement,
} from '../src/film/series'

function fixture() {
  const text =
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g id="box"/></svg>'
  const drawing = parseProject({
    version: 1,
    source: { kind: 'svg', text },
    asset: { kind: 'svg', source: text },
    motion: emptyMotion(),
  })
  const shot = (
    id: string,
    project: string,
    motionStartFrame: number,
    durationFrames: number,
  ) => ({
    id,
    project,
    motionStartFrame,
    durationFrames,
    camera: [{ frame: 0, x: 50, y: 50, scale: 1 }],
  })
  const film = parseFilm({
    version: 1,
    id: 'post',
    title: 'Post',
    width: 100,
    height: 100,
    fps: 24,
    background: '#ffffff',
    projects: { day: drawing, night: drawing },
    shots: [
      shot('send', 'day', 0, 4),
      shot('receive', 'day', 4, 4),
      shot('late', 'night', 0, 8),
    ],
  })
  const people = ['a', 'b']
  const point = [0, 0],
    root = [{ frame: 0, point }]
  const rig = {
    version: 1,
    artHash: 'a'.repeat(64),
    actors: people.map((id) => ({
      id,
      scale: 1,
      facing: 1,
      pelvis: id + 'hip',
      torso: id + 'torso',
      head: id + 'head',
      neck: point,
      limbs: [
        {
          kind: 'arm',
          socket: 'hand',
          upper: id + 'up',
          lower: id + 'down',
          tip: id + 'tip',
          base: point,
          offset: point,
          lengths: [10, 10],
          bend: 1,
          drawings: {
            relax: id + 'relax',
            open: id + 'open',
            grip: id + 'grip',
            release: id + 'release',
          },
        },
      ],
    })),
    props: [
      { target: 'box', handles: people.map((socket) => ({ socket, point })) },
    ],
  }
  const assets = [
    ...people.map((id) => assetPin(id, 'model', 'v1', id)),
    assetPin('box', 'prop', 'v1', 1),
    assetPin('room', 'location', 'v1', 1),
    assetPin('coat', 'costume', 'red', 1),
    assetPin('voice', 'voice', 'v1', 1),
  ]
  const owner = (actor: string, frame = 0) => ({ actor, frame, socket: 'hand' })
  const body = (night: boolean) => ({
    version: 1,
    frames: 8,
    fps: 24,
    tolerance: 0.1,
    targets: [],
    actors: people.map((id) => ({
      id,
      root,
      feet: [],
      hands: [
        {
          socket: 'hand',
          free: root,
          grips: [
            { prop: 'box', handle: id, start: 0, end: 8, reach: 0, release: 0 },
          ],
        },
      ],
    })),
    props: [
      {
        target: 'box',
        keys: root,
        owners: night ? [owner('b')] : [owner('a'), owner('b', 4)],
      },
    ],
  })
  const evidence = new Map(
    ['day', 'night'].map((id) => [
      id,
      { assets: structuredClone(assets), rig, plan: body(id === 'night') },
    ]),
  )
  const source = {
    version: 1,
    reels: [
      {
        id: 'r1',
        scenes: [
          {
            id: 'day',
            project: 'day',
            shots: ['send', 'receive'],
            pins: assets,
            changes: { known: 'yes' },
            requires: {},
          },
        ],
      },
      {
        id: 'r2',
        scenes: [
          {
            id: 'night',
            project: 'night',
            shots: ['late'],
            pins: structuredClone(assets),
            requires: { known: 'yes' },
          },
        ],
      },
    ],
  }
  const run = () => compileSeries(source, film, evidence)
  return { source, film, evidence, run }
}
it('carries the authoritative transfer across a cut and a reel despite shared grips', () => {
  const report = fixture().run()
  expect(report.transfers).toEqual([
    { frame: 4, prop: 'box', from: 'a', to: 'b' },
  ])
  expect(report.cuts[2]!.before.box).toBe('b')
  expect(report.cuts[2]!.facts.known).toBe('yes')
  expect(uses(report, 'voice')).toHaveLength(3)
})
it('rejects an owner reset and a conflicting story fact', () => {
  const { run, evidence, source } = fixture()
  const key = evidence.get('night')!.plan.props[0]!.owners[0]!
  key.actor = 'a'
  expect(run).toThrow(/must remain with b/)
  key.actor = 'b'
  source.reels[1]!.scenes[0]!.requires = { known: 'no' }
  expect(run).toThrow(/Story mismatch/)
})
it('checks versions against supplied assets, including location and voice', () => {
  const { run, evidence } = fixture()
  evidence.get('night')!.assets.at(-1)!.hash = 'c'.repeat(64)
  expect(run).toThrow(/Stale pin voice/)
  const next = fixture()
  next.source.reels[1]!.scenes[0]!.pins[3]!.hash = 'd'.repeat(64)
  expect(next.run).toThrow(/Conflicting revision room/)
})
it('previews the impacted shots and requires an exact, current edit request', () => {
  const report = fixture().run()
  const request = previewReplacement(
    report,
    'night',
    assetPin('coat', 'costume', 'blue', 2),
  )
  expect(request.affected).toEqual(['late'])
  expect(request.preserved).toEqual(['send', 'receive'])
  const changed = applyReplacement(report, request)
  expect(changed.reels[1]!.scenes[0]!.pins[4]!.version).toBe('blue')
  expect(uses(report, 'coat', 'red')).toHaveLength(3)
  expect(() => applyReplacement(report, { ...request, affected: [] })).toThrow(
    /Stale/,
  )
  expect(() => applyReplacement({ ...report, revision: 'x' }, request)).toThrow(
    /Stale/,
  )
})
it('rejects skipped frames and missing pins', () => {
  const { run, film, source } = fixture()
  film.shots[1]!.motionStartFrame = 5
  expect(run).toThrow(/clock/)
  film.shots[1]!.motionStartFrame = 4
  source.reels[0]!.scenes[0]!.pins.pop()
  expect(run).toThrow(/Incomplete/)
})
