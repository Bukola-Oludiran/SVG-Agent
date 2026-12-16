import { describe, expect, it } from 'vitest'
import { compileMotion } from '../src/motion/core'
import { evaluateFilm, totalFrames, cameraRect } from '../src/film/core'
import { compileCourse } from '../src/film/course/compiler'
import { feet, world } from '../src/film/course/locomotion'
import {
  parseCourse,
  retimeLanding,
  retimeSource,
  type CourseInput,
} from '../src/film/course/plan'
import { poseCourse } from '../src/film/course/pose'
import { audit, cover, direct } from '../src/film/course/stage'
import { study, studyArt } from '../src/film/course/study'

const step: CourseInput = {
  ...study,
  start: { on: 'yard', x: 120 },
  surfaces: [
    { id: 'yard', left: -900, right: 540, y: 438 },
    { id: 'wall', left: 720, right: 1460, y: 265 },
  ],
  beats: [
    { id: 'sprint', kind: 'run', x: 457, strides: 2, until: 24 },
    {
      id: 'up',
      kind: 'climb',
      on: 'wall',
      paw: 734,
      rise: 89,
      off: 30,
      land: 41,
      until: 61,
    },
    { id: 'listen', kind: 'hold', until: 79 },
  ],
  shots: [
    { id: 'wide', frame: 0, width: 690 },
    { id: 'close', frame: 43, width: 536, endWidth: 457, lead: 0.06 },
  ],
}
describe('course timing', () => {
  it('keeps world pins through a moving camera and uses forepaw first', () => {
    const p = parseCourse(study),
      rows = poseCourse(p)
    const { report } = direct(p, rows)
    expect(report.peakPinError).toBeLessThan(0.000001)
    expect(report.peakSlip).toBeLessThan(0.000001)
    const free = rows.filter((r) => r.frame > 15 && r.frame < 27)
    expect(free).toHaveLength(11)
    for (const row of free)
      for (const foot of feet) expect(row.legs[foot].support).toBeUndefined()
    expect(rows[15]!.legs.rear.support).toBe('beam')
    const first = rows[27]!
    expect(first.legs.fore.support).toBe('beam')
    expect(world(p, first.origin, first.legs.fore.pad)[0]).toBeCloseTo(530)
    expect(first.legs.rear.support).toBeUndefined()
    expect(rows[29]!.shoulder[1]).toBeGreaterThan(first.shoulder[1])
  })
  it('holds contact on the face during a climb, then clears the lip', () => {
    const p = parseCourse(step),
      rows = poseCourse(p)
    const { report } = direct(p, rows)
    const wall = report.plants.filter((s) => s.wall)
    expect(wall.map((s) => s.foot)).toEqual(['farRear', 'rear'])
    expect(wall[1]!.end - wall[1]!.start).toEqual(3)
    for (const k of wall) {
      expect(k.point[0]).toBeCloseTo(720)
      expect(k.point[1]).toBeGreaterThan(265)
    }
    expect(rows[47]!.legs.rear.support).toBeUndefined()
    expect(rows[56]!.legs.rear.support).toBe('wall')
  })
  it('reflects root, camera, and both kinds of contact without reversing labels', () => {
    const p = parseCourse(step),
      left = parseCourse({
        ...p,
        direction: -1,
        start: { ...p.start, x: -p.start.x },
        surfaces: p.surfaces.map((s) => ({
          ...s,
          left: -s.right,
          right: -s.left,
        })),
        beats: p.beats.map((b) =>
          b.kind === 'run'
            ? { ...b, x: -b.x }
            : b.kind === 'hold'
              ? b
              : { ...b, paw: -b.paw },
        ),
      })
    const a = direct(p, poseCourse(p)),
      b = direct(left, poseCourse(left))
    for (const [i, c] of a.cameras.entries())
      expect(b.cameras[i]!.x).toBeCloseTo(-c.x)
    for (const [i, k] of a.report.plants.entries())
      expect(b.report.plants[i]!.point[0]).toBeCloseTo(-k.point[0])
  })
  it('uses the same stride clock for compressed and extended suspension', () => {
    for (const period of [8, 11, 12, 13, 17, 20])
      for (const speed of [4, 14, 22]) {
        const p = parseCourse({
          ...study,
          gaze: undefined,
          surfaces: [{ ...study.surfaces[0]!, right: 3000 }],
          beats: [
            {
              id: 'race',
              kind: 'run',
              until: period * 4,
              x: 200 + speed * period * 4,
              strides: 4,
            },
          ],
        })
        const rows = poseCourse(p),
          { report } = direct(p, rows)
        expect(report.peakSlip).toBeLessThan(0.001)
        const suspensions = rows.filter((r) =>
          feet.every((id) => !r.legs[id].support),
        )
        expect(suspensions.some((r) => r.phase === 'extended')).toBe(true)
        expect(suspensions.some((r) => r.phase === 'gathered')).toBe(true)
      }
  })
  it('changes a landing and event-relative accent without moving other beats or cut times', () => {
    const p = parseCourse({
      ...step,
      accents: [
        {
          beat: 'up',
          at: 'land',
          offset: -2,
          fore: [0, 3],
          radius: 2,
          pitch: 8,
        },
      ],
    })
    const base = poseCourse(p)
    const q = retimeLanding(p, 'up', 45),
      rows = poseCourse(q)
    expect(p.beats[1]).toMatchObject({ land: 41 })
    expect(q.shots).toEqual(p.shots)
    expect(rows.slice(0, 31)).toEqual(base.slice(0, 31))
    // Follow-through may outlive the beat by at most the six-frame delay.
    for (let f = 62; f < 68; f++) {
      expect(rows[f]!.origin).toEqual(base[f]!.origin)
      expect(rows[f]!.legs).toEqual(base[f]!.legs)
    }
    expect(rows.slice(68)).toEqual(base.slice(68))
    const normal = poseCourse({ ...q, accents: [] })
    expect(rows[43]!.pitch - normal[43]!.pitch).toBeCloseTo(8)
    expect(
      rows[43]!.feet.fore.point[1] - normal[43]!.feet.fore.point[1],
    ).toBeCloseTo(3)
    expect(direct(q, rows).report.events[0]!.land).toBe(45)
  })
  it('rejects a revision that breaks the remaining recovery, anchor or travel', () => {
    expect(() => retimeLanding(step, 'up', 48)).toThrow(/14 frames/)
    expect(() => retimeLanding(step, 'sprint', 17)).toThrow(/ID/)
    expect(() => parseCourse({ ...step, direction: -1 })).toThrow(/travel/)
    expect(() => parseCourse({ ...step, fps: 60 })).toThrow()
    expect(() =>
      poseCourse(
        parseCourse({
          ...step,
          accents: [{ beat: 'up', at: 'land', fore: [1, 2] }],
        }),
      ),
    ).toThrow(/planted/)
  })
  it('refuses missed and sliding plants even if the pose was edited after IK', () => {
    const p = parseCourse(step),
      rows = poseCourse(p)
    rows[42]!.legs.fore.pad[0] += 2
    rows[43]!.legs.fore.pad[1] -= 3
    const result = audit(p, rows, cover(p, rows))
    expect(result.peakSlip).toBeCloseTo(3)
    expect(result.errors.some((e) => e.issue.includes('outside'))).toBe(true)
    expect(() => direct(p, rows)).toThrow(/Sliding/)
  })
  it('catches an edge, camera or time mistake before export', () => {
    expect(() =>
      compileCourse(
        {
          ...step,
          surfaces: [{ ...step.surfaces[0]!, right: 460 }, step.surfaces[1]],
        },
        studyArt,
      ),
    ).toThrow(/outside/)
    expect(() =>
      compileCourse(
        { ...step, shots: [{ ...step.shots[0], lock: [0, 0] }] },
        studyArt,
      ),
    ).toThrow(/leaves frame/)
    expect(() =>
      parseCourse({ ...step, shots: [{ ...step.shots[0], frame: 2 }] }),
    ).toThrow(/frame 0/)
    expect(() =>
      parseCourse({ ...step, beats: [{ ...step.beats[0], until: 13 }] }),
    ).toThrow(/stride/)
  })
})
describe('course to Film v1', () => {
  it('bakes exactly one complete drawing per frame in any seek order across cuts', () => {
    const { film } = compileCourse(step, studyArt)
    const clocks = Object.fromEntries(
      Object.entries(film.projects).map(([id, v]) => [
        id,
        compileMotion(v.motion),
      ]),
    )
    expect(totalFrames(film)).toBe(80)
    for (let i = 79; i >= 0; i--) {
      const state = evaluateFilm(film, i)
      expect(state.shotId).toBe(i >= 43 ? 'close' : 'wide')
      expect(
        clocks[state.projectId]!.sample(state.motionTime)
          .filter((k) => k.property === 'visible' && k.value === 1)
          .map((k) => k.target),
      ).toEqual(['course-pose-' + i])
    }
  })
  it('keeps a selected face and prop motion in sync across cuts', () => {
    const { film, rows } = compileCourse(
      {
        ...step,
        faces: [
          { frame: 42, head: 'look' },
          { frame: 45, head: 'head' },
        ],
        props: [
          {
            id: 'spark',
            keys: [
              { frame: 0, x: 47, y: 22 },
              { frame: 60, x: 107, y: 82 },
            ],
          },
        ],
      },
      studyArt.replace(
        '</svg>',
        '<g id="look"><circle r="21"/></g><g id="spark"><circle r="4"/></g></svg>',
      ),
    )
    expect(rows[43]!.face).toBe('look')
    expect(rows[45]!.face).toBe('head')
    const s = film.projects['course-close']!
    expect(s.source.text).toContain('href="#look"')
    expect(
      s.motion.tracks.find(
        (k) => k.target === 'course-prop-spark' && k.property === 'y',
      )!.keys[0]!.value,
    ).toBeCloseTo(-65)
  })
  it('rejects unsafe or ambiguous artwork without changing it', () => {
    for (const bad of [
      '<script/>',
      '<g id="head"/>',
      '<g id="oops"/>',
      '<g id="front" onload="x"/>',
      '<g id="course-pose-0"/>',
    ])
      expect(() =>
        compileCourse(step, studyArt.replace('</svg>', bad + '</svg>')),
      ).toThrow()
    expect(() =>
      compileCourse(
        { ...study, faces: [{ frame: 1, head: 'none' }] },
        studyArt,
      ),
    ).toThrow(/Missing art/)
  })
})

