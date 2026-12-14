import { describe, it, expect } from 'vitest'
import {
  compileTransitions,
  evaluateTransition,
} from '../src/film/transitions/plan'
import { mediaHash, mixSound } from '../src/film/audio'
import { toWav } from '../scripts/film-audio.mjs'
import { sampleParticles, particleSchema } from '../src/film/particles'
import air from '../examples/particles/passage.json'
import film from '../examples/transitions/lens.film.json'
import plan from '../examples/transitions/lens.transitions.json'

const boundary = plan.transitions[0]!
const change = (patch: Record<string, unknown>) => ({
  ...plan,
  transitions: [{ ...boundary, ...patch }],
})
const overlap = { timing: 'overlap', handles: { head: 0, tail: 0 } }

describe('two-shot timeline', () => {
  it('covers every frame, including endpoints, with two independent source clocks', () => {
    for (const fixed of [false, true]) {
      const p = compileTransitions(film, fixed ? plan : change(overlap))
      expect(p.length).toBe(fixed ? 96 : 84)
      const start = fixed ? 42 : 36
      expect(p.windows[0]).toMatchObject({
        start,
        end: start + 12,
        cut: start + 6,
      })
      const original = Array.from({ length: p.length }, (_, i) =>
        evaluateTransition(p, i),
      )
      for (let f = p.length - 1; f >= 0; f--) {
        const s = evaluateTransition(p, f)
        expect(s).toEqual(original[f])
        expect(s.branches.length).toBe(f >= start && f < start + 12 ? 2 : 1)
        expect(evaluateTransition(p, f, true).branches).toHaveLength(1)
      }
      expect(original[start]!.mix).toBe(0)
      expect(original[start + 11]!.mix).toBe(1)
      expect(original[start]!.branches.map((b) => b.motionTime)).toEqual([
        start / 24,
        fixed ? 0 : 6 / 24,
      ])
      expect(original[start + 5]!.owner).toBe('red')
      expect(original[start + 6]!.owner).toBe('blue')
    }
  })
  it('holds camera endpoints on handles and separates ownership from visibility', () => {
    const input = structuredClone(film)
    input.shots[0]!.camera.push({ frame: 47, x: 207, y: 90, scale: 1 })
    input.shots[1]!.camera.push({ frame: 47, x: 113, y: 90, scale: 1 })
    const p = compileTransitions(input, change({ ownership: 'outgoing' }))
    expect(evaluateTransition(p, 42).branches.map((b) => b.camera.x)).toEqual([
      202, 160,
    ])
    expect(evaluateTransition(p, 53).branches.map((b) => b.camera.x)).toEqual([
      207, 155,
    ])
    expect(evaluateTransition(p, 53).owner).toBe('red')
  })
  it('rejects missing handles, ambiguous windows and invalid masks', () => {
    for (const delta of [
      { handles: { head: 7, tail: 5 } },
      { handles: { head: 5, tail: 5 } },
      { frames: 30, handles: { head: 5, tail: 25 } },
      { timing: undefined },
      { mask: undefined },
      { mask: { ...boundary.mask, contours: [[[0, 0]]] } },
      { kind: 'match' },
      { outgoing: 'bad' },
    ]) {
      expect(() => compileTransitions(film, change(delta))).toThrow()
    }
    const w = { ...boundary, ...overlap, frames: 25 }
    expect(() =>
      compileTransitions(
        { ...film, shots: [...film.shots, { ...film.shots[0], id: 'third' }] },
        {
          ...plan,
          transitions: [w, { ...w, outgoing: 'blue', incoming: 'third' }],
        },
      ),
    ).toThrow('third scene')
    expect(() =>
      compileTransitions(film, { ...plan, compiler: 'unknown' }),
    ).toThrow()
    expect(() =>
      compileTransitions(film, { ...plan, transitions: [boundary, boundary] }),
    ).toThrow('duplicate')
  })
  it('continues the same field across a cut without resetting births', () => {
    const weather = (end: number) =>
      particleSchema.parse({
        version: 1,
        emitters: [
          {
            ...air.emitters[0],
            origin: [160, 90],
            spread: [80, 60],
            birth: [-24, end],
            lifetime: 24,
          },
        ],
      })
    const input = {
      ...film,
      shots: [{ ...film.shots[0], particles: weather(48) }, film.shots[1]],
    }
    const p = compileTransitions(input, change({ weather: 'carry' }))
    const reference = weather(96)
    for (const f of [95, 53, 40, 47, 48, 49, 54, 79, 92]) {
      const { index, frame, camera } = evaluateTransition(p, f).weather
      const a = sampleParticles(p.layers[index]!, film, camera, frame).particles
      expect(a.length).toBeGreaterThan(0)
      expect(a).toEqual(sampleParticles(reference, film, camera, f).particles)
    }
    expect(input.shots[0]).toMatchObject({ particles: weather(48) })
  })
})
const samples = 96000,
  sampleRate = 48000
const data = new Float32Array(samples).fill(0.25)
const buf = toWav({ left: data, right: data, report: { samples, sampleRate } })
const hash = mediaHash(buf)
const clip = { id: 'bell', source: 'tone', cue: 'strike' }
const audio = {
  version: 1,
  sampleRate,
  media: [{ hash, wav: buf.toString('base64') }],
  sources: [{ id: 'tone', hash, terms: 'test' }],
  cues: [{ id: 'strike', shot: 'blue', frame: 0 }],
  clips: [clip],
}
describe('shared soundtrack', () => {
  it('carries one protected attack at exactly the right sample', () => {
    const locked = change({ protectedCues: ['strike'] })
    const p = compileTransitions({ ...film, audio }, locked)
    const sound = mixSound(p.film, p.film.audio!, p.timing)
    expect(sound.left[95999]).toBe(0)
    expect(sound.left[96000]).toBe(0.25)
    expect(sound.report.samples).toBe(192000)
    expect(p.sheet.cues[0]).toMatchObject({ sample: 96000, protected: true })
    expect(() =>
      compileTransitions(
        { ...film, audio },
        change({ ...overlap, protectedCues: ['strike'] }),
      ),
    ).toThrow('shifted')
    expect(() =>
      compileTransitions(
        {
          ...film,
          audio: { ...audio, clips: [clip, { ...clip, id: 'repeat' }] },
        },
        locked,
      ),
    ).toThrow('Duplicate attack')
    const moved = compileTransitions({ ...film, audio }, change(overlap))
    expect(moved.sheet.cues[0]!.sample).toBe(72000)
  })
  it('mixes a sample-linear crossfade once on a single clock', () => {
    const edit = change({
      audio: { mode: 'crossfade', out: 'left', in: 'right' },
    })
    const p = compileTransitions(
      {
        ...film,
        audio: {
          ...audio,
          cues: [{ id: 'strike', frame: 32 }],
          clips: [
            { ...clip, id: 'left', pan: -1 },
            { ...clip, id: 'right', pan: 1 },
          ],
        },
      },
      edit,
    )
    const mix = mixSound(p.film, p.film.audio!, p.timing)
    expect(p.sheet.fades[0]).toMatchObject({ start: 84000, end: 108000 })
    for (const s of [83000, 84000, 89000, 96000, 107999, 109000]) {
      const x = Math.max(0, Math.min(1, (s - 84000) / 23999))
      expect(mix.left[s]).toBeCloseTo(0.25 * (1 - x), 4)
      expect(mix.right[s]).toBeCloseTo(0.25 * x, 4)
    }
    expect(() => compileTransitions({ ...film, audio }, edit)).toThrow(
      'span crossfade',
    )
  })
})
