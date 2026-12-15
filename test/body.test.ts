import { expect, it } from 'vitest'
import {
  bakeBody,
  inspectBody,
  parseBodyRig,
  parseBodyPlan,
  type BodyRig,
  type BodyPlan,
} from '../src/characters/body'
import {
  reach,
  release,
  sit,
  stand,
  step,
} from '../src/characters/body-actions'
import { fingerprint } from '../src/film/continuity/schema'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  type StudioProject,
} from '../src/motion/core'

const fps = 24,
  frames = 14
const key = (frame: number, x: number, y: number, angle = 0) => ({
  frame,
  point: [x, y],
  angle,
  ease: 'linear',
})
const drawings = ['relax', 'open', 'grip', 'release']

// Independent of the production art. Each schematic actor has one arm and
// one leg. The shorter receiver faces left. The sender stands on a lift.
function fixture(edit = (s: string) => s) {
  const actors: BodyRig['actors'] = []
  const plans: BodyPlan['actors'] = []
  const mark = '<path d="M-1 -1H1V1H-1Z"/>'
  const group = (id: string, scale = 1, facing = 1, body = mark) =>
    `<g id="${id}" data-motion-units="document" transform="scale(${facing * scale} ${scale})">${body}</g>`
  let art = group('crate') + group('lamp')
  for (const id of ['a', 'b']) {
    const sender = id === 'a',
      scale = sender ? 1 : 0.8,
      facing = sender ? 1 : -1
    const part = (name: string, content = mark) => {
      const target = id + '-' + name
      art += group(target, scale, facing, content)
      return target
    }
    const hand = drawings
      .map(
        (d, i) => `<g id="${id}-${d}" opacity="${i === 0 ? 1 : 0}">${mark}</g>`,
      )
      .join('')
    actors.push({
      id,
      scale,
      facing,
      pelvis: part('hip'),
      torso: part('chest'),
      head: part('head'),
      neck: [0, -19],
      limbs: [
        {
          kind: 'arm',
          socket: 'palm',
          upper: part('arm'),
          lower: part('forearm'),
          tip: part('wrist', hand),
          base: [0, -16],
          lengths: [28, 28],
          offset: [5, 0],
          bend: -1,
          drawings: {
            relax: id + '-relax',
            open: id + '-open',
            grip: id + '-grip',
            release: id + '-release',
          },
        },
        {
          kind: 'leg',
          socket: 'sole',
          upper: part('thigh'),
          lower: part('shin'),
          tip: part('boot'),
          base: [0, 0],
          lengths: [24, 24],
          offset: [0, 4],
          bend: 1,
        },
      ],
    })
    plans.push({
      id,
      root: [
        {
          frame: 0,
          point: sender ? [60, 76] : [140, 80],
          angle: 0,
          head: 0,
          ease: 'linear',
        },
        {
          frame: 4,
          point: sender ? [64, 72] : [140, 80],
          angle: 0,
          head: 0,
          ease: 'linear',
        },
      ],
      feet: [
        sender
          ? { socket: 'sole', platform: 'lift', plant: [2, 0], steps: [] }
          : {
              socket: 'sole',
              plant: [140, 112],
              steps: [{ start: 2, end: 6, to: [136, 112], lift: 5, toe: 12 }],
            },
      ],
      hands: [
        {
          socket: 'palm',
          free: [{ frame: 0, point: [16, 22], angle: 0, ease: 'linear' }],
          grips: [
            {
              prop: 'crate',
              handle: sender ? 'west' : 'east',
              start: sender ? 0 : 5,
              end: sender ? 9 : frames,
              reach: sender ? 0 : 2,
              release: sender ? 2 : 0,
            },
          ],
        },
      ],
    })
  }
  const svg = edit(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 130">${art}</svg>`,
  )
  const rig = parseBodyRig({
    version: 1,
    artHash: fingerprint(svg),
    actors,
    props: [
      {
        target: 'crate',
        handles: [
          { socket: 'west', point: [-10, 0] },
          { socket: 'east', point: [10, 0] },
        ],
      },
    ],
  })
  const plan = parseBodyPlan({
    version: 1,
    fps,
    frames,
    tolerance: 0.001,
    actors: plans,
    targets: [{ id: 'lift', keys: [key(0, 58, 112), key(4, 62, 108)] }],
    props: [
      {
        target: 'crate',
        keys: [key(0, 96, 56), key(12, 104, 64)],
        owners: [
          { frame: 0, actor: 'a', socket: 'palm' },
          { frame: 7, actor: 'b', socket: 'palm' },
        ],
      },
    ],
  })
  const motion = emptyMotion()
  motion.steps = 12
  motion.tracks.push({
    id: 'spark',
    target: 'lamp',
    property: 'opacity',
    keys: [{ time: 0, value: 0.35 }],
  })
  const base: StudioProject = {
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion,
  }
  return { base, rig, plan }
}

