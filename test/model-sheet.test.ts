import { expect, it } from 'vitest'
import {
  bakeTurn,
  inspectModelSheet,
  MissingDrawings,
  parseModelSheet,
  parseTurnPlan,
  type ModelSheet,
  type TurnPlan,
} from '../src/characters/model-sheet'
import { evaluateFilm, parseFilm } from '../src/film/core'
import {
  compileMotion,
  emptyMotion,
  type StudioProject,
  type Sample,
} from '../src/motion/core'

// The anonymous reflection is above both rear joints. Pivots are measured
// in the document, so the rear elbow is at x = 36, not the local x = 64.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
 <g id="actor">
  <g id="front"><g id="body1"><circle cx="50" cy="50" r="11"/>
   <g id="arm1"><path d="M64 50H74" stroke="#123"/></g>
  </g></g>
  <g id="back" opacity="0"><g transform="translate(100 0) scale(-1 1)">
   <g id="body2"><rect x="39" y="39" width="22" height="22"/>
    <g id="arm2"><path d="M64 50H74" stroke="#234"/></g>
   </g>
  </g></g>
 </g>
 <g id="parcel" data-motion-units="document"><circle cx="4" cy="9" r="3"/></g>
 <g id="cloud"><circle cx="20" cy="10" r="8"/></g>