const gap: CourseInput = {
  ...study,
  start: { on: 'beam', x: 200 },
  surfaces: [
    { ...study.surfaces[0]!, right: 694 },
    { id: 'steps', left: 1007, right: 1840, y: 305 },
  ],
  beats: [
    { id: 'approach', kind: 'run', strides: 2, x: 610, until: 24 },
    {
      id: 'spring',
      kind: 'leap',
      on: 'steps',
      paw: 1030,
      rise: 88,
      off: 30,
      land: 45,
      until: 64,
    },
    { id: 'rest', kind: 'hold', until: 78 },
  ],
  shots: [{ id: 'wide', frame: 0, width: 480 }],
}
describe('run, spring, recover', () => {
  it('finishes the last step at the lip and shows both edges across the flight', () => {
    const p = parseCourse(gap),
      rows = poseCourse(p)
    const { cameras, report } = direct(p, rows)
    const push = rows[30]!
    expect(push.legs.rear.support).toBe('beam')
    expect(world(p, push.origin, push.legs.rear.pad)[0]).toBeCloseTo(682)
    expect(report.events[0]!.reveal).toBeLessThanOrEqual(30)
    for (const c of cameras.slice(24, 47)) {
      const view = cameraRect(p, c)
      expect(view.x).toBeLessThan(694)
      expect(view.x + view.width).toBeGreaterThan(1007)
    }
    expect(() =>
      parseCourse({
        ...gap,
        beats: [gap.beats[0], { ...gap.beats[1], launch: 'edge', paw: 813 }],
      }),
    ).toThrow(/edge launch/)
    expect(() => compileCourse({ ...p, board: [0, 0, 800] }, studyArt)).toThrow(
      /artboard/,
    )
  })
  it('maintains support through the transfer to a braking step and the climb', () => {
    for (const [source, time] of [
      [gap, 45],
      [step, 41],
    ] as const) {
      const rows = poseCourse(parseCourse(source))
      for (const r of rows.slice(time))
        expect(
          feet.some((id) => r.legs[id].support),
          r.beat + ' ' + r.frame,
        ).toBe(true)
    }
  })
  it('can start on a moving stride and continue through a rolling catch', () => {
    const p = parseCourse({
      ...gap,
      start: { ...gap.start, preRoll: 4 },
      beats: [
        gap.beats[0],
        { ...gap.beats[1], until: 51, exit: 'run' },
        { id: 'runout', kind: 'run', until: 75, x: 1440, strides: 2 },
      ],
    })
    const rows = poseCourse(p)
    expect(direct(p, rows).report.peakSlip).toBeLessThan(0.001)
    expect(rows[0]!.origin[0]).toBeCloseTo(200)
    expect(rows[0]!.phase).not.toBe('hold')
    for (let i = 45; i < 53; i++)
      expect(rows[i + 1]!.origin[0] - rows[i]!.origin[0]).toBeGreaterThan(7)
    expect(() =>
      parseCourse({
        ...gap,
        beats: [gap.beats[0], { ...gap.beats[1], until: 51, exit: 'run' }],
      }),
    ).toThrow(/rolling landing/)
  })
  it('allows a wall-facing free foot but never rotates a plant', () => {
    const roll = (offset: number) =>
      poseCourse(
        parseCourse({
          ...step,
          accents: [{ beat: 'up', at: 'land', offset, roll: { fore: -34 } }],
        }),
      )
    expect(roll(-2)[39]!.legs.fore.angle).toBeCloseTo(-34)
    expect(() => roll(0)).toThrow(/rotate planted/)
  })
})