it('keeps the feet planted through stand and sit, with a mirrored and scaled settle', () => {
  const { base, rig, plan } = fixture()
  const blocking: Parameters<typeof stand>[0] = {
    start: 0,
    end: 10,
    seat: [60, 80],
    standing: [64, 72],
    facing: 1,
    scale: 1,
  }
  const up = stand(blocking)
  const down = sit({ ...blocking, start: 3, end: 13 })
  expect(up[0]!.point).toEqual(blocking.seat)
  expect(up.at(-1)!.point).toEqual(blocking.standing)
  expect(down).toEqual(
    [...up].reverse().map((k) => ({ ...k, frame: 13 - k.frame })),
  )
  const mirrored = stand({ ...blocking, facing: -1, scale: 0.8 })
  expect(mirrored.at(-2)!.point).toEqual([62.4, 69.6])
  expect(() => stand({ ...blocking, end: 9 })).toThrow()
  for (const root of [up, [{ ...down[0]!, frame: 0 }, ...down]]) {
    plan.actors[0]!.root = root
    const { report, sample } = bakeBody(base, rig, plan)
    expect(report.maxPlant).toBeLessThan(plan.tolerance)
    for (const k of root) {
      const pose = sample(k.frame)
      expect(pose.parts['a-hip']!.point).toEqual(k.point)
      expect(pose.parts['a-chest']!.angle).toBe(k.angle)
      expect(pose.parts['a-head']!.angle).toBe(k.head)
    }
  }
})

it('composes a step, reach and release without changing the original grip', () => {
  const { base, rig, plan } = fixture()
  const sender = reach('crate', 'west', 0, 0, frames)
  const receiver = reach('crate', 'east', 5, 2, frames)
  const changed = structuredClone(plan)
  changed.actors[0]!.hands[0]!.grips = [release(sender, 9, 2)]
  changed.actors[1]!.hands[0]!.grips = [receiver]
  changed.actors[1]!.feet[0]!.steps = [step(2, 6, [136, 112], 5)]
  expect(sender).toMatchObject({ end: frames, release: 0 })
  expect(changed).toEqual(plan)
  const { sample } = bakeBody(base, rig, changed)
  const hand = (id: string, frame: number) =>
    sample(frame).contacts.find((c) => c.actor === id && c.socket === 'palm')!
      .hand
  expect(hand('b', 3)).toBe('open')
  expect(hand('b', 5)).toBe('grip')
  expect(hand('a', 9)).toBe('release')
  expect(
    sample(4).contacts.find((c) => c.actor === 'b' && c.socket === 'sole')!
      .actual[1],
  ).toBeCloseTo(107)
})

it('holds a moving target through the root rise and a static sole across each step boundary', () => {
  const { base, rig, plan } = fixture()
  const { sample, report } = inspectBody(base, rig, plan)
  expect(report.ok).toBe(true)
  expect(report.maxError).toBeLessThan(0.001)
  for (let i = 0; i < frames; i++) {
    const pose = sample(i)
    const sole = (id: string) =>
      pose.contacts.find((c) => c.actor === id && c.socket === 'sole')!
    const floor = sole('a'),
      f = Math.min(i, 4)
    expect(floor.contact).toBe('plant')
    expect(floor.actual[0]).toBeCloseTo(60 + f)
    expect(floor.actual[1]).toBeCloseTo(112 - f)
    if (i > 2 && i < 6) {
      expect(sole('b').contact).toBeNull()
      expect(sole('b').actual[1]).toBeLessThan(112)
    } else {
      expect(sole('b').contact).toBe('plant')
      expect(sole('b').actual[0]).toBeCloseTo(i <= 2 ? 140 : 136)
      expect(sole('b').actual[1]).toBeCloseTo(112)
    }
  }
})

it('bakes the ankle pivot in document units as the platform turns under the sole', () => {
  const { base, rig, plan } = fixture((s) =>
    s.replace(
      'id="a-boot" data-motion-units="document" transform="scale',
      'id="a-boot" data-motion-units="document" transform="translate(12 10) scale',
    ),
  )
  plan.targets[0]!.keys[1]!.angle = 90
  const { project, sample } = bakeBody(base, rig, plan)
  const motion = compileMotion(project.motion)
  const values = motion.sample(4 / fps).filter((s) => s.target === 'a-boot')
  const angle = values.find((s) => s.property === 'rotation')!
  expect(angle.value).toBe(90)
  expect(angle.pivot).toEqual({ kind: 'root' })
  // Lift origin [62,108] + rotated [2,0] = sole [62,110].
  // Rotating the boot's [0,4] offset places the ankle four units right.
  expect(values.find((s) => s.property === 'x')!.value).toBe(66 - 12)
  expect(values.find((s) => s.property === 'y')!.value).toBe(-(110 - 10))
  expect(sample(4).parts['a-boot']!.point[0]).toBeCloseTo(66)
})

