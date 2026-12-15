import { bakeActing, compareActing } from '../src/characters/expressive'
import { it, expect } from 'vitest'
import { fingerprint } from '../src/film/continuity/schema'
import { compileMotion, emptyMotion, parseProject } from '../src/motion/core'
import { parseStage, lensAt } from '../src/spatial/schema'
import { bakeStage, inspectStage } from '../src/spatial/compile'
import { project, groundPoint } from '../src/film/projection'

// An independent scene with one planted foot, a right-facing character and
// a foreground card. Drawings and the motion plan use no demo defaults.
function fixture(style: 'wrap' | 'support' | 'push' | 'pinch' = 'wrap') {
  const ids = [
    'relax',
    'open',
    'grip',
    'release',
    'turn',
    ...(style === 'wrap' ? [] : ['grip-' + style]),
  ]
  const mark = '<circle r="2" fill="#256"/>'
  const group = (id: string, inner = mark) =>
    `<g id="${id}" data-motion-units="document">${inner}</g>`
  const gloves = (suffix: string) => ids.map((n) => group(n + suffix)).join('')
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">${['box', 'marker', 'torso', 'pelvis', 'head', 'bicep', 'fore', 'thigh', 'shin', 'boot', 'shade', 'clean', 'streak'].map((id) => group(id)).join('')}${group('front', gloves(''))}${group('back', gloves('-back'))}</svg>`
  const base = parseProject({
    version: 1,
    asset: { kind: 'svg', source },
    source: { kind: 'svg', text: source },
    motion: emptyMotion(),
  })
  const model = {
    version: 1,
    artHash: fingerprint(source),
    actors: [
      {
        id: 'porter',
        facing: 1,
        scale: 1,
        head: 'head',
        torso: 'torso',
        pelvis: 'pelvis',
        neck: [0, -12],
        limbs: [
          {
            kind: 'leg',
            socket: 'sole',
            upper: 'thigh',
            lower: 'shin',
            tip: 'boot',
            base: [0, 0],
            offset: [0, 2],
            lengths: [17, 17],
            bend: 1,
          },
          {
            kind: 'arm',
            socket: 'palm',
            upper: 'bicep',
            lower: 'fore',
            tip: 'front',
            base: [0, -10],
            offset: [3, 0],
            lengths: [15, 16],
            bend: -1,
            drawings: {
              open: 'open',
              grip: 'grip',
              release: 'release',
              relax: 'relax',
            },
          },
        ],
      },
    ],
    props: [{ target: 'box', handles: [{ socket: 'left', point: [-4, 0] }] }],
  }
  const pose = { frame: 0, point: [0, 0] }
  const body = {
    version: 1,
    frames: 5,
    fps: 24,
    tolerance: 0.01,
    actors: [
      {
        id: 'porter',
        root: [pose],
        feet: [{ socket: 'sole', plant: [0, 30], steps: [] }],
        hands: [
          {
            socket: 'palm',
            free: [pose],
            grips: [
              {
                prop: 'box',
                handle: 'left',
                start: 0,
                end: 5,
                reach: 0,
                release: 0,
              },
            ],
          },
        ],
      },
    ],
    props: [
      {
        target: 'box',
        keys: [{ frame: 0, point: [19, 4] }],
        owners: [{ frame: 0, actor: 'porter', socket: 'palm' }],
      },
    ],
  }
  const lens = {
    frame: 0,
    position: [0, 0, 0],
    near: 1,
    principal: [100, 40],
    focal: 100,
    yaw: 0,
    pitch: 0,
    roll: 0,
    ease: 'linear',
  }
  const input = {
    version: 1,
    groundY: 30,
    camera: [
      lens,
      {
        ...lens,
        frame: 4,
        position: [10, 0, 10],
        yaw: 4,
        roll: 3,
        pitch: 2,
        focal: 120,
      },
    ],
    actors: [
      {
        id: 'porter',
        depth: [{ frame: 0, z: 100 }],
        feet: [{ socket: 'sole', plant: 100, landings: [], shadow: 'shade' }],
        hands: [{ socket: 'palm', back: 'back', turn: 'turn' }],
      },
    ],
    props: [
      {
        target: 'box',
        handles: [
          {
            socket: 'left',
            normal: [1, 0, 0],
            approach: [1, 0, 0],
            style,
            clearance: 3,
            occlusion: 'split',
          },
        ],
        depth: [
          { frame: 0, z: 96, yaw: 0 },
          { frame: 4, z: 85, yaw: 10 },
        ],
      },
    ],
    layers: [
      { target: 'marker', kind: 'object', point: [20, 4, 91], scale: 1 },
    ],
  }
  return { base, ...parseStage(input, model, body) }
}
it('keeps a world plant, both halves of a grip and a moving camera in sync', () => {
  const { base, rig, plan, stage } = fixture()
  const { project: out, report, sample } = bakeStage(base, rig, plan, stage)
  expect(report).toMatchObject({ ok: true, grips: 5, plants: 5 })
  expect(report.maxWorldError).toBeLessThan(1e-7)
  expect(lensAt(stage, 2)).toMatchObject({
    position: [5, 0, 5],
    yaw: 2,
    pitch: 1,
    roll: 1.5,
    focal: 110,
  })
  const motion = compileMotion(
    parseProject(JSON.parse(JSON.stringify(out))).motion,
  )
  for (const f of [4, 0, 2, 4, 1]) {
    const pose = sample(f)
    const foot = pose.contacts.find((c) => c.contact === 'plant')!
    const [x, y, z] = groundPoint(pose.lens, foot.actual, 30)
    expect(x).toBeCloseTo(0, 7)
    expect(y).toBeCloseTo(30, 7)
    expect(z).toBeCloseTo(100, 7)
    expect(pose.parts.shade!.point[1]).toBeCloseTo(foot.actual[1], 7)
    const native = motion.sample(f / 24)
    const order = (id: string) =>
      native.find((s) => s.target === id && s.property === 'paintOrder')!.value
    expect(order('back')).toBeLessThan(order('box'))
    expect(order('front')).toBeGreaterThan(order('box'))
    if (f === 0) expect(order('marker')).toBeGreaterThan(order('box'))
    if (f === 4) expect(order('marker')).toBeLessThan(order('box'))
    expect(
      native.find((s) => s.target === 'front' && s.property === 'x')!.value,
    ).toBeCloseTo(pose.parts.front!.point[0], 6)
    expect(pose.parts.front!.sx).toBeCloseTo(pose.parts.front!.sy, 9)
  }
  const last = sample(4)
  last.lens.focal = 17
  expect(sample(4).lens.focal).toBe(120)
  expect(() => sample(5)).toThrow(/outside/)
})
it('rejects a miss in Z alone, including a miss hidden by projection', () => {
  const { base, rig, plan, stage } = fixture()
  stage.props[0]!.depth.splice(
    1,
    0,
    ...[1, 2, 3].map((frame) => ({
      frame,
      z: frame === 2 ? 500 : 96,
      yaw: 0,
      ease: 'hold' as const,
    })),
  )
  // Aim just off the ray through shoulder [0,-10,100] and target wrist
  // [12,4,500]. A foreshortened arm can appear to hit a distant handle.
  stage.camera = [{ ...stage.camera[0]!, position: [-3.01, -13.5, 0] }]
  const result = inspectStage(base, rig, plan, stage)
  expect(result.report.misses[0]!.error).toBeLessThan(plan.tolerance)
  expect(result.report.misses[0]!.worldError).toBeGreaterThan(300)
  expect(result.report.misses).toHaveLength(1)
  expect(result.report.misses[0]).toMatchObject({
    frame: 2,
    actor: 'porter',
    socket: 'palm',
  })
  expect(() => bakeStage(base, rig, plan, stage)).toThrow(
    /porter.palm at frame 2/,
  )
  expect(base.motion.tracks).toHaveLength(0)
})
it('scales the width at both ends of a projected strip', () => {
  const { base, rig, plan, stage } = fixture()
  const layer = stage.layers[0]!
  layer.end = [9, 4, 105]
  layer.scale = 2
  const { sample } = inspectStage(base, rig, plan, stage)
  for (const f of [0, 4]) {
    const { lens, parts } = sample(f)
    const start = project(lens, layer.point)
    const end = project(lens, layer.end)
    expect(parts.marker!.sy).toBeCloseTo(start.scale + end.scale, 9)
  }
})
it('distinguishes a camera dolly from zoom at the same subject size', () => {
  const { stage } = fixture()
  const lens = lensAt(stage, 0)
  const dolly = { ...lens, position: [0, 0, 50] as [number, number, number] }
  const zoom = { ...lens, focal: 200 }
  expect(project(dolly, [5, 10, 100]).point).toEqual(
    project(zoom, [5, 10, 100]).point,
  )
  expect(project(dolly, [5, 10, 500]).scale).toBeLessThan(
    project(zoom, [5, 10, 500]).scale,
  )
})
it.each(['wrap', 'support', 'push', 'pinch'] as const)(
  'uses the authored %s drawing on both sides of the object',
  (style) => {
    const { base, rig, plan, stage } = fixture(style)
    const { visible } = bakeStage(base, rig, plan, stage).sample(0)
    const active = style === 'wrap' ? 'grip' : 'grip-' + style
    expect(Object.keys(visible).filter((key) => visible[key])).toEqual([
      active,
      active + '-back',
    ])
  },
)
it('rejects wrong-facing hands, missing split art, stale bindings and invalid support data', () => {
  const { base, rig, plan, stage } = fixture()
  const run = () => inspectStage(base, rig, plan, stage)
  const h = stage.props[0]!.handles[0]!
  h.approach = [-1, 0, 0]
  expect(run).toThrow(/Approach/)
  h.normal = [-1, 0, 0]
  expect(run).toThrow(/frame 0.*Outward wrap/)
  h.normal = h.approach = [1, 0, 0]
  const actor = stage.actors[0]!
  actor.feet[0]!.landings.push(10)
  expect(run).toThrow(/One depth per step/)
  actor.feet[0]!.landings = []
  delete actor.hands[0]!.back
  expect(run).toThrow(/back drawing/)
  actor.hands[0]!.back = 'back'
  stage.camera[0]!.position[2] = 99
  expect(run).toThrow(/frame 0.*near plane/)
  rig.artHash = '0'.repeat(64)
  expect(run).toThrow(/original spatial/)
})
it('does not silently accept a missing turn, a floating plant or a duplicate layer', () => {
  const { base, rig, plan, stage } = fixture()
  const run = () => bakeStage(base, rig, plan, stage)
  stage.layers.push({ ...stage.layers[0]! })
  expect(run).toThrow(/Repeated/)
  stage.layers.pop()
  stage.groundY = 31
  expect(run).toThrow(/off the ground/)
  stage.groundY = 30
  stage.actors[0]!.hands[0]!.turn = 'grip'
  expect(run).toThrow(/turn drawing/)
})