const detailArt = studyArt.replace(
  '</svg>',
  '<g id="mote"><circle r="2"/></g></svg>',
)
describe('attachments and revisions', () => {
  it('retains named keys through repeated retimes and rejects a fixed-key collision', () => {
    const when = { beat: 'spring', at: 'land' } as const
    const raw: CourseInput = {
      ...gap,
      gaze: [
        [when, 3],
        [50, 0],
      ],
      curl: [[when, 12]],
      tailLift: [[{ ...when, offset: 2 }, 8]],
      faces: [{ frame: when, head: 'head' }],
      props: [
        {
          id: 'mote',
          keys: [{ frame: { ...when, offset: -1 }, x: 230, y: 145 }],
        },
      ],
    }
    const one = retimeSource(raw, 'spring', 47)
    const two = retimeSource(one, 'spring', 48)
    expect(one.faces![0]!.frame).toMatchObject(when)
    expect(raw.beats[1]).toMatchObject({ land: 45 })
    expect(two).toEqual({
      ...raw,
      beats: raw.beats.map((b) => (b.id === 'spring' ? { ...b, land: 48 } : b)),
    })
    const p = parseCourse(two)
    expect(p.gaze).toEqual([
      [48, 3],
      [50, 0],
    ])
    expect(p.curl).toEqual([[48, 12]])
    expect(p.tailLift).toEqual([[50, 8]])
    expect(p.faces[0]!.frame).toBe(48)
    expect(p.props[0]!.keys[0]!.frame).toBe(47)
    expect(() => retimeSource(two, 'spring', 50)).toThrow(/gaze/)
  })
  const propXY = (out: ReturnType<typeof compileCourse>, frame: number) => {
    const state = evaluateFilm(out.film, frame)
    const s = compileMotion(out.film.projects[state.projectId]!.motion).sample(
      state.motionTime,
    )
    const n = (prop: string) =>
      s.find((k) => k.target === 'course-prop-mote' && k.property === prop)
        ?.value ?? 0
    return [n('x'), -n('y')]
  }
  it('attaches particles to the actual planted toe after editing the launch', () => {
    for (const right of [694, 710]) {
      const out = compileCourse(
        {
          ...gap,
          surfaces: [{ ...gap.surfaces[0], right }, gap.surfaces[1]],
          props: [
            {
              id: 'mote',
              origin: { beat: 'spring', at: 'off' },
              keys: [{ frame: 30, x: 3, y: -5 }],
            },
          ],
        },
        detailArt,
      )
      expect(propXY(out, 30)[0]).toBeCloseTo(right - 12 + 3)
      expect(propXY(out, 30)[1]).toBeCloseTo(335)
    }
    expect(() =>
      compileCourse(
        {
          ...gap,
          props: [
            {
              id: 'mote',
              origin: { beat: 'spring', at: 'off', foot: 'fore' },
              keys: [{ frame: 30, x: 0, y: 0 }],
            },
          ],
        },
        detailArt,
      ),
    ).toThrow(/support/)
  })
  it('lands a prop on a head in local space and releases back to its path', () => {
    const out = compileCourse(
      {
        ...study,
        body: { head: 1.2 },
        props: [
          {
            id: 'mote',
            perch: { point: [10, 3], start: 25, end: 32, blend: 4 },
            keys: [{ frame: 0, x: 100, y: 70 }],
          },
        ],
      },
      detailArt,
    )
    for (let i = 25; i <= 32; i++) {
      const { origin, head, angle } = out.rows[i]!,
        theta = (angle * Math.PI) / 180
      const [x, y] = propXY(out, i)
      expect(x).toBeCloseTo(
        origin[0] +
          head[0] +
          1.2 * (10 * Math.cos(theta) - 3 * Math.sin(theta)),
      )
      expect(y).toBeCloseTo(
        origin[1] +
          head[1] +
          1.2 * (10 * Math.sin(theta) + 3 * Math.cos(theta)),
      )
    }
    expect(propXY(out, 21)).toEqual([100, 70])
    expect(propXY(out, 36)).toEqual([100, 70])
  })
  it('keeps boats on their painted depth plane and skips fully hidden shots', () => {
    const keys = [
      { frame: 0, x: 36, y: 18, opacity: 0 },
      { frame: 43, x: 36, y: 18, opacity: 0 },
      { frame: 45, x: 36, y: 18 },
    ]
    const out = compileCourse(
      { ...step, props: [{ id: 'mote', layer: 'mid', keys }] },
      detailArt,
    )
    expect(
      out.film.projects['course-wide']!.motion.tracks.some(
        (k) => k.target === 'course-prop-mote',
      ),
    ).toBe(false)
    for (const i of [44, 45, 72]) {
      const c = out.cameras[i]!
      expect(propXY(out, i)[0]).toBeCloseTo(36 + 0.44 * c.x)
      expect(propXY(out, i)[1]).toBeCloseTo(18 + 0.44 * c.y)
    }
    expect(() =>
      parseCourse({
        ...step,
        props: [
          { id: 'mote', layer: 'mid', keys, origin: { beat: 'up', at: 'off' } },
        ],
      }),
    ).toThrow(/attached/)
  })
})

