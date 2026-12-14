import { it, describe, expect } from 'vitest'
import { parseFilm } from '../src/film/core'
import {
  reviewSchema,
  context,
  metrics,
  summarize,
  findings,
  waived,
  position,
  type NodePose,
  type Observation,
} from '../src/film/review'
import { judge, revise, verificationFrames } from '../src/film/repair'
import { comparePixels } from '../src/project/pixel-guard'
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><g id="limb"/><g id="socket"/><g id="eye"/></svg>'
const shot = {
  id: 'take',
  project: 'a',
  durationFrames: 9,
  camera: [{ frame: 0, x: 50, y: 25, scale: 1 }],
}
const keys = [0, 0, 0, 3, 6, 3, 0, 0, 0].map((value, i) => ({
  time: i / 10,
  value,
}))
const film = parseFilm({
  version: 1,
  id: 't',
  title: 't',
  fps: 10,
  width: 100,
  height: 50,
  background: '#112244',
  projects: {
    a: {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg },
      motion: {
        version: 1,
        tracks: [{ id: 'slide', target: 'limb', property: 'x', keys }],
      },
    },
  },
  shots: [shot],
})
const check = {
  id: 'join',
  target: 'limb',
  anchor: 'socket',
  kind: 'separation',
  point: [0, 0],
  anchorPoint: [0, 0],
  threshold: 1,
}
const base = {
  version: 1,
  shot: 'take',
  checks: [check],
  protect: ['eye'],
  lockedFrames: [0, 8],
}
const plan = reviewSchema.parse(base)
const node = (x: number): NodePose => ({
  x,
  y: 20,
  width: 6,
  height: 6,
  visible: true,
  matrix: [1, 0, 0, 1, x, 20],
  documentUnits: false,
})
const poses: Observation[] = keys.map(({ value }, frame) => ({
  frame,
  nodes: { eye: node(74), limb: node(25 + value), socket: node(25) },
}))
const measures = metrics(film, plan, poses)
const issue = findings(film, plan, poses, measures)[0]!
const clean = measures.map((m) => ({ ...m, value: 0 }))
const pixels = { changedPixels: 20, protectedChanges: 0 }