it('transforms grip offsets with a turning crate on both sides of a mirrored handoff', () => {
  const { base, rig, plan } = fixture()
  const prop = plan.props[0]!
  prop.keys = [{ ...prop.keys[0]!, point: [100, 60], angle: 90 }]
  const { sample, report } = inspectBody(base, rig, plan)
  expect(report.ok).toBe(true)
  for (let f = 0; f < frames; f++) {
    const pose = sample(f)
    const grips = pose.contacts.filter((c) => c.contact === 'grip')
    expect(grips.map((c) => c.actor).sort()).toEqual(
      f < 5 ? ['a'] : f < 9 ? ['a', 'b'] : ['b'],
    )
    for (const c of grips) {
      expect(c.actual[0]).toBeCloseTo(100)
      expect(c.actual[1]).toBeCloseTo(c.actor === 'a' ? 50 : 70)
      expect(c.hand).toBe('grip')
    }
    expect(pose.owners).toEqual([
      { actor: f < 7 ? 'a' : 'b', target: 'crate', socket: 'palm' },
    ])
  }
})

it('changes ownership during shared contact without switching a drawing or moving the box', () => {
  const { base, rig, plan } = fixture()
  const first = bakeBody(base, rig, plan)
  plan.props[0]!.owners[1]!.frame = 6
  const earlier = bakeBody(base, rig, plan)
  expect(first.sample(6).owners[0]!.actor).toBe('a')
  expect(earlier.sample(6).owners[0]!.actor).toBe('b')
  expect(earlier.project).toEqual(first.project)
})

it('keeps exact hand exposures on odd frames and survives reverse seeks after a JSON round trip', () => {
  const input = fixture()
  const before = structuredClone(input)
  const { base, rig, plan } = input
  const result = bakeBody(base, rig, plan)
  const project = parseProject(JSON.parse(JSON.stringify(result.project)))
  const compiled = compileMotion(project.motion)
  const expected = Array.from({ length: frames }, (_, f) =>
    compiled.sample(f / fps),
  )
  for (let f = frames - 1; f >= 0; f--) {
    const samples = compiled.sample(f / fps)
    expect(samples).toEqual(expected[f])
    const shown = (id: string) =>
      drawings.filter((d) =>
        samples.some(
          (s) =>
            s.property === 'visible' &&
            s.target === id + '-' + d &&
            s.value === 1,
        ),
      )
    expect(shown('a')).toEqual([
      f < 9 ? 'grip' : f === 9 ? 'release' : f === 10 ? 'open' : 'relax',
    ])
    expect(shown('b')).toEqual([f < 3 ? 'relax' : f < 5 ? 'open' : 'grip'])
  }
  expect(project.motion.tracks.find((t) => t.id === 'spark')).toEqual(
    base.motion.tracks[0],
  )
  expect(input).toEqual(before)
  for (const f of [-1, 3.5, frames]) expect(() => result.sample(f)).toThrow()
})

it('reports the isolated unreachable frame and refuses to publish the invalid bake', () => {
  const { base, rig, plan } = fixture()
  const prop = plan.props[0]!
  prop.keys = [
    prop.keys[0]!,
    { ...prop.keys[0]!, frame: 3 },
    { ...prop.keys[0]!, frame: 4, point: [300, 50] },
    { ...prop.keys[0]!, frame: 5 },
  ]
  const { report } = inspectBody(base, rig, plan)
  expect(report.ok).toBe(false)
  // One hand holds the crate. The other is halfway through the reach.
  expect(report.misses).toMatchObject([
    { frame: 4, actor: 'a', socket: 'palm' },
    { frame: 4, actor: 'b', socket: 'palm' },
  ])
  expect(report.misses[0]!.error).toBeGreaterThan(100)
  expect(() => bakeBody(base, rig, plan)).toThrow(/a\.palm at frame 4/)
  // Delay the reach by one frame. Only the sender should miss.
  plan.actors[1]!.hands[0]!.grips[0]!.reach = 1
  expect(inspectBody(base, rig, plan).report.misses).toEqual(
    report.misses.slice(0, 1),
  )
})