describe('cloth and flexible markings', () => {
  const ribbon = { fill: '#aa2255', edge: '#e65642' }
  it('uses the same neck pin across cuts and checkpoint boundaries', () => {
    const p = parseCourse({
      ...study,
      body: { ribbon },
      beats: [{ id: 'wait', kind: 'hold', until: 503 }],
      shots: [study.shots[0], { id: 'tighter', frame: 250, width: 452 }],
    })
    const rows = poseCourse(p)
    const same = poseCourse({ ...p, shots: p.shots.slice(0, 1) })
    for (const f of [1, 249, 250, 251, 499, 500, 501]) {
      const r = rows[f]!,
        cord = r.ribbon!
      expect(cord[0]![0]).toBeCloseTo(r.shoulder[0] + 2)
      expect(cord[0]![1]).toBeCloseTo(r.shoulder[1] - 16)
      expect(cord).toEqual(same[f]!.ribbon)
      for (let i = 1; i < cord.length; i++) {
        const dx = cord[i]![0] - cord[i - 1]![0],
          dy = cord[i]![1] - cord[i - 1]![1]
        expect(Math.hypot(dx, dy)).toBeGreaterThan(9)
        expect(Math.hypot(dx, dy)).toBeLessThan(17)
      }
      const [x, y] = rows[f - 1]!.ribbon!.at(-1)!
      expect(Math.hypot(cord.at(-1)![0] - x, cord.at(-1)![1] - y)).toBeLessThan(
        6,
      )
    }
  })
  it('warps the authored paint and fails on unsupported brush paths', () => {
    const stroke =
      '<path fill="#bebeff" d="M0 0C23 -12 79 -3 100 1Q43 12 0 4Z"/>'
    const art = (path: string) =>
      studyArt.replace(
        '</svg>',
        `<g id="ribbon">${path}</g><g id="tail">${stroke}</g></svg>`,
      )
    const p = { ...study, body: { ribbon } }
    const out = compileCourse(p, art(stroke))
    const source = out.film.projects['course-profile']!.source.text
    expect(source.match(/fill="#bebeff"/g)!.length).toBe(2 + 84 * 2)
    expect(source).not.toMatch(/NaN|Infinity/)
    for (const bad of [
      stroke.replace('C23', 'c23'),
      stroke.replace('C23', 'C2300'),
      stroke.replace('fill=', 'stroke="#000" fill='),
      stroke.replace('#bebeff', 'red'),
    ])
      expect(() => compileCourse(p, art(bad))).toThrow()
    expect(() => compileCourse(study, art(stroke))).toThrow(/ribbon/)
  })
})

