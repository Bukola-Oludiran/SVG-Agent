import { describe, it, expect } from 'vitest'
import {
  particleSchema,
  sampleParticles,
  particleReport,
  particleLimit,
} from '../src/film/particles'
import recipe from '../examples/particles/passage.json'
import { parseFilm } from '../src/film/core'
import { portableFilm } from '../src/film/revisions'
import { emptyMotion } from '../src/motion/core'

const view = { width: 1920, height: 1080, fps: 24 }
const camera = { x: 960, y: 540, scale: 1 }
const plan = particleSchema.parse(recipe)
const at = (frame: number) => sampleParticles(plan, view, camera, frame)
const single = (patch: Record<string, unknown> = {}) =>
  particleSchema.parse({
    version: 1,
    emitters: [
      {
        ...recipe.emitters[0],
        count: 1,
        kind: 'petal',
        origin: [960, 540],
        spread: [0, 0],
        velocity: [0, 0],
        wind: [0, 0],
        birth: [0, 1],
        size: [12, 12],
        lifetime: 24,
        ...patch,
      },
    ],
  })
describe('film atmosphere', () => {
  it('computes all 500 slots independently of seek order and render history', () => {
    const frames = Array.from({ length: 384 }, (_, i) => i)
    const digest = (f: number) =>
      JSON.stringify(
        at(f).particles.map((p) => [p.id, p.x, p.y, p.angle, p.opacity]),
      )
    const reference = frames.map(digest)
    let seed = 435
    for (let i = 0; i < 64; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const f = seed % 384
      expect(digest(f)).toBe(reference[f])
    }
    for (const f of frames.reverse()) {
      expect(digest(f)).toBe(reference[f])
      expect(at(f).report.active).toBe(500)
    }
  })
  it('continues the same generations across cuts and fades in shot time', () => {
    const offset = 264
    const next = particleSchema.parse({
      ...plan,
      frameOffset: offset,
      fadeOut: [102, 143],
    })
    for (const quality of ['final', 'preview', 'reduced'] as const) {
      for (const f of [102, 0, 1, 73, 0]) {
        expect(sampleParticles(next, view, camera, f, quality)).toEqual(
          sampleParticles(plan, view, camera, f + offset, quality),
        )
      }
    }
    const frame = 119
    const reference = at(frame + offset).particles
    const faded = sampleParticles(next, view, camera, frame).particles
    expect(faded.length).toBeGreaterThan(0)
    expect(faded.map((p) => p.id)).toEqual(reference.map((p) => p.id))
    const factor = (1 + Math.cos((Math.PI * (frame - 102)) / 41)) / 2
    faded.forEach((p, i) =>
      expect(p.opacity).toBeCloseTo(reference[i]!.opacity * factor, 10),
    )
    expect(sampleParticles(next, view, camera, 143).report.visible).toBe(0)
    expect(sampleParticles(next, view, camera, 144).particles).toEqual([])
    for (const patch of [
      { frameOffset: -1 },
      { frameOffset: 1.5 },
      { fadeOut: [-1, 2] },
      { fadeOut: [3, 3] },
      { fadeOut: [5, 2] },
    ])
      expect(() => particleSchema.parse({ ...plan, ...patch })).toThrow()
  })
  it('keeps preview particles exactly on final trajectories', () => {
    const full = at(65)
    const draft = sampleParticles(plan, view, camera, 65, 'preview')
    expect(draft.report).toMatchObject({
      limit: 150,
      active: 150,
      reasons: ['preview-density'],
    })
    expect(draft.particles.length).toBeGreaterThan(0)
    const index = new Map(full.particles.map((p) => [p.id, p]))
    for (const p of draft.particles) expect(p).toEqual(index.get(p.id))
    expect(at(65)).toEqual(full)
  })
  it('evaluates birth, last visible frame and death on a half-open clock', () => {
    const sample = (f: number) =>
      sampleParticles(single({ birth: [8, 9] }), view, camera, f).particles
        .length
    expect([7, 8, 31, 32, 40].map(sample)).toEqual([0, 1, 1, 0, 0])
    expect(() => at(-1)).toThrow()
    expect(() => at(1.5)).toThrow()
  })
  it('adds wind in pixels per second and uses depth for camera projection', () => {
    const state = (depth: number, wind = 0) =>
      sampleParticles(
        single({ wind: [wind, 0], depth }),
        view,
        { x: 990, y: 540, scale: 2 },
        12,
      ).particles[0]!
    expect(state(0, 120).x - state(0).x).toBeCloseTo(60)
    expect(state(1).x).toBeCloseTo(960 + (state(0).x - 990) * 2)
    expect(state(1).size).toBe(24)
  })
  it('culls invisible particles but keeps petals overlapping the frame', () => {
    const sample = (x: number) =>
      sampleParticles(single({ origin: [x, 100] }), view, camera, 0).report
    expect(sample(-5)).toMatchObject({ visible: 1, culled: 0 })
    expect(sample(-100)).toMatchObject({ visible: 0, active: 1, culled: 1 })
  })
  it('switches off decoration without mutating the plan', () => {
    for (const density of [0, 1]) {
      const result = sampleParticles(
        { ...plan, density },
        view,
        camera,
        0,
        density === 0 ? 'final' : 'reduced',
      )
      expect(result.particles).toEqual([])
      expect(result.report.reasons).toEqual(density ? ['reduced-motion'] : [])
    }
    expect(at(0).particles.length).toBeGreaterThan(0)
  })
  it('bounds work before creating particles and reports both reductions', () => {
    const heavy = single({ count: 1000000 })
    const result = sampleParticles(heavy, view, camera, 0)
    expect(result.particles.length).toBe(particleLimit)
    expect(result.report.reasons).toEqual(['active-cap'])
    expect(particleReport(heavy, 'preview').reasons).toEqual([
      'active-cap',
      'preview-density',
    ])
    expect(particleReport({ ...heavy, maxActive: 0 }).limit).toBe(0)
    expect(
      particleSchema.safeParse({ ...heavy, maxActive: particleLimit + 1 })
        .success,
    ).toBe(false)
  })
  it('rejects duplicate IDs and malformed input', () => {
    for (const patch of [
      { lifetime: 0 },
      { count: -1 },
      { birth: [5, 5] },
      { depth: 2 },
      { seed: -1 },
      { velocity: [NaN, 0] },
      { size: [5, 1] },
      { color: 'red' },
      { kind: 'unknown' },
    ])
      expect(() => single(patch)).toThrow()
    expect(() =>
      particleSchema.parse({
        ...plan,
        emitters: [...plan.emitters, plan.emitters[0]],
      }),
    ).toThrow()
  })
  it('keeps the shot recipe through JSON, and omits the extension for old readers', () => {
    const source =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"/>'
    const film = parseFilm({
      version: 1,
      id: 'test',
      title: 'mist',
      ...view,
      background: '#143653',
      projects: {
        p: {
          version: 1,
          source: { kind: 'svg', text: source },
          asset: { kind: 'svg', source },
          motion: emptyMotion(),
        },
      },
      shots: [
        {
          id: 'a',
          project: 'p',
          durationFrames: 24,
          camera: [{ ...camera, frame: 0 }],
          particles: recipe,
        },
      ],
    })
    expect(
      parseFilm(JSON.parse(JSON.stringify(film))).shots[0]!.particles,
    ).toEqual(plan)
    expect(portableFilm(film).shots[0]!.particles).toBeUndefined()
    expect(film.shots[0]!.particles).toEqual(plan)
  })
})
