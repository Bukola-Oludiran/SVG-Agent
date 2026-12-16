import { Resvg } from '@resvg/resvg-js'
import { createHash } from 'node:crypto'
import { inspectSvg } from '../src/project/artwork'
import { defs } from '../scripts/brake/art'
import { it, expect } from 'vitest'
import { checkStack } from '../src/characters/breakdowns'
import { sampleTrack } from '../src/motion/core'
import { courier, production } from '../scripts/hybrid/demo.mts'
import { defaults, soundtrack } from '../scripts/brake/cab.mts'
import { study, review, revise, takes } from '../scripts/brake/scene'
import { faces } from '../scripts/brake/art'
import { contourSpan } from '../src/characters/drawing-interval'

it('rejects incompatible contours, a changed view and a reversed silhouette', () => {
  const plan = defaults()
  plan.intervals[1].views[1] = 'rail'
  expect(() => review(plan)).toThrow(/breakdown/)
  const nodes = faces.cab!.nodes
  const check = (other: typeof nodes) =>
    contourSpan({
      id: 'jaw',
      kind: 'closed',
      keys: [
        { frame: 0, view: 'cab', nodes },
        { frame: 4, view: 'cab', nodes: other },
      ],
    })
  expect(() => check(nodes.slice(1))).toThrow(/segment counts/)
  expect(() => check([...nodes].reverse())).toThrow(/winding/)
})
it('keeps approved ink through a retime, rejects stale edits and protects extremes', () => {
  const start = review(defaults())
  const saved = revise(start.plan, start.revision, 36, 'pass', [
    [
      [1, 2],
      [3, 5],
    ],
  ])
  const changed = review({ ...saved.plan, interrupt: 19, cadence: 2 })
  expect(changed.sheet[36]).toEqual(saved.sheet[36])
  expect(() => revise(changed.plan, saved.revision, 37, 'edge', [])).toThrow(
    /Stale/,
  )
  for (const frame of [0, 29, 39, 61, 66, 82, 94, 119])
    expect(() =>
      revise(start.plan, start.revision, frame, 'front', []),
    ).toThrow(/Protected/)
  saved.plan.drawings[0]!.view = 'front'
  expect(() => review(saved.plan)).toThrow(/Unapproved/)
  expect(start.sheet[36]!.view).toBe('bank')
})
it('requires explicit smear end and continuous decisions', () => {
  expect(() =>
    review({ ...defaults(), smear: { start: 62, end: 65 } }),
  ).toThrow(/smear/)
  const p = defaults()
  p.intervals[1].start++
  expect(() => review(p)).toThrow(/boundary/)
})
it('locks the impact, recovers the stripe and preserves speech and gaze on twos', () => {
  const sound = soundtrack()
  // Rasterize the selected character layers. Exclude the moving city and
  // video compression. The peak is a positive control for the comparison.
  function capture(run: ReturnType<typeof study>) {
    const asset = run.film.projects.cab!.asset
    if (asset.kind !== 'svg') throw Error('Expected SVG drawings')
    const { byId } = inspectSvg(asset.source)
    return [61, 66, 82].map((f) => {
      const r = run.rows[f]!
      const art = [r.body, r.drawing, r.arm]
        .map((id) => {
          const drawing = byId.get(id)!
          drawing.setAttribute('opacity', '1')
          return drawing.toString()
        })
        .join('')
      const pixels = new Resvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" stroke-linejoin="round" stroke-linecap="round">' +
          defs +
          art +
          '</svg>',
      ).render().pixels
      return createHash('sha256').update(pixels).digest('hex')
    })
  }
  const trials = takes.map((t) => study(defaults(), t, sound))
  const alternate = study({ ...defaults(), cadence: 2 }, 'intended', sound)
  const images = [...trials, alternate].map(capture)
  expect(new Set(images.map((v) => v[0])).size).toBe(1)
  expect(new Set(images.map((v) => v[1])).size).toBe(3)
  expect(new Set(images.map((v) => v[2])).size).toBe(1)
  const runs = trials.map((t) => t.rows)
  const twos = alternate.rows
  expect(twos[60]!.angle).toBeLessThan(12)
  expect(new Set(runs.map((r) => r[66]!.hx)).size).toBe(3)
  for (const r of [...runs, twos]) {
    expect(r.filter((s) => s.streak).map((s) => s.frame)).toEqual([63, 64])
    expect(r.filter((s) => s.fold).map((s) => s.frame)).toEqual([
      64, 65, 66, 67, 68,
    ])
    expect(r.findIndex((s) => s.angle === 12)).toBe(61)
    expect(r.map((s) => [s.look, s.shape])).toEqual(
      runs[1]!.map((s) => [s.look, s.shape]),
    )
    for (const f of [61, 82]) {
      const p = r[f]!
      expect([p.hx, p.hy, p.tilt, p.grip, p.stripe]).toEqual([
        runs[0]![f]!.hx,
        runs[0]![f]!.hy,
        runs[0]![f]!.tilt,
        runs[0]![f]!.grip,
        runs[0]![f]!.stripe,
      ])
    }
  }
}, 30000)
it('keeps the daylight jacket above hips, thighs and far sleeve on all 216 frames and catches the old swap', () => {
  const { project, turn } = production(courier())
  const tracks = project.motion.tracks.filter(
    (t) => t.property === 'paintOrder' && t.target.startsWith('mira-'),
  )
  function verify(order: string[]) {
    checkStack(
      order,
      'mira-torso',
      [
        'mira-pelvis',
        'mira-near-thigh',
        'mira-far-thigh',
        'mira-far-arm',
        'mira-far-fore',
        'mira-far-hand',
      ],
      ['mira-head', 'mira-near-arm', 'mira-near-fore'],
    )
  }
  expect(turn.frames).toBe(216)
  for (let frame = 0; frame < turn.frames; frame++) {
    const order = tracks
      .map((t) => ({ id: t.target, rank: sampleTrack(t, frame / 24)! }))
      .sort((a, b) => a.rank - b.rank)
      .map((t) => t.id)
    verify(order)
    if (frame === 0) {
      const a = order.indexOf('mira-torso'),
        b = order.indexOf('mira-far-arm')
      order[a] = 'mira-far-arm'
      order[b] = 'mira-torso'
      expect(() => verify(order)).toThrow(/pelvis/)
    }
  }
}, 30000)
