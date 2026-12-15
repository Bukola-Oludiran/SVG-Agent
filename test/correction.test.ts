import { describe, it, expect } from 'vitest'
import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/core'
import { fingerprint } from '../src/film/continuity/schema'
import {
  correctFilm,
  replayCorrections,
  findings,
  validatePlan,
  scope,
  type Driver,
} from '../src/film/correction'
import { correctionLibrary } from '../examples/illustration/phase-6/correction'

const camera = [{ frame: 0, x: 80, y: 50, scale: 1 }]
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><g id="hand"><circle id="stud" r="20"/></g></svg>'
const film = parseFilm({
  version: 1,
  id: 'test',
  title: 'Boundary test',
  fps: 24,
  width: 160,
  height: 100,
  background: '#211111',
  projects: {
    a: {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg, anchors: {} },
      motion: {
        ...emptyMotion(),
        tracks: [
          {
            id: 'drift',
            target: 'hand',
            property: 'x',
            keys: [
              { time: 0, value: 0, ease: 'hold' },
              { time: 2 / 24, value: 8, ease: 'hold' },
              { time: 4 / 24, value: 0, ease: 'hold' },
            ],
          },
        ],
      },
    },
  },
  shots: [{ id: 'test', project: 'a', camera, durationFrames: 6 }],
})
const plan = validatePlan(film, {
  version: 1,
  film: 'test',
  targets: [
    {
      id: 'wrist',
      project: 'a',
      source: 'hand',
      shot: 'test',
      range: [2, 4],
      camera: fingerprint(camera),
      crop: [0, 0, 80, 90],
      detector: { kind: 'jump', point: [0, 0] },
      limit: 1,
      fix: { key: 1, track: 'drift', values: [3, 0] },
      effect: 'Restore wrist',
    },
  ],
})
const driver: Driver = {
  async scan(input, p) {
    const drift = input.projects.a!.motion.tracks[0]!.keys[1]!.value
    return p.targets.flatMap((t) =>
      [2, 3].map((frame) => ({
        id: t.id,
        frame,
        image: 'frame-' + frame,
        value: t.id === 'wrist' ? drift : 8 - drift,
      })),
    )
  },
  async compare(_a, _b, _t, frames) {
    return frames.map((frame) => ({ frame, changed: Number(frame === 2 || frame === 3), protected: 0 }))
  },
}
describe('scoped visual correction', () => {
  it('tries a copy, keeps the failed proposal, verifies adjacent frames and reverses exactly', async () => {
    const hash = fingerprint(film)
    const { recipe, film: accepted, report } = await correctFilm(film, plan, driver)
    expect(fingerprint(film)).toBe(hash)
    expect(report.attempts.map((a) => a.reasons)).toEqual([['unresolved'], []])
    expect(report.attempts[1]!.frames).toEqual([1, 2, 3, 4])
    expect(recipe.steps).toHaveLength(1)
    expect(replayCorrections(film, recipe)).toEqual(accepted)
    expect(replayCorrections(accepted, recipe, true)).toEqual(film)
    expect(() => replayCorrections(accepted, recipe)).toThrow(/Stale/)
    expect(() => replayCorrections(film, { ...recipe, result: hash })).toThrow(/result mismatch/)
  })
  it('escalates after two attempts, never accepts a protected pixel or a new failure', async () => {
    const result = await correctFilm(film, plan, {
      ...driver,
      async compare(...args) {
        return (await driver.compare(...args)).map((v) => ({ ...v, protected: v.changed }))
      },
    })
    expect(result.report.attempts).toHaveLength(2)
    expect(result.report.needsReview).toEqual(['wrist'])
    expect(result.report.attempts[1]!.reasons).toContain('protected-pixels')
    expect(result.film).toEqual(film)
    const second = { ...plan.targets[0]!, id: 'other', fix: undefined }
    const rejected = await correctFilm(film, { ...plan, targets: [...plan.targets, second] }, driver)
    expect(rejected.report.attempts[1]!.reasons).toContain('new-or-worse')
    expect(rejected.recipe.steps).toHaveLength(0)
  })
  it('protects a nested dependency and detects a channel change leaking into the next shot', async () => {
    const p = { ...plan, protectedIds: ['stud'] }
    expect((await correctFilm(film, p, driver)).report.attempts[0]!.reasons).toContain('outside-dependencies')
    const extended = parseFilm({ ...film, shots: [...film.shots, { ...film.shots[0], id: 'reused' }] })
    const next = structuredClone(extended)
    next.projects.a!.motion.tracks[0]!.keys[1]!.value = 0
    expect(scope(extended, next, plan, plan.targets[0]!).reasons).toContain('outside-dependencies')
  })
  it('requires complete evidence and binds each exception to its frame range and camera', async () => {
    const waived = { ...plan, exceptions: [{ check: 'wrist', range: [2, 4], reason: 'Planned jump' }] }
    const { report } = await correctFilm(film, waived, driver)
    expect(report.initial.waived).toHaveLength(2)
    expect(report.attempts).toEqual([])
    const rows = await driver.scan(film, plan, [2, 3])
    expect(() => findings(plan, rows.slice(1))).toThrow(/Incomplete/)
    expect(() => findings(plan, [...rows, ...rows])).toThrow(/Duplicate/)
    expect(() =>
      validatePlan(film, { ...plan, exceptions: [{ check: 'wrist', range: [1, 4], reason: 'Too wide' }] }),
    ).toThrow(/Exception/)
    const move = structuredClone(film)
    move.shots[0]!.camera[0]!.x++
    expect(() => validatePlan(move, plan)).toThrow(/camera/)
    await expect(
      correctFilm(film, plan, {
        ...driver,
        async compare() {
          return []
        },
      }),
    ).rejects.toThrow(/pixel verification/)
  })
  it('restores the night emitter recipe, depth order and sequence clock without changing exposures or speech', async () => {
    const { clean, faulty, plan } = correctionLibrary()
    const snow = plan.targets.find((t) => t.id === 'snow')!
    const r = await correctFilm(
      faulty,
      { ...plan, targets: [snow] },
      {
        ...driver,
        async scan(film) {
          const active = film.shots[1]!.particles!.emitters.some((e) => e.id === 'snow')
          return Array.from({ length: 22 }, (_, i) => ({
            id: 'snow',
            frame: i + 40,
            image: 'fixture',
            value: Number(!active),
          }))
        },
        async compare(_a, _b, _t, frames) {
          return frames.map((frame) => ({ frame, changed: Number(frame >= 40 && frame < 62), protected: 0 }))
        },
      },
    )
    expect(r.film.shots).toEqual(clean.shots)
    expect(r.film.audio).toEqual(faulty.audio)
    expect(r.film.projects).toEqual(faulty.projects)
    expect(r.recipe.steps[0]!.weather.map((s) => s.shot)).toEqual(['night'])
    expect(r.report.attempts[0]!.frames).toHaveLength(72)
    expect(replayCorrections(r.film, r.recipe, true)).toEqual(faulty)
  }, 15000)
})
