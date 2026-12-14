import { describe, expect, it } from 'vitest'
import { parseFilm, shotMotion } from '../src/film/core'
import { alignAction, holdAction, portableFilm } from '../src/film/revisions'
import {
  frameSample,
  mediaHash,
  mixSound,
  pcm16,
  resolveCues,
  schedule,
} from '../src/film/audio'
import { mkdtemp, writeFile, rm, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { attachSound, toWav, writeSound } from '../scripts/film-audio.mjs'
const text =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 24"><rect id="mark" width="5" height="6"/></svg>'
const project = {
  version: 1,
  source: { kind: 'svg', text },
  asset: { kind: 'svg', source: text },
  motion: {
    version: 1,
    tracks: [
      {
        id: 'wave',
        target: 'mark',
        property: 'x',
        keys: [
          { time: 0, value: 0 },
          { time: 0.5, value: 8 },
        ],
      },
    ],
  },
}
const shot = {
  project: 'stage',
  durationFrames: 24,
  camera: [{ frame: 0, x: 20, y: 12, scale: 1 }],
}
const picture = {
  version: 1,
  id: 'sound',
  title: 'Sound',
  width: 40,
  height: 24,
  fps: 24,
  background: '#15223b',
  projects: { stage: project },
  shots: [
    { ...shot, id: 'a' },
    { ...shot, id: 'b', performance: { id: 'gesture', tracks: ['wave'] } },
  ],
}
const report = { sampleRate: 48000, samples: 48000 }
const raw = toWav({
  left: new Float32Array(48000).fill(0.25),
  right: new Float32Array(48000).fill(-0.5),
  report,
})
const hash = mediaHash(raw)
const cue = { id: 'strike', shot: 'b', frame: 12, followAction: true }
const clip = { id: 'tone', source: 'bell', cue: 'strike' }
const audio = {
  version: 1,
  sampleRate: 48000,
  media: [{ hash, wav: raw.toString('base64') }],
  sources: [{ id: 'bell', hash, terms: 'test' }],
  cues: [cue, { id: 'target', frame: 42 }],
  clips: [clip],
}
const film = parseFilm({ ...picture, audio })
function mixed(patch: Record<string, unknown> = {}) {
  const f = parseFilm({
    ...picture,
    audio: { ...audio, clips: [{ ...clip, ...patch }] },
  })
  return mixSound(f, f.audio!)
}
describe('film sound', () => {
  it('uses the shot start, film clock and absolute sample rounding', () => {
    expect(frameSample(1001, 44100, 24)).toBe(Math.round((1001 * 44100) / 24))
    const { left, right, report } = mixed()
    expect(report.samples).toBe(96000)
    expect(left[71999]).toBe(0)
    expect(left[72000]).toBe(0.25)
    expect(right[95999]).toBe(-0.5)
    const earlier = parseFilm({
      ...picture,
      audio,
      shots: [{ ...shot, id: 'a', durationFrames: 28 }, picture.shots[1]],
    })
    expect(
      resolveCues(earlier, earlier.audio!).cues.map((c) => c.frame),
    ).toEqual([40, 42])
  })
  it('aligns an event with a fixed cue and keeps action cues attached', () => {
    const next = alignAction(film, 'b', 0, 12, 'target')
    const track = shotMotion(next.projects.stage!.motion, next.shots[1]!, 24)
      .tracks[0]!
    expect(track.keys.at(-1)!.time).toEqual(18 / 24)
    expect(schedule(next, next.audio!).voices[0]!.startFrame).toBe(42)
    expect(holdAction(next, 'b', 0, 0)).toEqual(film)
    expect(() => alignAction(film, 'b', 0, 12, 'strike')).toThrow(/fixed/)
    expect(() => holdAction(film, 'b', 0, 12)).toThrow(/outside/)
    expect(portableFilm(next).audio).toBeUndefined()
  })
  it('resolves trim, offset, pan, linear fades, silence and clip end in samples', () => {
    const { left, right } = mixed({
      offsetFrames: 1,
      trimStart: 2,
      trimEnd: 6,
      fadeIn: 1,
      fadeOut: 1,
      gain: 2,
      pan: -0.5,
    })
    expect(left[74000]).toBe(0)
    expect(left[75000]).toBe(0.25)
    expect(right[76000]).toBe(-0.5)
    expect(left[81999]).toBe(0)
    expect(left[82000]).toBe(0)
    expect(mixed({ mute: true }).report.peak).toBe(0)
    expect(mixed({ pan: 1 }).left[74000]).toBe(0)
    expect(mixed({ gain: 4 }).report.clipped).toBeGreaterThan(0)
  })
  it('allows tails across cuts or stops at the next cut', () => {
    expect(mixed({ offsetFrames: -14, stopAtCut: true }).left[48000]).toBe(0)
    expect(mixed({ offsetFrames: -14 }).left[48000]).toBe(0.25)
  })
  it('rejects malformed or mismatched WAVs and invalid edits', () => {
    expect(() => pcm16(raw, 44100)).toThrow()
    expect(() => pcm16(raw.subarray(0, 43), 48000)).toThrow()
    for (const patch of [
      { trimEnd: 25 },
      { trimStart: 5, trimEnd: 4 },
      { pan: 2 },
      { gain: -1 },
      { source: 'missing' },
      { cue: 'missing' },
      { offsetFrames: 12 },
    ])
      expect(() => mixed(patch)).toThrow()
    for (const patch of [
      { media: [] },
      { media: [{ hash, wav: 'AA==' }] },
      { cues: [cue, cue] },
      { cues: [{ ...cue, shot: 'a' }] },
      { sources: [{ id: 'bell', hash, terms: ' ' }] },
    ])
      expect(() =>
        parseFilm({ ...picture, audio: { ...audio, ...patch } }),
      ).toThrow()
  })
  it('deduplicates local files, preserves usage terms and refuses missing or external media', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'svg-audio-'))
    try {
      const path = join(dir, 'score.json')
      const save = (file: string) =>
        writeFile(
          path,
          JSON.stringify({
            version: 1,
            sampleRate: 48000,
            cues: audio.cues,
            clips: audio.clips,
            sources: ['bell', 'wind'].map((id) => ({
              id,
              file,
              terms: 'test ' + id,
            })),
          }),
        )
      await save('missing.wav')
      await expect(attachSound(film, path)).rejects.toThrow(/missing.wav/)
      await save('/outside.wav')
      await expect(attachSound(film, path)).rejects.toThrow(/relative/)
      await writeFile(join(dir, 'input.wav'), raw)
      await save('input.wav')
      const draft = await attachSound(film, path)
      await writeSound(draft, dir)
      expect(await readdir(join(dir, 'audio'))).toEqual([hash + '.wav'])
      expect(await readFile(join(dir, 'sound.json'), 'utf8')).toContain(
        'test wind',
      )
      expect(await attachSound(film, join(dir, 'sound.json'))).toEqual(draft)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