function actingFixture() {
  const { base, rig, plan, stage } = fixture()
  plan.frames = 12
  const p = plan.props[0]!,
    g = plan.actors[0]!.hands[0]!.grips[0]!
  p.airborneUntil = p.owners[0]!.frame = g.start = 4
  g.reach = 2
  g.end = 12
  const poses = [
    { id: 'start', frame: 0, kind: 'key' },
    {
      id: 'bend',
      frame: 1,
      kind: 'anticipation',
      root: { point: [1, 1], angle: -1, head: -4 },
    },
    { id: 'swing', frame: 3, kind: 'passing' },
    { id: 'catch', frame: 4, kind: 'impact' },
    {
      id: 'sink',
      frame: 7,
      kind: 'recovery',
      hold: 1,
      root: { point: [0, 2], angle: 1, head: 2 },
    },
    { id: 'last', frame: 11, kind: 'key' },
  ]
  const cue = {
    target: 'streak',
    kind: 'smear',
    at: 'swing',
    duration: 1,
    minStrength: 0.5,
  }
  const recipe = {
    version: 1,
    actor: 'porter',
    poses,
    banks: [{ normal: 'clean', drawings: [cue] }],
  }
  const run = (edit: unknown = {}) =>
    bakeActing(base, rig, plan, stage, recipe, edit)
  return { run, recipe, cue, plan, stage, base, rig }
}
it('retimes the preparation, swaps a single drawing and keeps solved contacts fixed', () => {
  const { run, plan, stage, base, rig } = actingFixture()
  const a = run({ strength: 0 }),
    b = run({ strength: 1, moves: [{ id: 'bend', frame: 2 }] })
  expect(b.report).toMatchObject({ plants: 12, grips: 8 })
  expect(compareActing(a.report, b.report)).toMatchObject({ locks: 3 })
  const root = b.body.actors[0]!.root
  expect(root[2]!.point).toEqual([1, 1])
  expect(root[7]!.point).toEqual(root[8]!.point)
  expect(plan.actors[0]!.root).toHaveLength(1)
  const { sample } = bakeStage(base, rig, plan, stage)
  expect(sample(3).owners).toEqual([])
  expect(sample(4).owners[0]!.actor).toBe('porter')
  const visible = (t: typeof a, f: number) =>
    compileMotion(t.project.motion)
      .sample(f / 24)
      .filter(
        (s) =>
          s.property === 'visible' &&
          s.value &&
          ['streak', 'clean'].includes(s.target),
      )
      .map((s) => s.target)
  expect(visible(a, 3)).toEqual(['clean'])
  expect(visible(b, 3)).toEqual(['streak'])
  expect(visible(b, 4)).toEqual(['clean'])
  expect(() =>
    compareActing(a.report, { ...b.report, targets: 'bad' }),
  ).toThrow(/Contact/)
  expect(() => compareActing(a.report, { ...b.report, locks: [] })).toThrow(
    /Protected/,
  )
})
it('rejects edits that move contact boundaries, collide with a hold or leave a gap', () => {
  const { run, recipe, cue } = actingFixture()
  for (const [id, frame] of [
    ['catch', 5],
    ['sink', 10],
    ['bad', 8],
    ['bend', 3],
  ])
    expect(() => run({ moves: [{ id, frame }] })).toThrow()
  cue.duration = 2
  expect(() => run()).toThrow(/protected frame/)
  cue.duration = 1
  recipe.poses.splice(3, 1)
  expect(() => run()).toThrow(/boundary/)
})
it('protects held drawings, rejects duplicate channels and missing artwork', () => {
  const { run, cue, recipe } = actingFixture()
  Object.assign(cue, { kind: 'hold', at: 'catch', minStrength: 0, duration: 2 })
  expect(compareActing(run().report, run({ strength: 0 }).report).locks).toBe(3)
  recipe.banks.push(recipe.banks[0]!)
  expect(() => run()).toThrow(/animated drawing/)
  recipe.banks.pop()
  cue.target = 'missing'
  expect(() => run()).toThrow(/Invalid or animated/)
})
