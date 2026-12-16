import { describe, it, expect } from 'vitest'
import { bridge, defaultCall } from '../scripts/dialogue/call.mts'
import {
  addRecording,
  audition,
  rehearse,
  retimeLook,
} from '../scripts/dialogue/rehearsal'
import { replaceLine, undoDialogue } from '../src/film/dialogue'
import { fingerprint } from '../src/film/continuity/schema'
import { mixSound } from '../src/film/audio'
import { sampleTrack } from '../src/motion/core'
import { toWav } from '../scripts/film-audio.mts'

const source = bridge(),
  plan = defaultCall()
const short = rehearse(source, plan),
  long = rehearse(source, { ...plan, call: 'long' })

describe('Waterfront Property rehearsal', () => {
  it('retimes the breath, camera, effects and answer while preserving the independent listener', () => {
    const [a, b] = [short.acting[0]!, long.acting[0]!]
    expect([a.end, a.cut, b.end, b.cut]).toEqual([49, 63, 98, 112])
    expect(b.roles[1]!.looks).toEqual(a.roles[1]!.looks)
    expect(b.roles[1]!.frames.slice(0, 40)).toEqual(
      a.roles[1]!.frames.slice(0, 40),
    )
    expect(
      b.roles[1]!.posture.at(-2)!.frame - a.roles[1]!.posture.at(-2)!.frame,
    ).toBe(49)
    expect(b.camera.at(-1)! - a.camera.at(-1)!).toBe(49)
    expect(b.effect - a.effect).toBe(49)
    expect(long.acting[1]!.start - short.acting[1]!.start).toBe(49)
    expect(long.srt).toContain('00:00:04,958')
    expect(() =>
      rehearse(source, { ...plan, protectCut: 63, call: 'long' }),
    ).toThrow('Protected cut')
    expect(plan.call).toBe('short')
  })
  it('recovers the same edit and mix via M48 undo', () => {
    const edit = replaceLine(source, 'call', 'long')
    const original = undoDialogue(edit.session, edit.undo)
    const restored = rehearse(original.session, plan)
    expect(fingerprint(restored.film)).toBe(fingerprint(short.film))
    expect(restored.srt).toBe(short.srt)
    expect(() => undoDialogue(source, edit.undo)).toThrow('Stale')
  })
  it('accounts for hidden gaze changes and permits late or fixed looks', () => {
    expect(audition(source, short, 19)).toEqual({
      at: 19,
      visible: [19, 20, 21],
      hidden: [22, 23, 24],
    })
    expect(audition(source, short, 31).visible).toEqual([
      25, 26, 27, 28, 29, 30,
    ])
    expect(
      rehearse(source, retimeLook(plan, null)).acting[0]!.roles[1]!.looks,
    ).toHaveLength(1)
    const custom = retimeLook(plan, 40)
    custom.question.Hawker.look[1]![1] = [-999, 900]
    const eyes = rehearse(source, custom).acting[0]!.roles[1]!.frames[40]!
    for (const [i, e] of eyes.entries()) {
      const [rx, ry] = plan.rigs.Hawker.bounds.turned[i]!
      expect(Math.hypot(e.x / rx, e.y / ry)).toBeCloseTo(1)
    }
  })
  it('assigns one mouth in every frame, including after a closure and during silent blocking', () => {
    for (const r of [short, long, rehearse(source, plan, true)]) {
      for (const row of r.acting) {
        const shot = r.film.shots.find((s) => s.id === row.shot)!
        const project = r.film.projects[shot.project]!
        const tracks = project.motion.tracks.filter((t) =>
          t.id.startsWith('voice:'),
        )
        expect(tracks.length).toBe(5)
        for (let f = row.base; f < row.cut; f++) {
          const on = tracks.filter(
            (t) => sampleTrack(t, (f - row.base) / 24) === 1,
          )
          const shape = row.cues.filter((c) => c.frame <= f).at(-1)?.shape
          const bank = source.lines.find((l) => l.id === row.id)!.mouth!
          expect(on.map((t) => t.target)).toEqual([
            bank[f >= row.end ? 'rest' : (shape ?? 'rest')],
          ])
        }
      }
      if (!r.film.audio)
        expect(
          r.acting.every((a) => a.cues.every((c) => c.shape === 'rest')),
        ).toBe(true)
    }
    expect(short.acting[1]!.cues).toContainEqual({ frame: 92, shape: 'seal' })
  })
  it('keeps room taps with the new voice and produces sample-identical clean audio for a different recording of the same duration', () => {
    const t = source.takes[0]!
    const samples = t.samples,
      left = new Float32Array(samples).fill(0.08)
    const wav = toWav({
      left,
      right: left,
      report: { samples, sampleRate: 48000 },
    })
    const meta = {
      id: 'new',
      speaker: 'Junior',
      language: 'en',
      words: 'Hello.',
      source: 'Test pulse',
      terms: 'Test only',
      cues: [
        { frame: 0, shape: 'rest' },
        { frame: 3, shape: 'open' },
      ],
    }
    const other = rehearse(source, addRecording(plan, meta, wav, 24))
    expect(other.acting[0]!.timing).toBe('manual')
    expect(other.film.audio!.media.some((m) => m.hash === t.hash)).toBe(false)
    expect(
      other.dialogue.clips.filter((c) => c.id.startsWith('reflection:')),
    ).toHaveLength(2)
    const bed = (r: typeof short) => toWav(mixSound(r.film, r.clean))
    expect(bed(short).equals(bed(other))).toBe(true)
    for (const r of [short, long, other]) {
      const voice = mixSound(r.film, r.dialogue)
      const clean = mixSound(r.film, r.clean)
      const full = mixSound(r.film, r.film.audio!)
      expect(full.report.clipped).toBe(0)
      for (const ch of ['left', 'right'] as const) {
        let error = 0
        for (let i = 0; i < full.report.samples; i++)
          error = Math.max(
            error,
            Math.abs(full[ch][i]! - clean[ch][i]! - voice[ch][i]!),
          )
        expect(error).toBeLessThanOrEqual(1 / 32768)
      }
    }
    expect(() =>
      addRecording(plan, { ...meta, language: '' }, wav, 24),
    ).toThrow()
  })
  it('reports missing artwork and impossible cues without mutating a take', () => {
    const broken = structuredClone(source)
    const a = broken.film.projects.bus!.asset
    if (a.kind === 'svg')
      a.source = a.source.replace('id="agentLShut"', 'id="missing"')
    expect(() => rehearse(broken, plan)).toThrow(
      'Missing eye artwork agentLShut',
    )
    const p = structuredClone(plan)
    p.question.Junior.head.push([30, 1])
    expect(() => rehearse(source, p)).toThrow('crosses')
    expect(() =>
      rehearse(source, {
        ...plan,
        corrections: { short: [[1, 99, 'seal', 'too long']] },
      }),
    ).toThrow('mouth correction')
  })
})