describe('bounded film review', () => {
  it('excludes free travel after release from the contact summary', () => {
    const holding = reviewSchema.parse({
      ...base,
      checks: [{ ...check, range: [0, 3] }],
    })
    expect(summarize(holding, poses, film.fps).joints[0]).toMatchObject({
      range: [0, 3],
      checkedFrames: 3,
      maxGapPx: 0,
    })
    expect(summarize(plan, poses, film.fps).joints[0]!.maxGapPx).toBe(6)
  })
  it('groups contiguous failures into one finding and targets a single key', () => {
    expect(issue).toMatchObject({
      targets: ['limb', 'socket'],
      range: [3, 6],
      worstFrame: 4,
      measured: 6,
      unit: 'px',
    })
    expect(issue.proposal.edits).toEqual([
      {
        project: 'a',
        track: 'slide',
        key: 4,
        field: 'value',
        before: 6,
        after: 0,
      },
    ])
    expect(
      position({ ...node(3), matrix: [0, 2, -1, 0, 3, 5] }, [4, 8]),
    ).toEqual({ x: -5, y: 13 })
  })
  it('scopes exceptions to one check, one target and a half-open interval', () => {
    const p = reviewSchema.parse({
      ...base,
      checks: [check, { ...check, kind: 'attachment', id: 'grip' }],
      exceptions: [
        { check: 'join', target: 'limb', range: [4, 5], reason: 'occlusion' },
      ],
    })
    const data = metrics(film, p, poses)
    expect(findings(film, p, poses, data).map((f) => f.range)).toEqual([
      [3, 4],
      [5, 6],
      [3, 6],
    ])
    expect(data.filter((m) => waived(p, m))).toHaveLength(1)
    p.exceptions[0]!.target = 'eye'
    expect(() => context(film, p)).toThrow(/Exception/)
  })
  it('requires valid intervals, IDs and frame locks', () => {
    expect(() => context(film, { ...plan, lockedFrames: [9] })).toThrow(
      /outside/,
    )
    expect(() =>
      context(film, { ...plan, checks: [...plan.checks, ...plan.checks] }),
    ).toThrow(/Duplicate/)
    expect(() => metrics(film, plan, poses.slice(1))).toThrow(/Incomplete/)
    expect(() =>
      reviewSchema.parse({ ...base, checks: [{ ...check, range: [3, 3] }] }),
    ).toThrow()
  })
  it('requires a unique timing peak and moves it to the expected frame', () => {
    const timing = reviewSchema.parse({
      ...base,
      checks: [
        {
          kind: 'timing',
          id: 'beat',
          target: 'limb',
          track: 'slide',
          peak: 'max',
          frame: 3,
          threshold: 0,
        },
      ],
    })
    const f = findings(film, timing, poses, metrics(film, timing, poses))[0]!
    expect(f.measured).toBe(1)
    expect(f.proposal.edits).toHaveLength(0) // would collide with the adjacent key
    const sparse = structuredClone(film)
    sparse.projects.a!.motion.tracks[0]!.keys = keys.filter(
      (_, i) => i % 4 === 0,
    )
    const hit = findings(
      sparse,
      timing,
      poses,
      metrics(sparse, timing, poses),
    )[0]!
    const next = revise(sparse, hit.proposal.edits)
    expect(metrics(next, timing, poses)[0]!.value).toBe(0)
  })
  it('preserves the input and rejects stale revisions', () => {
    const next = revise(film, issue.proposal.edits)
    expect(verificationFrames(film, next, plan, issue)).toEqual([
      0, 2, 3, 4, 5, 6, 8,
    ])
    expect(revise(next, issue.proposal.edits, true)).toEqual(film)
    expect(() => revise(next, issue.proposal.edits)).toThrow(/Stale/)
  })
  it('rejects moved protected targets, changed pixels, no-op repairs and broken undo', () => {
    const shifted = structuredClone(poses)
    shifted[2]!.nodes.eye = node(81)
    const result = judge(
      plan,
      issue,
      measures,
      clean,
      poses,
      shifted,
      { ...pixels, protectedChanges: 1 },
      false,
    )
    expect(result.reasons).toEqual([
      'undo-mismatch',
      'protected-target',
      'protected-pixels',
    ])
    expect(
      judge(
        plan,
        issue,
        measures,
        clean,
        poses,
        poses,
        { ...pixels, changedPixels: 0 },
        true,
      ).accepted,
    ).toBe(false)
    expect(
      judge(plan, issue, measures, clean, poses, poses, pixels, true).accepted,
    ).toBe(true)
  })
  it('blocks new failures and worsening, retries only a partial improvement', () => {
    const test = (i: number, value: number) =>
      judge(
        plan,
        issue,
        measures,
        clean.map((m, j) => (j === i ? { ...m, value } : m)),
        poses,
        poses,
        pixels,
        true,
      )
    expect(test(2, 3).reasons).toContain('new-failure')
    expect(test(4, 9).reasons).toContain('worse-measurement')
    expect(test(4, 2)).toMatchObject({ retry: true, accepted: false })
    expect(test(4, 6).retry).toBe(false)
  })
  it('leaves locked, shared, hidden and over-budget edits for human review', () => {
    const hidden = structuredClone(poses)
    hidden[4]!.nodes.limb!.visible = false
    const shared = parseFilm({ ...film, shots: [shot, { ...shot, id: 'two' }] })
    for (const f of [
      findings(film, { ...plan, lockedFrames: [4] }, poses, measures),
      findings(film, { ...plan, maxShiftPx: 2 }, poses, measures),
      findings(shared, plan, poses, measures),
      findings(film, plan, hidden, metrics(film, plan, hidden)),
    ])
      expect(f[0]!.proposal.edits.length).toBe(0)
  })
  it('counts alpha changes inside protected masks', () => {
    expect(
      comparePixels(
        new Uint8Array(8),
        new Uint8Array([0, 0, 0, 1, 1, 0, 0, 0]),
        (i) => i === 0,
      ),
    ).toEqual({ changedPixels: 2, protectedChanges: 1 })
  })
})
