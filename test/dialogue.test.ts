import { describe, expect, it } from 'vitest'
import { toWav } from '../scripts/film-audio.mjs'
import { mediaHash, mixSound } from '../src/film/audio'
import { parseFilm } from '../src/film/core'
import {
  bakeDialogue,
  parseDialogue,
  replaceLine,
  undoDialogue,
} from '../src/film/dialogue'
import { importTake, parseVoice, type MouthCue } from '../src/film/voice'
import { sampleTrack } from '../src/motion/core'

// At 24 fps, each picture covers exactly 2,000 samples. No external voices,
// speech models or example drawings participate in these tests.
const fps = 24
const meta = {
  id: 'short',
  speaker: 'Robin',
  words: 'Hello.',
  source: 'Synthetic test pulse',
  terms: 'Fixture use',
}
function wave(samples: number, amplitude = 0.25) {
  return toWav({
    left: new Float32Array(samples).fill(amplitude),
    right: new Float32Array(samples).fill(-amplitude),
    report: { samples, sampleRate: 48000 },
  })
}
const manual: MouthCue[] = [
  { frame: 0, shape: 'seal' },
  { frame: 1, shape: 'open' },
  { frame: 3, shape: 'rest' },
]
const take = importTake(meta, wave(8000), fps, { kind: 'manual' }, manual)
const copy = (value: unknown) => JSON.parse(JSON.stringify(value))

describe('voice timing', () => {
  it('retains exact recording bytes, terms and editable cues through JSON', () => {
    const bytes = wave(8001)
    const t = importTake(meta, bytes, fps, { kind: 'manual' }, manual)
    const read = parseVoice(copy(t))
    expect(read).toMatchObject({
      ...meta,
      samples: 8001,
      frames: 5,
      cues: manual,
      hash: mediaHash(bytes),
    })
    expect(Buffer.from(read.wav, 'base64').equals(bytes)).toBe(true)
    const edit = parseVoice({ ...read, cues: [{ frame: 0, shape: 'round' }] })
    expect(edit.hash).toBe(read.hash)
    expect(read.cues[0]!.shape).toBe('seal')
  })
  it('separates energy from phoneme timing and respects complete silence', () => {
    const bytes = wave(8000, 0)
    expect(importTake(meta, bytes, fps).cues).toEqual([
      { frame: 0, shape: 'rest' },
    ])
    // Include sound in just the right channel.
    for (let i = 2000; i < 6000; i++) bytes.writeInt16LE(8192, 46 + 4 * i)
    expect(importTake(meta, bytes, fps).cues).toEqual([
      { frame: 0, shape: 'rest' },
      { frame: 1, shape: 'open' },
      { frame: 3, shape: 'rest' },
    ])
  })
  it('preserves short lip contacts and a long vowel from Kokoro', () => {
    const timing = {
      kind: 'kokoro',
      tokens: [
        { start: 0, end: 0.005, text: 'b', phonemes: 'b' },
        { start: 0.005, end: 3 / fps, text: 'oo', phonemes: 'uː' },
        { start: 3 / fps, end: 4 / fps, text: 't', phonemes: 't' },
        { start: 4 / fps, end: 5 / fps, text: 'ah', phonemes: 'ɑ' },
      ],
    }
    const t = importTake(meta, wave(14000), fps, timing)
    expect(t.cues).toEqual([
      { frame: 0, shape: 'seal' },
      { frame: 1, shape: 'round' },
      { frame: 3, shape: 'teeth' },
      { frame: 4, shape: 'open' },
      { frame: 5, shape: 'rest' },
    ])
    expect(t.timing).toEqual(timing)
  })
  it('maps the full Rhubarb alphabet and retains timing for a hand correction', () => {
    const timing = {
      kind: 'rhubarb',
      metadata: { duration: 9 / fps },
      mouthCues: Array.from('ABCDEFGHX', (value, i) => ({
        value,
        start: i / fps,
        end: (i + 1) / fps,
      })),
    }
    const bytes = wave(18000)
    const t = importTake(meta, bytes, fps, timing)
    expect(t.cues.map((c) => c.frame)).toEqual([0, 1, 2, 4, 6, 7, 8])
    expect(t.cues.map((c) => c.shape)).toEqual([
      'seal',
      'teeth',
      'open',
      'round',
      'teeth',
      'open',
      'rest',
    ])
    const edit = importTake(meta, bytes, fps, timing, manual)
    expect(edit.cues).toEqual(manual)
    expect(edit.timing).toEqual(timing)
    expect(() =>
      importTake(meta, bytes, fps, { ...timing, metadata: { duration: 2 } }),
    ).toThrow(/duration/)
  })
  it('rejects malformed, stale and ambiguous inputs', () => {
    for (const patch of [
      { speaker: '' },
      { words: 'two\nlines' },
      { terms: '  ' },
      { source: ' ' },
      { frames: 5 },
      { samples: 1 },
      { hash: '0'.repeat(64) },
      { wav: take.wav.slice(8) },
      { cues: manual.slice(1) },
      { cues: [...manual, manual[2]] },
      { cues: [...manual, { frame: 4, shape: 'rest' }] },
      { cues: [{ frame: 0, shape: 'unknown' }] },
      {
        timing: {
          kind: 'kokoro',
          tokens: [{ start: 0, end: 2, text: 'word', phonemes: 'a' }],
        },
      },
      {
        timing: {
          kind: 'rhubarb',
          metadata: { duration: 4 / fps },
          mouthCues: [
            { start: 0, end: 0.1, value: 'A' },
            { start: 0.05, end: 0.11, value: 'X' },
          ],
        },
      },
    ])
      expect(() => parseVoice({ ...take, ...patch })).toThrow()
    const bytes = wave(4000)
    expect(() => importTake(meta, bytes.subarray(0, -2), fps)).toThrow(/WAV/)
    bytes.writeUInt32LE(44100, 24)
    expect(() => importTake(meta, bytes, fps)).toThrow(/48000/)
  })
})