</svg>`

function project(source = svg): StudioProject {
  const motion = emptyMotion()
  motion.steps = 12
  motion.tracks.push({
    id: 'drift',
    target: 'cloud',
    property: 'x',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 24 },
    ],
  })
  return {
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion,
  }
}
const model: ModelSheet = {
  version: 1,
  id: 'courier',
  costume: 'raincoat',
  views: [
    {
      name: 'front',
      target: 'front',
      joints: [
        { name: 'body', target: 'body1', pivot: [50, 50] },
        { name: 'arm', parent: 'body', target: 'arm1', pivot: [64, 50] },
      ],
      sockets: [{ name: 'grip', joint: 'arm', point: [74, 50] }],
    },
    {
      name: 'back',
      target: 'back',
      joints: [
        { name: 'arm', parent: 'body', target: 'arm2', pivot: [36, 50] },
        { name: 'body', target: 'body2', pivot: [50, 50] },
      ],
      sockets: [{ name: 'grip', joint: 'arm', point: [26, 50] }],
    },
  ],
}
const plan: TurnPlan = {
  version: 1,
  model: 'courier',
  costume: 'raincoat',
  fps: 24,
  frames: 6,
  cues: [
    { frame: 0, view: 'front' },
    { frame: 1, view: 'back' },
    { frame: 3, view: 'front' },
  ],
  channels: [
    { joint: 'body', keys: [{ frame: 0, degrees: 90 }] },
    {
      joint: 'arm',
      keys: [
        { frame: 0, degrees: 0 },
        { frame: 2, degrees: 90 },
      ],
    },
  ],
  attachments: [{ target: 'parcel', socket: 'grip', point: [4, 9] }],
}
function value(
  samples: Sample[],
  target: string,
  property: Sample['property'],
) {
  const channel = samples.find(
    (s) => s.target === target && s.property === property,
  )
  if (!channel) throw Error('Missing channel ' + target + '/' + property)
  return channel.value
}
function parcel(samples: Sample[]) {
  return [4 + value(samples, 'parcel', 'x'), 9 - value(samples, 'parcel', 'y')]
}

it('switches drawings on odd frames without changing another stepped track', () => {
  const base = project()
  const inputs = structuredClone({ base, plan, model })
  const turn = bakeTurn(base, model, plan)
  expect({ base, plan, model }).toEqual(inputs)
  expect(turn.report.tracks).toHaveLength(8)
  expect(turn.report.missing).toHaveLength(6)
  const player = compileMotion(turn.project.motion)
  const forward = Array.from({ length: plan.frames }, (_, f) =>
    player.sample(f / 24),
  )
  for (let f = plan.frames - 1; f >= 0; f--) {
    const samples = player.sample(f / 24)
    expect(samples).toEqual(forward[f])
    const view = f === 1 || f === 2 ? 'back' : 'front'
    expect(
      samples
        .filter((s) => s.property === 'visible' && s.value === 1)
        .map((s) => s.target),
    ).toEqual([view])
    expect(turn.sample(f).view).toBe(view)
    expect(value(samples, 'cloud', 'x')).toEqual(2 * Math.floor(f / 2))
  }
  expect(() => turn.sample(-1)).toThrow(/outside/)
  expect(() => turn.sample(1.5)).toThrow(/outside/)
  expect(() => turn.sample(plan.frames)).toThrow(/outside/)
  const reopened = JSON.parse(JSON.stringify(inputs))
  expect(
    bakeTurn(reopened.base, reopened.model, reopened.plan).report.revision,
  ).toEqual(turn.report.revision)
})

it('compensates for the reflected parent and rotates both joint offsets around their own pivots', () => {
  const turn = bakeTurn(project(), model, plan)
  const m = compileMotion(turn.project.motion)
  const half = m.sample(1 / 24)
  expect(value(half, 'arm1', 'rotation')).toBeCloseTo(45)
  expect(value(half, 'arm2', 'rotation')).toBeCloseTo(-45)
  expect(value(half, 'body2', 'rotation')).toBe(-90)
  expect(half.find((s) => s.target === 'arm2')?.pivot).toEqual({
    kind: 'point',
    space: 'document',
    x: 36,
    y: 50,
  })
  // A +90 degree body turn moves the rear elbow from (36,50) to (50,36).
  // The last 10 units rotate another 45 degrees on frame 1.
  const d = Math.sqrt(50)
  const expected: [number, number][] = [
    [50, 74],
    [50 + d, 36 - d],
    [60, 36],
    [40, 64],
  ]
  expected.forEach(([x, y], f) => {
    const pose = turn.sample(f)
    expect(pose.joints.arm![0]).toBeCloseTo(50)
    expect(pose.joints.arm![1]).toBeCloseTo(pose.view === 'front' ? 64 : 36)
    const point = parcel(m.sample(f / 24))
    for (const p of [point, pose.sockets.grip!]) {
      expect(p[0]).toBeCloseTo(x, 9)
      expect(p[1]).toBeCloseTo(y, 9)
    }
  })
  for (const f of [0, 2]) {
    const point = parcel(m.sample((f + 0.99) / 24))
    const rest = parcel(m.sample(f / 24))
    point.forEach((coordinate, i) =>
      expect(coordinate).toBeCloseTo(rest[i]!, 9),
    )
  }
})

it('round-trips native tracks through Film v1 with an action clock across the cut', () => {
  const { project: p } = bakeTurn(project(), model, plan)
  const shots = [0, 3].map((start) => ({
    id: 'cut' + start,
    project: 'cast',
    durationFrames: 3,
    motionStartFrame: start,
    camera: [{ frame: 0, x: 50, y: 50, scale: 1 }],
  }))
  const film = parseFilm(
    JSON.parse(
      JSON.stringify({
        version: 1,
        id: 'take',
        title: 'Catch',
        width: 100,
        height: 100,
        fps: 24,
        background: '#ffffff',
        projects: { cast: p },
        shots,
      }),
    ),
  )
  const m = compileMotion(film.projects.cast!.motion)
  for (const f of [3, 2, 0, 5]) {
    const current = evaluateFilm(film, f)
    expect(current.motionTime).toBe(f / 24)
    expect(value(m.sample(current.motionTime), 'front', 'visible')).toBe(
      f === 2 ? 0 : 1,
    )
  }
})

it('permits partial coverage and reports missing cues grouped by view and costume', () => {
  const bare = structuredClone(plan)
  delete bare.attachments
  const partial = { ...model, views: model.views.slice(0, 1) }
  const solo = bakeTurn(project(), partial, {
    ...bare,
    cues: [{ frame: 0, view: 'front' }],
    channels: [],
  })
  expect(solo.report.tracks).toHaveLength(1)
  expect(solo.sample(4).sockets.grip).toEqual([74, 50])
  try {
    bakeTurn(project(), partial, {
      ...plan,
      cues: [
        ...plan.cues,
        { frame: 4, view: 'back' },
        { frame: 5, view: 'left' },
      ],
    })
    throw Error('Unexpected fallback drawing')
  } catch (e) {
    expect(e).toBeInstanceOf(MissingDrawings)
    expect((e as MissingDrawings).requests).toEqual([
      { model: 'courier', costume: 'raincoat', view: 'back', frames: [1, 4] },
      { model: 'courier', costume: 'raincoat', view: 'left', frames: [5] },
    ])
  }
})

it('rejects orphaned, cyclic, duplicate and inconsistent logical controls', () => {
  const broken = (change: (v: ModelSheet['views'][number]) => void) => {
    const copy = structuredClone(model)
    change(copy.views[0]!)
    return () => parseModelSheet(copy)
  }
  expect(broken((v) => (v.joints[1]!.parent = 'unknown'))).toThrow(
    /Unknown parent/,
  )
  expect(broken((v) => (v.joints[1]!.parent = 'arm'))).toThrow(/cycle/)
  expect(broken((v) => delete v.joints[1]!.parent)).toThrow(/root/)
  expect(broken((v) => (v.joints[1]!.target = 'body2'))).toThrow(
    /Duplicate drawing target/,
  )
  expect(broken((v) => (v.sockets[0]!.joint = 'head'))).toThrow(
    /Unknown socket joint/,
  )
  expect(broken((v) => (v.sockets[0]!.joint = 'body'))).toThrow(
    /bindings differ/,
  )
  expect(broken((v) => v.sockets.push(v.sockets[0]!))).toThrow(
    /Duplicate socket/,
  )
  expect(broken((v) => (v.name = 'back'))).toThrow(/Duplicate view/)
})

it('checks the artwork, the actual group tree and existing channel owners', () => {
  const inspect = (from: string, to: string) => () =>
    inspectModelSheet(project(svg.replace(from, to)), model)
  expect(inspect('id="arm1"', 'id="missing"')).toThrow(/Missing SVG group/)
  expect(inspect('id="body1"', 'id="body1" visibility="hidden"')).toThrow(
    /display/,
  )
  expect(inspect('scale(-1 1)', 'scale(-1 2)')).toThrow(/Non-rigid/)
  expect(inspect('scale(-1 1)', 'skewX(10)')).toThrow(/Non-rigid/)
  expect(inspect('id="body2"', 'id="body2" opacity="0"')).toThrow(/opacity/)
  const wrongParent = svg.replace('<g id="arm1">', '</g><g id="arm1"><g>')
  expect(() => inspectModelSheet(project(wrongParent), model)).toThrow(
    /Wrong SVG parent/,
  )
  const base = project()
  const pinned = { ...model, artHash: inspectModelSheet(base, model).artHash }
  expect(() =>
    inspectModelSheet(project(svg.replace('#123', '#abc')), pinned),
  ).toThrow(/artwork has changed/)
  base.motion.tracks[0]!.target = 'actor'
  expect(() => bakeTurn(base, model, plan)).toThrow(/already controls/)
  expect(() =>
    bakeTurn(bakeTurn(project(), model, plan).project, model, plan),
  ).toThrow(/already controls/)
})

it('refuses stale identity, invalid timing and unbound channels', () => {
  for (const invalid of [
    { model: 'different' },
    { costume: 'old' },
    { version: 2 },
    { channels: [{ joint: 'fist', keys: [{ frame: 0, degrees: 0 }] }] },
    { fps: 0 },
    { frames: 0 },
    { frames: 3 },
    { cues: [] },
    { cues: plan.cues.slice(1) },
    { cues: [...plan.cues, plan.cues.at(-1)] },
    { channels: [...plan.channels, plan.channels[0]] },
    {
      channels: [
        {
          joint: 'arm',
          keys: [
            { frame: 0, degrees: 1 },
            { frame: 0, degrees: 2 },
          ],
        },
      ],
    },
  ]) {
    expect(() => bakeTurn(project(), model, { ...plan, ...invalid })).toThrow()
  }
  expect(() => parseTurnPlan({ ...plan, frames: 3601, fps: 1 })).toThrow(/hour/)
})

it('requires each prop to have a known socket and exclusive document-space ownership', () => {
  const prop = plan.attachments![0]!
  const bind = (source: string, replacement: Partial<typeof prop>) => () =>
    bakeTurn(project(source), model, {
      ...plan,
      attachments: [{ ...prop, ...replacement }],
    })
  expect(bind(svg, { socket: 'absent' })).toThrow(/Unknown socket/)
  expect(bind(svg.replace(' data-motion-units="document"', ''), {})).toThrow(
    /document units/,
  )
  expect(
    bind(svg.replace('id="actor"', 'id="actor" data-motion-units="document"'), {
      target: 'actor',
    }),
  ).toThrow(/contain/)
  expect(bind(svg, { target: 'arm1' })).toThrow(/independent/)
  for (const hidden of [
    'display="none"',
    'visibility="hidden"',
    'opacity="0"',
  ]) {
    const source = svg.replace('id="parcel"', 'id="parcel" ' + hidden)
    expect(bind(source, {})).toThrow()
  }
  const active = project()
  active.motion.tracks[0]!.target = 'parcel'
  expect(() => bakeTurn(active, model, plan)).toThrow(/independent/)
  expect(() => parseTurnPlan({ ...plan, attachments: [prop, prop] })).toThrow(
    /Duplicate attachment/,
  )
})

it('holds a prop through a stepped rotation before the next key in the same drawing', () => {
  const held = structuredClone(plan)
  held.channels[1]!.keys[0]!.ease = 'hold'
  const result = bakeTurn(project(), model, held)
  const m = compileMotion(result.project.motion)
  const before = m.sample(1 / 24)
  const mid = m.sample(1.5 / 24)
  const after = m.sample(2 / 24)
  expect(value(mid, 'arm2', 'rotation')).toBeCloseTo(0)
  expect(value(after, 'arm2', 'rotation')).toBeCloseTo(-90)
  parcel(mid).forEach((axis, i) => {
    expect(axis).toBeCloseTo(parcel(before)[i]!, 9)
    expect(axis).not.toBeCloseTo(parcel(after)[i]!, 9)
  })
})

it('propagates held keys down the correct attachment chain', () => {
  const multi = structuredClone(model)
  for (const view of multi.views) {
    view.sockets.push({ name: 'badge', joint: 'body', point: [50, 48] })
  }
  const source = svg
    .replace('id="cloud"', 'id="label" data-motion-units="document"')
    .replace(
      '</svg>',
      '<g id="cloud"><circle cx="11" cy="10" r="9"/></g></svg>',
    )
  const actions = structuredClone(plan)
  actions.attachments!.push({
    target: 'label',
    socket: 'badge',
    point: [20, 10],
  })
  actions.channels[0]!.keys = [
    { frame: 0, degrees: 0 },
    { frame: 2, degrees: 90 },
  ]
  actions.channels[1]!.keys[0]!.ease = 'hold'
  const tracks = bakeTurn(project(source), multi, actions).project.motion.tracks
  const outgoing = (target: string) =>
    tracks.filter((t) => t.target === target).map((t) => t.keys[1]!.ease)
  expect(outgoing('parcel')).toEqual(['hold', 'hold'])
  expect(outgoing('label')).toEqual(['linear', 'linear'])
  actions.channels[0]!.keys[0]!.ease = 'hold'
  actions.channels[1]!.keys[0]!.ease = 'linear'
  const next = bakeTurn(project(source), multi, actions).project.motion.tracks
  for (const track of next.filter((t) =>
    ['parcel', 'label'].includes(t.target),
  ))
    expect(track.keys[1]!.ease).toBe('hold')
})

it('uses the planned duration for an empty project and preserves a longer independent animation', () => {
  const p = project()
  expect(bakeTurn(p, model, plan).project.motion.previewDuration).toBe(
    p.motion.previewDuration,
  )
  p.motion = emptyMotion()
  expect(bakeTurn(p, model, plan).project.motion.previewDuration).toBe(
    plan.frames / plan.fps,
  )
})