it('rejects invalid frame ranges, unknown bindings and conflicting contact schedules', () => {
  const { plan } = fixture()
  const edits: ((p: BodyPlan) => void)[] = [
    (p) => {
      p.props[0]!.owners[0]!.frame = 1
    },
    (p) => {
      p.props[0]!.keys[1]!.frame = frames
    },
    (p) => {
      p.actors[0]!.feet[0]!.platform = 'absent'
    },
    (p) => {
      p.actors[1]!.hands[0]!.grips[0]!.reach = 6
    },
    (p) => {
      const g = p.actors[0]!.hands[0]!.grips
      g.push({ ...g[0]!, start: 8, end: 12 })
    },
    (p) => {
      const steps = p.actors[1]!.feet[0]!.steps
      steps.push({ ...steps[0]!, start: 5, end: 8 })
    },
  ]
  for (const mutate of edits) {
    const invalid = structuredClone(plan)
    mutate(invalid)
    expect(() => parseBodyPlan(invalid)).toThrow()
  }
})

it('accepts the exclusive grip boundary after the final supported frame', () => {
  const { plan } = fixture()
  plan.frames = 14400
  const grip = plan.actors[1]!.hands[0]!.grips[0]!
  grip.end = plan.frames
  expect(parseBodyPlan(plan)).toEqual(plan)
  grip.end++
  expect(() => parseBodyPlan(plan)).toThrow()
})

it('requires an untransformed, static outer SVG to measure stage contacts', () => {
  const moved = fixture((s) =>
    s.replace('<svg ', '<svg transform="translate(7 9)" '),
  )
  expect(() => inspectBody(moved.base, moved.rig, moved.plan)).toThrow(
    /outer SVG/,
  )
  const { base, rig, plan } = fixture((s) =>
    s.replace('<svg ', '<svg id="stage" '),
  )
  expect(inspectBody(base, rig, plan).report.ok).toBe(true)
  base.motion.tracks.push({
    id: 'pan',
    property: 'x',
    target: 'stage',
    keys: [
      { time: 0, value: 0 },
      { time: 0.5, value: 80 },
    ],
  })
  expect(() => inspectBody(base, rig, plan)).toThrow(/outer SVG/)
})

it('rejects stale art, missing drawings, reused bindings and existing animation on controlled targets', () => {
  const { base, rig, plan } = fixture()
  expect(() =>
    inspectBody(base, { ...rig, artHash: '0'.repeat(64) }, plan),
  ).toThrow()
  const missing = fixture((s) => s.replace('id="b-grip"', 'id="changed"'))
  expect(() => inspectBody(missing.base, missing.rig, missing.plan)).toThrow()
  const other = structuredClone(rig)
  other.actors[0]!.head = other.actors[1]!.head
  expect(() => parseBodyRig(other)).toThrow()
  base.motion.tracks.push({
    id: 'conflict',
    property: 'x',
    target: 'a-wrist',
    keys: [{ time: 0, value: 0 }],
  })
  expect(() => inspectBody(base, rig, plan)).toThrow()
})

it('rejects an absent or occupied handle and a transfer before the receiver touches the parcel', () => {
  const { base, rig, plan } = fixture()
  const wrong = structuredClone(plan)
  wrong.actors[1]!.hands[0]!.grips[0]!.handle = 'absent'
  expect(() => bakeBody(base, rig, wrong)).toThrow(/Unknown handle/)
  wrong.actors[1]!.hands[0]!.grips[0]!.handle = 'west'
  expect(() => bakeBody(base, rig, wrong)).toThrow(/Conflicting grips/)
  plan.props[0]!.owners[1]!.frame = 4
  expect(() => bakeBody(base, rig, plan)).toThrow(/b\.palm.*frame 4/)
})

it('keeps a flying object independent until the first owner catches it', () => {
  const { base, rig, plan } = fixture()
  const prop = plan.props[0]!,
    grip = plan.actors[0]!.hands[0]!.grips[0]!
  prop.airborneUntil = 3
  expect(() => parseBodyPlan(plan)).toThrow(/First owner/)
  prop.owners[0]!.frame = 3
  expect(() => bakeBody(base, rig, plan)).toThrow(/precedes landing/)
  grip.start = 3
  grip.reach = 2
  const { sample } = bakeBody(base, rig, plan)
  expect(sample(2).owners).toEqual([])
  expect(sample(0).parts.crate!.point).not.toEqual(sample(2).parts.crate!.point)
  expect(sample(3).owners[0]!.actor).toBe('a')
  expect(sample(7).owners[0]!.actor).toBe('b')
})