describe('regressions from rendered review', () => {
  it('extends the arriving foreleg, then loads the shoulder while the hock trails', () => {
    for (const landing of [41, 45, 48]) {
      const p = retimeLanding(gap, 'spring', landing)
      const rows = poseCourse(p),
        at = rows[landing]!,
        lead = at.legs.fore
      const length = Math.hypot(
        lead.ankle[0] - lead.root[0],
        lead.ankle[1] - lead.root[1],
      )
      expect(length).toBeGreaterThan(0.97 * (26 + 29))
      expect(lead.error).toBeLessThan(0.001)
      expect(at.hip[0] - at.legs.rear.pad[0]).toBeGreaterThan(36)
      expect(rows[landing + 2]!.shoulder[1] - at.shoulder[1]).toBeGreaterThan(
        14,
      )
    }
  })
  it('releases a front pad on a reachable exposure at the limits of the approach', () => {
    for (const [margin, load] of [
      [106, 8],
      [61, 13],
      [108, 18],
    ] as const) {
      const p = parseCourse({
        ...gap,
        gaze: undefined,
        surfaces: [
          { ...gap.surfaces[0], right: 610 + margin },
          gap.surfaces[1],
        ],
        beats: [
          gap.beats[0],
          {
            ...gap.beats[1],
            off: 24 + load,
            land: 38 + load,
            until: 58 + load,
          },
        ],
      })
      const rows = poseCourse(p)
      expect(direct(p, rows).report.peakPinError).toBeLessThan(0.001)
    }
  })
  it('normalizes short colour notation for Film v1', () => {
    expect(
      compileCourse({ ...study, background: '#cde' }, studyArt).film.background,
    ).toBe('#ccddee')
  })
})