const bank = {
  rest: 'still',
  seal: 'closed',
  teeth: 'teeth',
  round: 'rounded',
  open: 'open',
}
const targets = ['friend', 'clock', ...Object.values(bank)]
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30">' +
  targets
    .map((id, i) => `<g id="${id}"><circle cx="${i + 5}" cy="10" r="1"/></g>`)
    .join('') +
  '</svg>'
function fixture() {
  const camera = [
    { frame: 0, x: 20, y: 15, scale: 1 },
    { frame: 5, x: 19, y: 15, scale: 1.1 },
  ]
  const track = (target: string) => ({
    id: target,
    target,
    property: 'x',
    keys: [0, 2, 5, 7].map((f) => ({ time: f / fps, value: f * 2 })),
  })
  const effect = wave(1600, 0.125)
  const hash = mediaHash(effect)
  const film = parseFilm({
    version: 1,
    id: 'exchange',
    title: 'Two friends',
    fps,
    width: 40,
    height: 30,
    background: '#34384b',
    projects: {
      stage: {
        version: 1,
        source: { kind: 'svg', text: source },
        asset: { kind: 'svg', source },
        motion: { version: 1, tracks: [track('friend'), track('clock')] },
      },
    },
    shots: ['first', 'second', 'outro'].map((id) => ({
      id,
      project: 'stage',
      camera,
      durationFrames: 8,
    })),
    audio: {
      version: 1,
      sampleRate: 48000,
      sources: [{ id: 'bell', hash, terms: 'Fixture use' }],
      media: [{ hash, wav: effect.toString('base64') }],
      cues: [{ id: 'ring', shot: 'outro', frame: 0 }],
      clips: [{ id: 'effect', source: 'bell', cue: 'ring' }],
    },
  })
  const longer = importTake(
    { ...meta, id: 'long', words: 'One <two> & three.' },
    wave(16000, 0.375),
    fps,
    { kind: 'manual' },
    [
      { frame: 0, shape: 'round' },
      { frame: 7, shape: 'seal' },
    ],
  )
  const reply = importTake(
    { ...meta, id: 'reply', speaker: 'Kit', words: 'Four.' },
    wave(8000, 0.5),
    fps,
    { kind: 'manual' },
    manual,
  )
  const line = { lead: 1, pause: 3, mouth: bank, anchor: 5 }
  return parseDialogue({
    version: 1,
    film,
    takes: [take, longer, reply],
    lines: [
      { ...line, id: 'answer', speaker: 'Kit', shot: 'second', take: 'reply' },
      {
        ...line,
        id: 'hello',
        speaker: 'Robin',
        shot: 'first',
        take: 'short',
        cameraFrom: 5,
        reactions: [{ actor: 'Kit', track: 'friend', from: 5 }],
      },
    ],
  })
}

