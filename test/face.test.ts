import { expect, it } from 'vitest'
import { drawEye } from '../src/characters/draw-eye'
import {
  bakeFace,
  inspectFaceRig,
  parseFaceRig,
  parseFaceTake,
  type FaceRig,
  type FaceTake,
  type FaceView,
} from '../src/characters/face'
import { fingerprint } from '../src/film/continuity/schema'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  type StudioProject,
  type Sample,
} from '../src/motion/core'

const actor = { version: 1, model: 'test', costume: 'coat' } as const
const neutral = { frame: 0, expression: 'neutral', strength: 1 } as const
const take: FaceTake = {
  ...actor,
  fps: 24,
  frames: 8,
  keys: [neutral],
  speech: [],
  edits: [],
}
const group = (id: string, content: string) =>
  `<g id="${id}" data-motion-units="document">${content}</g>`
const mark = '<path d="M5 5H8" stroke="#111"/>'

// A small, independent turn with two visible angles and a rear drawing.
// Keep a stepped track on the head to catch accidental changes to body timing.
function fixture(turn = false, edit = (svg: string) => svg) {
  const motion = emptyMotion()
  motion.steps = 12
  motion.tracks.push({
    id: 'nod',
    target: 'front-head',
    property: 'rotation',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 24 },
    ],
  })
  const views: FaceRig['views'] = []
  const artwork = (['front', 'right', 'back'] as const).map((name, index) => {
    const head = name + '-head'
    const target = 'view-' + name
    const times = turn ? [0, 3, 5, 6] : [0]
    motion.tracks.push({
      id: target,
      target,
      property: 'visible',
      steps: 0,
      keys: times.map((f, i) => ({
        time: f / 24,
        value: Number(index === i % 3),
        ease: 'hold',
      })),
    })
    const eyes: FaceView['eyes'] = []
    const limits = {
      gazeX: 4,
      gazeY: 2,
      brow: 6,
      cheek: 4,
      tilt: 20,
      jaw: 5,
      stretch: 0.4,
    }
    const view = { name, head, target, eyes, limits }
    let art = mark
    if (name === 'back') {
      views.push({
        ...view,
        limits: {
          gazeX: 0,
          gazeY: 0,
          brow: 0,
          cheek: 0,
          tilt: 0,
          jaw: 0,
          stretch: 0,
        },
      })
    } else {
      for (const side of ['L', 'R'] as const) {
        if (name === 'right' && side === 'L') continue
        const id = name + side
        const { socket, rig, svg } = drawEye({
          id,
          x: side === 'L' ? 65 : 35,
          y: 30,
          rx: 10,
          ry: 7,
          count: 3,
          closeAt: 0.6,
        })
        const brow = id + '-brow',
          cheek = id + '-cheek'
        eyes.push({
          side,
          socket,
          drawings: rig,
          brow,
          cheek,
          tiltSign: side === 'L' ? 1 : -1,
        })
        art += svg + group(brow, mark) + group(cheek, mark)
      }
      const drawings = [
        'rest',
        'press',
        'smile',
        'smirk',
        'open',
        'round',
        'teeth',
        'grin',
        'gasp',
      ].map((shape) => ({ name: shape, target: name + '-' + shape }))
      const jaw = name + '-jaw',
        mouth = name + '-mouth'
      art +=
        group(jaw, mark) +
        group(mouth, drawings.map((d) => group(d.target, mark)).join(''))
      views.push({
        ...view,
        jaw: { target: jaw, pivot: [50, 40], height: 20 },
        mouth: { target: mouth, pivot: [50, 50], drawings },
      })
    }
    return group(target, group(head, art))
  })
  const source = edit(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${artwork.join('')}</svg>`,
  )
  const project: StudioProject = {
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion,
  }
  const rig: FaceRig = { ...actor, views, artHash: fingerprint(source) }
  return { project, rig }
}

function channel(
  samples: Sample[],
  target: string,
  property: Sample['property'],
) {
  const s = samples.find((s) => s.target === target && s.property === property)
  if (!s) throw Error('No ' + target + ' ' + property)
  return s
}

it('validates timeline bounds, control ranges and ordered edits before baking', () => {
  const { edits: _, speech: __, ...plain } = take
  expect(parseFaceTake(plain)).toEqual(take)
  for (const keys of [
    [{ ...neutral, frame: 1 }],
    [neutral, neutral],
    [neutral, { ...neutral, frame: 8 }],
    [{ ...neutral, strength: -1 }],
    [{ ...neutral, expression: 'missing' }],
    ...[
      { unknown: 1 },
      { jaw: -0.1 },
      { stretch: 1.1 },
      { lidL: -1 },
      { gazeX: NaN },
    ].map((controls) => [{ ...neutral, controls }]),
  ])
    expect(() => parseFaceTake({ ...take, keys })).toThrow()
  const edit = { frame: 3, drawing: 'grin' }
  expect(() => parseFaceTake({ ...take, edits: [edit, edit] })).toThrow(/edits/)
  expect(() =>
    parseFaceTake({ ...take, speech: [{ frame: 8, shape: 'open' }] }),
  ).toThrow(/speech/)
})

it('rejects incorrect eye sides, rear controls, duplicate targets and excessive jaw travel', () => {
  const { rig } = fixture()
  const [front, right, back] = rig.views
  const eye = right!.eyes[0]!
  for (const view of [
    { ...right, eyes: [{ ...eye, side: 'L' }] },
    { ...right, eyes: front!.eyes },
    { ...back, mouth: right!.mouth },
    { ...right, name: 'top' },
    { ...right, eyes: [{ ...eye, brow: eye.cheek }] },
    { ...right, jaw: { ...right!.jaw, height: 1 } },
    {
      ...right,
      mouth: {
        ...right!.mouth,
        drawings: [
          ...right!.mouth!.drawings,
          { name: 'rest', target: 'another' },
        ],
      },
    },
  ])
    expect(() => parseFaceRig({ ...rig, views: [view] })).toThrow()
})

it('checks the SVG hierarchy and rejects stale bindings, hidden parts and eye leaks', () => {
  const { project, rig } = fixture()
  expect(() =>
    inspectFaceRig(project, { ...rig, artHash: '0'.repeat(64) }),
  ).toThrow(/artwork/)
  expect(() => bakeFace(project, rig, { ...take, costume: 'other' })).toThrow(
    /costume/,
  )
  for (const [before, after] of [
    ['id="frontL-brow"', 'id="another"'],
    ['id="frontL-brow" data-motion-units="document"', 'id="frontL-brow"'],
    ['id="front-head"', 'id="front-head" opacity="0"'],
    ['id="frontL-brow"', 'id="frontL-brow" opacity="0"'],
    ['id="rightR-cheek"', 'id="rightR-cheek" display="none"'],
    [
      'id="front-mouth" data-motion-units="document">',
      'id="front-mouth" data-motion-units="document">' + mark,
    ],
    ['id="frontL">', 'id="frontL">' + mark],
    ['clip-path="url(#frontL-pose-0-clip)"', ''],
    [group('front-jaw', mark), ''],
  ] as const) {
    const malformed = fixture(false, (s) => s.replace(before, after))
    expect(() => inspectFaceRig(malformed.project, malformed.rig)).toThrow()
  }
  const front = rig.views[0]!.eyes[0]!,
    right = rig.views[1]!.eyes[0]!
  ;[front.brow, right.brow] = [right.brow, front.brow]
  expect(() => inspectFaceRig(project, rig)).toThrow(/detached|owns/i)
})

it('rejects nested controls even if the artwork hash and all IDs match', () => {
  const brow = group('frontL-brow', mark),
    cheek = group('frontL-cheek', mark)
  const { project, rig } = fixture(false, (s) =>
    s.replace(brow + cheek, group('frontL-brow', mark + cheek)),
  )
  expect(() => inspectFaceRig(project, rig)).toThrow(/nested/i)
})

it('requires exclusively owned controls and exactly one baked view', () => {
  for (const target of [
    'frontR-pupil-0',
    'frontR-brow',
    'front-mouth',
    'rightR',
    'front-rest',
  ]) {
    const { project, rig } = fixture()
    project.motion.tracks.push({
      target,
      id: 'other',
      property: 'x',
      keys: [{ time: 0, value: 1 }],
    })
    expect(() => bakeFace(project, rig, take)).toThrow(/owns/)
  }
  const { project, rig } = fixture()
  const views = project.motion.tracks.filter((t) => t.property === 'visible')
  views[0]!.keys[0]!.value = 0
  expect(() => bakeFace(project, rig, take)).toThrow(/one character view/)
  views[0]!.keys[0]!.value = views[1]!.keys[0]!.value = 1
  expect(() => bakeFace(project, rig, take)).toThrow(/one character view/)
  project.motion.tracks.pop()
  expect(() => bakeFace(project, rig, take)).toThrow(/exposure/)
})

it('rejects missing mouth drawings and edits on a rear view', () => {
  const { project, rig } = fixture(true)
  const partial = { ...rig, views: rig.views.filter((v) => v.name !== 'right') }
  expect(() => bakeFace(project, partial, take)).toThrow(/frame 3/)
  for (const [frame, drawing] of [
    [0, 'absent'],
    [3, 'frown'],
    [5, 'smile'],
  ] as const)
    expect(() =>
      bakeFace(project, rig, { ...take, edits: [{ frame, drawing }] }),
    ).toThrow(new RegExp('frame ' + frame))
})

it('uses zero strength as neutral, with absolute overrides and held or interpolated values', () => {
  const { project, rig } = fixture()
  const result = bakeFace(project, rig, {
    ...take,
    keys: [
      { ...neutral, expression: 'disbelief', strength: 0, ease: 'hold' },
      {
        ...neutral,
        frame: 2,
        expression: 'suspicion',
        strength: 2,
        controls: { browL: -0.6, gazeX: 0 },
        ease: 'linear',
      },
      { ...neutral, frame: 4, expression: 'relief', controls: { browL: 0.8 } },
    ],
  })
  expect(result.sample(0).drawing).toBe('rest')
  expect(Object.values(result.sample(1).values).every((n) => n === 0)).toBe(
    true,
  )
  expect(result.sample(2).values).toMatchObject({
    browL: -0.6,
    gazeX: 0,
    browR: -1,
    lidR: 1,
  })
  expect(result.sample(3).values.browL).toBeCloseTo(0.1)
  expect(result.sample(7).values).toEqual(result.sample(4).values)
  const copy = result.sample(7)
  copy.values.browL = 0
  expect(result.sample(7).values.browL).toBe(0.8)
  for (const f of [-1, 1.5, 8])
    expect(() => result.sample(f)).toThrow(/outside/)
})

it('applies edits for exactly one frame, then resumes speech under the current expression', () => {
  const { project, rig } = fixture()
  const result = bakeFace(project, rig, {
    ...take,
    keys: [
      { ...neutral, expression: 'relief', ease: 'hold' },
      { ...neutral, frame: 5, expression: 'disbelief' },
    ],
    speech: [
      { frame: 1, shape: 'open' },
      { frame: 4, shape: 'seal' },
      { frame: 6, shape: 'open' },
      { frame: 7, shape: 'round' },
    ],
    edits: [{ frame: 2, drawing: 'teeth' }],
  })
  const m = compileMotion(result.project.motion)
  const targets = rig.views[0]!.mouth!.drawings.map((d) => d.target)
  const expected = [
    'smile',
    'grin',
    'teeth',
    'grin',
    'press',
    'press',
    'gasp',
    'round',
  ]
  expected.forEach((drawing, f) => {
    const pose = result.sample(f)
    expect(pose).toMatchObject({ drawing, override: f === 2 })
    const visible = m
      .sample(f / 24)
      .filter(
        (s) =>
          s.property === 'visible' &&
          s.value === 1 &&
          targets.includes(s.target),
      )
    expect(visible.map((s) => s.target)).toEqual(['front-' + drawing])
  })
  expect(result.sample(2).shape).toBe('open')
})

it('separates jaw drop from mouth width and preserves the artist’s document pivots', () => {
  const { project, rig } = fixture()
  const baked = bakeFace(project, rig, {
    ...take,
    keys: [
      { ...neutral, controls: { jaw: 0.8, stretch: -0.5 }, ease: 'hold' },
      {
        ...neutral,
        frame: 1,
        controls: { jaw: 0.8, stretch: 0.5 },
        ease: 'hold',
      },
      { ...neutral, frame: 2, controls: { jaw: 0, stretch: 0.5 } },
    ],
  })
  const m = compileMotion(baked.project.motion)
  const [a, b, c] = [m.sample(0), m.sample(1 / 24), m.sample(2 / 24)] as const
  expect(channel(a, 'front-jaw', 'scaleY')).toMatchObject({
    value: 1.2,
    pivot: { kind: 'point', space: 'document', x: 50, y: 40 },
  })
  expect(channel(a, 'front-mouth', 'scaleX')).toMatchObject({
    value: 0.8,
    pivot: { kind: 'point', space: 'document', x: 50, y: 50 },
  })
  expect(channel(a, 'front-mouth', 'y').value).toBe(-4)
  expect(channel(b, 'front-mouth', 'y').value).toBe(-4)
  expect(channel(b, 'front-mouth', 'scaleX').value).toBe(1.2)
  expect(channel(c, 'front-mouth', 'scaleX').value).toBe(1.2)
  expect(channel(c, 'front-mouth', 'y').value).toBe(0)
  expect(channel(c, 'front-jaw', 'scaleY').value).toBe(1)
})

it('uses the same lid midpoint tie and early closure threshold as the M37 drawings', () => {
  const { project, rig } = fixture()
  const baked = bakeFace(project, rig, {
    ...take,
    keys: [0.25, 0.251, 0.599, 0.6, 1, 0].map((lidL, frame) => ({
      ...neutral,
      frame,
      controls: { lidL, lidR: 0, gazeX: 0.75, gazeY: -0.5 },
    })),
  })
  const m = compileMotion(baked.project.motion)
  const expected = [0, 1, 1, 2, 2, 0]
  expected.forEach((i, f) => {
    const samples = m.sample(f / 24)
    const poses = samples.filter(
      (s) =>
        s.target.includes('-pose-') &&
        s.property === 'visible' &&
        s.value === 1,
    )
    expect(poses.map((s) => s.target).sort()).toEqual([
      'frontL-pose-' + i,
      'frontR-pose-0',
    ])
    if (i !== 2) {
      expect(channel(samples, 'frontL-pupil-' + i, 'x').value).toBe(3)
      expect(channel(samples, 'frontL-pupil-' + i, 'y').value).toBe(-1)
    }
  })
})

it('restores the active profile and asymmetric controls after a rear turn, save and reverse seek', () => {
  const { project, rig } = fixture(true)
  const performance: FaceTake = {
    ...take,
    keys: [
      {
        ...neutral,
        controls: { browR: -1, tiltR: 1, tiltL: 1, cheekR: 0.5 },
        ease: 'hold',
      },
      {
        ...neutral,
        frame: 5,
        controls: { browR: 1, browL: -0.5, lidR: 1 },
        expression: 'relief',
      },
    ],
  }
  const inputs = { project, rig, performance }
  const original = structuredClone(inputs)
  const result = bakeFace(project, rig, performance)
  expect(inputs).toEqual(original)
  expect(result.report.views).toEqual(['front', 'right', 'back'])
  expect(result.sample(5)).toMatchObject({ drawing: null, view: 'back' })
  const motion = compileMotion(result.project.motion)
  const forward = Array.from({ length: 8 }, (_, f) => motion.sample(f / 24))
  expect(channel(forward[0]!, 'frontL-brow', 'rotation').value).toBe(20)
  expect(channel(forward[3]!, 'rightR-brow', 'rotation').value).toBe(-20)
  expect(channel(forward[3]!, 'rightR-brow', 'y').value).toBe(-6)
  expect(channel(forward[3]!, 'rightR-cheek', 'y').value).toBe(2)
  expect(
    result.report.tracks.some(
      (t) => t.includes('rightL') || t.includes('back-'),
    ),
  ).toBe(false)
  expect(channel(forward[6]!, 'frontR-pose-2', 'visible').value).toBe(1)
  expect(channel(forward[6]!, 'frontR-brow', 'y').value).toBe(6)
  expect(channel(forward[6]!, 'frontL-brow', 'y').value).toBe(-3)
  const reopened = parseProject(JSON.parse(JSON.stringify(result.project)))
  const player = compileMotion(reopened.motion)
  const views = [
    'front',
    'front',
    'front',
    'right',
    'right',
    'back',
    'front',
    'front',
  ]
  for (let f = 7; f >= 0; f--) {
    const samples = player.sample(f / 24)
    expect(samples).toEqual(forward[f])
    expect(channel(samples, 'view-' + views[f], 'visible').value).toBe(1)
    expect(channel(samples, 'front-head', 'rotation').value).toBe(
      2 * Math.floor(f / 2),
    )
  }
  expect(bakeFace(project, rig, performance).report.revision).toBe(
    result.report.revision,
  )
  expect(() => bakeFace(reopened, rig, performance)).toThrow(/owns/)
})