describe('integer exposure choices', () => {
  it('keeps pairs staggered across fractional strides without losing the airborne shapes', () => {
    for (let duration = 32; duration <= 80; duration++) {
      const p = parseCourse({
        ...study,
        gaze: undefined,
        surfaces: [{ ...study.surfaces[0]!, right: 2200 }],
        beats: [
          {
            kind: 'run',
            id: 'pass',
            x: 200 + duration * 14,
            until: duration,
            strides: 4,
          },
        ],
      })
      const poses = poseCourse(p)
      const plants = direct(p, poses).report.plants.filter(
        // A rear paw can retain its opening plant into the first stride.
        (k) => k.end > 1 && k.start < duration,
      )
      for (const [near, far] of [
        ['fore', 'farFore'],
        ['rear', 'farRear'],
      ] as const) {
        const front = plants.filter((a) => a.foot === near),
          back = plants.filter((a) => a.foot === far)
        expect(front).toHaveLength(4)
        expect(back).toHaveLength(4)
        for (let k = 0; k < 4; k++) {
          const separation =
            near === 'fore'
              ? back[k]!.start - front[k]!.start
              : front[k]!.start - back[k]!.start
          expect(separation, duration + ' frames · ' + near).toBeGreaterThan(0)
        }
      }
      for (const phase of ['gathered', 'extended']) {
        expect(
          poses.some(
            (r) => r.phase === phase && feet.every((id) => !r.legs[id].support),
          ),
          duration + ' frames · ' + phase,
        ).toBe(true)
      }
    }
  })
})