describe('dialogue direction', () => {
  it('moves linked listener and camera keys, captions, following lines and cuts on the same clock', () => {
    const session = fixture()
    const saved = JSON.stringify(session)
    const result = replaceLine(session, 'hello', 'long', 4)
    const { report, film, srt } = result
    expect(JSON.stringify(session)).toBe(saved)
    expect(report.frames).toBe(29)
    expect(result.changes.map((c) => [c.before.start, c.after.start])).toEqual([
      [1, 1],
      [9, 14],
    ])
    expect(report.lines[0]).toMatchObject({
      id: 'hello',
      start: 1,
      end: 9,
      pause: 4,
      cut: 13,
      reactions: [{ actor: 'Kit', track: 'friend', frame: 9 }],
      cues: [
        { frame: 1, shape: 'round' },
        { frame: 8, shape: 'seal' },
      ],
    })
    expect(report.lines[1]).toMatchObject({
      id: 'answer',
      start: 14,
      end: 18,
      pause: 3,
      cut: 21,
    })
    expect(srt).toContain(
      '00:00:00,042 --> 00:00:00,375\nRobin: One &lt;two&gt; &amp; three.',
    )
    expect(srt).toContain('00:00:00,583 --> 00:00:00,750\nKit: Four.')
    const shot = film.shots[0]!
    expect(shot.camera.map((k) => k.frame)).toEqual([0, 9])
    const tracks = film.projects[shot.project]!.motion.tracks
    expect(
      tracks.find((t) => t.id === 'friend')!.keys.map((k) => k.time),
    ).toEqual([0, 2 / fps, 9 / fps, 11 / fps])
    expect(tracks.find((t) => t.id === 'clock')).toEqual(
      session.film.projects.stage!.motion.tracks[1],
    )
    expect(film.projects.stage).toEqual(session.film.projects.stage)
    expect(new Set(film.shots.map((s) => s.project)).size).toBe(3)
    expect(film.shots[2]).toEqual(session.film.shots[2])
    const mouths = tracks.filter((t) => t.property === 'visible')
    for (const [f, target] of [
      [0, 'still'],
      [1, 'rounded'],
      [7, 'rounded'],
      [8, 'closed'],
      [9, 'still'],
      [12, 'still'],
    ] as const) {
      expect(
        mouths
          .filter((t) => sampleTrack(t, f / fps) === 1)
          .map((t) => t.target),
      ).toEqual([target])
    }
  })
  it('preserves a local effect at its new shot start and restores the exact original mix on undo', () => {
    const session = fixture()
    const original = bakeDialogue(session)
    const change = replaceLine(session, 'hello', 'long', 4)
    const mixed = mixSound(change.film, change.film.audio!)
    expect(mixed.left[0]).toBe(0)
    expect(mixed.left[2000]).toBe(0.375)
    expect(mixed.left[18000]).toBe(0)
    expect(mixed.left[28000]).toBe(0.5)
    expect(mixed.right[42000]).toBe(-0.125)
    expect(change.film.audio!.media[0]).toEqual(session.film.audio!.media[0])
    expect(change.film.audio!.clips[0]).toEqual(session.film.audio!.clips[0])
    const undo = undoDialogue(copy(change.session), copy(change.undo))
    expect(undo.report).toEqual(original.report)
    expect(undo.srt).toBe(original.srt)
    expect(undo.film).toEqual(original.film)
    const mix = (film: typeof undo.film) => toWav(mixSound(film, film.audio!))
    expect(mix(undo.film).equals(mix(original.film))).toBe(true)
  })
  it('uses the reference clock for repeated edits and refuses to cross held keys', () => {
    const session = fixture()
    session.takes.push(
      importTake({ ...meta, id: 'brief' }, wave(4001), fps),
      importTake({ ...meta, id: 'tiny' }, wave(2000), fps),
    )
    const longer = replaceLine(session, 'hello', 'long')
    const shorter = replaceLine(longer.session, 'hello', 'brief')
    expect(shorter.report.lines[0]).toMatchObject({
      end: 4,
      cut: 7,
      reactions: [{ frame: 4 }],
    })
    expect(
      shorter.report.mix.clips.find((c) => c.id === 'dialogue:hello')!.count,
    ).toBe(4001)
    expect(replaceLine(shorter.session, 'hello', 'long').report).toEqual(
      longer.report,
    )
    // The new first reaction key would land on a fixed key at frame 2.
    expect(() => replaceLine(longer.session, 'hello', 'tiny')).toThrow(
      /Reaction crosses/,
    )
    // Removing the full pause clips the last camera key. Keeping one
    // extra frame preserves that key but still clips the listener's tail.
    expect(() => replaceLine(session, 'hello', 'short', 0)).toThrow(
      /crosses fixed keys/,
    )
    expect(() => replaceLine(session, 'hello', 'short', 1)).toThrow(
      /Reaction crosses a key or cut/,
    )
  })
  it('deduplicates the WAV while preserving line identity, gain and usage terms', () => {
    const session = fixture()
    const reply = session.takes.find((t) => t.id === 'reply')!
    reply.hash = take.hash
    reply.wav = take.wav
    reply.terms = 'Second line only'
    session.lines[0]!.gain = 0.5
    const { film } = bakeDialogue(session)
    const audio = film.audio!
    expect(audio.media).toHaveLength(2) // One effect and one shared recording.
    expect(
      audio.sources
        .filter((source) => source.hash === take.hash)
        .map((source) => source.terms),
    ).toEqual([meta.terms, reply.terms])
    const { left } = mixSound(film, audio)
    expect(left[2000]).toBe(0.25)
    expect(left[18000]).toBe(0.125)
  })
  it('rejects unknown lines, speaker changes, stale revisions and damaged undo receipts', () => {
    const session = fixture()
    expect(() => replaceLine(session, 'absent', 'long')).toThrow(/line/)
    expect(() => replaceLine(session, 'hello', 'reply')).toThrow(/speaker/)
    expect(() => replaceLine(session, 'hello', 'long', -1)).toThrow()
    const change = replaceLine(session, 'hello', 'long')
    expect(() =>
      undoDialogue(change.session, { ...change.undo, before: 'bad' }),
    ).toThrow(/restore/)
    change.session.lines[0]!.pause++
    expect(() => undoDialogue(change.session, change.undo)).toThrow(/Stale/)
  })
  it('rejects ownership conflicts, including a visibility cue on a mapped mouth', () => {
    const session = fixture()
    const tracks = session.film.projects.stage!.motion.tracks
    for (const property of ['opacity', 'visible'] as const) {
      tracks.push({
        id: 'already',
        target: 'open',
        property,
        keys: [{ time: 0, value: 1 }],
      })
      expect(() => bakeDialogue(session)).toThrow(/owns mouth/)
      tracks.pop()
    }
    session.film.shots[0]!.visibility = [
      { frame: 0, target: 'open', visible: true },
    ]
    expect(() => bakeDialogue(session)).toThrow(/visibility/)
  })
  it('fails on ambiguous shots, mismatched clocks and broken reaction links', () => {
    const session = fixture()
    const first = session.lines[1]!
    expect(() =>
      parseDialogue({
        ...session,
        lines: [...session.lines, { ...first, id: 'overlap' }],
      }),
    ).toThrow(/shot/)
    expect(() =>
      parseDialogue({ ...session, lines: [{ ...first, mouth: undefined }] }),
    ).toThrow(/speaker/)
    expect(() =>
      parseDialogue({ ...session, lines: [{ ...first, anchor: 12 }] }),
    ).toThrow(/reference/)
    session.film.fps = 30
    expect(() => parseDialogue(session)).toThrow(/frame rates/)
    session.film.fps = fps
    first.reactions[0]!.track = 'absent'
    expect(() => bakeDialogue(session)).toThrow(/reaction/)
  })
})
