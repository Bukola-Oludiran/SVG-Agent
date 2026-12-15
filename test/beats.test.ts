import { describe, it, expect } from 'vitest'
import { fixture } from './beat-fixture'
import { reviewBeats, bakeBeats, resolveBeats } from '../src/film/beats'
import { analyzePrinciples } from '../src/motion/principles'
import { sampleTrack } from '../src/motion/core'
import { evaluateFilm, type FilmProject } from '../src/film/core'
const motion = (f: FilmProject) => f.projects.pair!.motion
function value(f: FilmProject, n: number) {
  const r = evaluateFilm(f, n)
  return sampleTrack(f.projects[r.projectId]!.motion.tracks[1]!, r.motionTime)
}
describe('Directed beats', () => {
  it('combines shot, project, speaker and camera context without altering raw analysis', () => {
    const { film, sheet } = fixture()
    const before = analyzePrinciples(motion(film))
    const result = reviewBeats(film, sheet)
    expect(result.raw.pair).toEqual(before)
    expect(before.holds.length).toBeGreaterThan(0)
    expect(result.findings[0]).toMatchObject({
      status: 'explained',
      observed: 43,
      camera: 'moving',
      audio: 'unavailable',
      voice: 'annotated',
      lines: [{ speaker: 'speaker' }],
    })
    expect(result.timeline[1]!.warnings.length).toBeGreaterThan(0)
    expect(result.timeline[0]!.warnings).toEqual([])
  })
  it('does not hide a missing hand release behind a valid jaw hold', () => {
    const { film, sheet } = fixture()
    sheet.holds[0]!.channels.push({ track: 'wave', tolerance: 0.1, delta: 5 })
    const r = reviewBeats(film, sheet)
    expect(r.findings.map((c) => c.status)).toEqual([
      'explained',
      'missing-release',
    ])
    expect(r.ok).toBe(false)
  })
  it('separates late, absent, broken and wrong actor cases even with a moving camera', () => {
    const { film, sheet } = fixture()
    const status = () => reviewBeats(film, sheet).findings[0]!.status
    const keys = motion(film).tracks[0]!.keys
    keys.at(-1)!.time = 60 / 24
    expect(status()).toBe('late-release')
    keys.at(-1)!.value = -16
    expect(status()).toBe('missing-release')
    keys[1]!.value = 9
    expect(status()).toBe('broken-hold')
    sheet.holds[0]!.actor = 'speaker'
    expect(status()).toBe('wrong-actor')
    sheet.holds[0]!.channels[0]!.track = 'deleted'
    expect(status()).toBe('missing-track')
  })
  it('keeps the source and other shot intact and previews exact step keys', () => {
    const { film, sheet } = fixture()
    const snapshot = structuredClone(film)
    const smooth = bakeBeats(film, sheet)
    const steps = bakeBeats(film, sheet, true)
    expect(film).toEqual(snapshot)
    expect(smooth.shots[0]).toEqual(film.shots[0])
    expect(smooth.projects.pair).toEqual(film.projects.pair)
    expect(value(steps, 9)).toBe(0)
    expect(value(smooth, 9)).toBeGreaterThan(0)
    expect(value(steps, 10)).toBe(12)
    expect(value(steps, 14)).toBe(12)
    expect(value(steps, 15)).toBe(0)
    expect(value(steps, 3)).toBe(0)
    expect(smooth.shots[1]!.camera).toEqual(film.shots[1]!.camera)
  })
  it('rejects missing triggers, incomplete poses, duplicate ownership and out-of-shot edits', () => {
    const { film, sheet } = fixture()
    const b = sheet.beats[0]!
    b.trigger = 'lost'
    expect(() => resolveBeats(film, sheet)).toThrow(/Missing anchor/)
    b.trigger = 'ask'
    b.prepare = 7
    expect(() => resolveBeats(film, sheet)).toThrow(/Outside shot/)
    b.prepare = 2
    expect(() => resolveBeats(film, sheet)).toThrow(/ordered/)
    sheet.actors[1]!.targets.push('hand')
    expect(() => resolveBeats(film, sheet)).toThrow(/Duplicate/)
  })
  it('allows surprise without a preparation and checks primary beats and lane conflicts', () => {
    const { film, sheet } = fixture()
    const b = sheet.beats[0]!
    b.prepare = 0
    b.channels[0]!.keys!.shift()
    expect(resolveBeats(film, sheet).beats[0]!.start).toBe(10)
    b.primary = 'echo'
    expect(() => resolveBeats(film, sheet)).toThrow(/Missing primary/)
    sheet.beats.push({ ...b, id: 'echo', primary: 'point' })
    expect(() => resolveBeats(film, sheet)).toThrow(/Cyclic/)
    delete b.primary
    expect(() => bakeBeats(film, sheet)).toThrow(/point and echo/)
  })
  it('enforces timing, preferred pose and stillness limits', () => {
    const { film, sheet } = fixture()
    const b = sheet.beats[0]!
    const check = () => resolveBeats(film, sheet)
    b.offset = 5
    expect(check).toThrow(/offset/)
    b.offset = 2
    b.pose = 'duck'
    expect(check).toThrow(/pose/)
    b.pose = 'alert'
    sheet.actors[0]!.tempo = [2, 5]
    expect(check).toThrow(/tempo/)
    sheet.actors[0]!.tempo = [2, 12]
    sheet.actors[0]!.holds = [2, 10]
    expect(check).toThrow(/hold/)
  })
  it('does not invent a speaker or cue for silent input', () => {
    const { film, sheet } = fixture()
    sheet.lines = []
    expect(reviewBeats(film, sheet).findings[0]!.voice).toBe('unavailable')
    sheet.anchors[0] = { kind: 'cue', cue: 'bell', id: 'ask' }
    expect(() => resolveBeats(film, sheet)).toThrow(/Missing audio cue/)
  })
  it('uses resolved cue timing and rejects mismatched speech anchors', () => {
    const { film, sheet } = fixture()
    sheet.lines[0]!.speaker = 'listener'
    expect(() => resolveBeats(film, sheet)).toThrow(/Speaker mismatch/)
    sheet.anchors[0] = { kind: 'cue', cue: 'bell', id: 'ask' }
    film.audio = {
      version: 1,
      sampleRate: 48000,
      sources: [],
      media: [],
      clips: [],
      cues: [{ id: 'bell', shot: 'response', frame: 4, followAction: false }],
    }
    expect(resolveBeats(film, sheet).beats[0]!.accent).toBe(10)
  })
})