describe('course editing and framing', () => {
  const pan: CourseInput = {
    ...study,
    beats: [{ kind: 'hold', id: 'look', until: 16 }],
    gaze: undefined,
    shots: [
      {
        id: 'move',
        frame: 0,
        width: 600,
        lock: [200, 296],
        endLock: [242, 282],
      },
      { id: 'cut', frame: 9, width: 600, lock: [68, 285] },
    ],
  }
  it('eases to a second lock and compares the head in both screen spaces', () => {
    const p = parseCourse(pan),
      rows = poseCourse(p)
    const { cameras, report } = direct(p, rows)
    expect(cameras[0]).toMatchObject({ x: 200, y: 296 })
    expect(cameras[4]).toMatchObject({ x: 221, y: 289 })
    expect(cameras[8]).toMatchObject({ x: 242, y: 282 })
    expect(cameras[9]).toMatchObject({ x: 68, y: 285 })
    expect(cameras[1]!.x - 200).toBeLessThan(cameras[4]!.x - cameras[3]!.x)
    const [cut] = report.cuts
    expect(cut).toMatchObject({ id: 'cut', frame: 9, review: true })
    // The resting pose still breathes. Include that motion on both sides.
    const screenX = (rows[9]!.head[0] - rows[8]!.head[0]) / 600
    const screenY = (rows[9]!.head[1] - rows[8]!.head[1]) / ((600 * 540) / 960)
    expect(cut!.dx).toBeCloseTo(screenX + 174 / 600, 10)
    expect(cut!.dy).toBeCloseTo(screenY - 3 / ((600 * 540) / 960), 10)
    expect(
      report.notes.some(
        (n) => n.frame === 9 && n.issue.includes('Head shifts'),
      ),
    ).toBe(true)
    const matched = parseCourse({
      ...pan,
      shots: [pan.shots[0]!, { ...pan.shots[1]!, lock: [242, 282] }],
    })
    const [same] = direct(matched, rows).report.cuts
    expect(same!.review).toBe(false)
    expect(same!.dx).toBeCloseTo(screenX, 10)
    expect(same!.dy).toBeCloseTo(screenY, 10)
  })
  it('rejects an end lock without a complete interval and a matching start', () => {
    expect(() =>
      parseCourse({ ...pan, shots: [{ ...pan.shots[0]!, lock: undefined }] }),
    ).toThrow(/needs a lock/)
    expect(() =>
      parseCourse({
        ...pan,
        shots: [pan.shots[0]!, { ...pan.shots[1]!, frame: 1 }],
      }),
    ).toThrow(/at least two frames/)
  })
  it('shortens rear markings without changing a pose or a plant', () => {
    const take = (fraction: number | undefined) => {
      const plan = parseCourse({
        ...pan,
        body: { socks: '#aabbcc', hindSockFraction: fraction },
      })
      return compileCourse(plan, studyArt)
    }
    const high = take(undefined),
      short = take(0.34),
      toe = take(0)
    expect(short.rows).toEqual(high.rows)
    expect(short.report.plants).toEqual(toe.report.plants)
    const source = (t: ReturnType<typeof take>) =>
      t.film.projects[t.film.shots[0]!.project]!.source
    expect(source(short)).not.toEqual(source(high))
    expect(source(short)).not.toEqual(source(toe))
    expect(() => take(1.1)).toThrow()
  })
})
