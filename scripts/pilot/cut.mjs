import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from 'node:fs'
import { join } from 'node:path'
import { parseFilm, totalFrames } from '../../src/film/core.ts'
import { mediaHash } from '../../src/film/audio.ts'
import { importTake } from '../../src/film/voice.ts'
import * as sets from './sets.mjs'
const script = read(
  new URL('../../examples/pilot/script.txt', import.meta.url),
  'utf8',
)
export const rows = script
  .trim()
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((line) => {
    const [t, set, view, mood, who, ...parts] = line.split(' ')
    return { at: Number(t), set, view, mood, who, words: parts.join(' ') }
  })
for (const [i, r] of rows.entries()) r.end = rows[i + 1]?.at ?? 300
function takes(dir) {
  const voices = {}
  const wav = read(join(dir, 'Dialogue.wav'))
  for (const v of JSON.parse(read(join(dir, 'cues.json')))) {
    const { at, source, words, speaker, delay, duration } = v
    const start = Math.round((at + delay) * 48000) * 2,
      length = Math.round(duration * 48000) * 2
    const bytes = Buffer.concat([
      wav.subarray(0, 44),
      wav.subarray(44 + start, 44 + start + length),
    ])
    bytes.writeUInt32LE(length + 36, 4)
    bytes.writeUInt32LE(length, 40)
    const tokens = v.tokens
      .filter(([, a, b]) => b > a)
      .map(([phonemes, start, end]) => ({ text: words, phonemes, start, end }))
    const { cues } = importTake(
      {
        id: 'line' + at,
        source,
        speaker,
        words,
        terms: 'Original pilot. Local stock synthetic voice.',
      },
      bytes,
      24,
      { kind: 'kokoro', tokens },
    )
    const shape = { rest: 0, seal: 0, open: 5, round: 4, teeth: 3 }
    voices[at] = {
      duration,
      delay,
      mouth: cues.map((c) => [c.frame, shape[c.shape]]),
    }
  }
  return voices
}
const cams = {
  stairs: [640, 360, 1],
  lamp: [708, 351, 1.12],
  two: [632, 342, 1.05],
  nell: [448, 292, 1.94],
  bix: [815, 320, 2.02],
  dial: [1045, 188, 2.6],
  wax: [813, 425, 3.18],
  radio: [235, 432, 2.95],
  flash: [640, 360, 1],
  wide: [640, 360, 1],
  title: [640, 360, 1],
  storm: [640, 360, 1],
  beam: [640, 360, 1],
  home: [640, 360, 1],
  end: [640, 360, 1],
  ferry: [631, 370, 1.19],
  clear: [626, 331, 1.35],
  dark: [630, 345, 1.07],
  horn: [813, 342, 1.68],
  land: [640, 360, 1],
  lock: [527, 372, 1.64],
  sing: [748, 351, 1.1],
  start: [640, 360, 1],
  chase: [645, 353, 1.29],
  dodge: [640, 360, 1],
  dive: [630, 377, 1.18],
  recover: [640, 360, 1],
}
function shot({ at, end, set, view, mood, words }, i) {
  const frames = (end - at) * 24
  let [x, y, k] = cams[view]
  if (view === 'nell' && mood === 'sad') {
    k = 2.21
    y = 313
  }
  if (view === 'wax' && at >= 200) {
    x = 706
    y = 456
    k = 2.68
  }
  if (view === 'bix' && at === 210) x = 732
  if (view === 'two' && at > 110) {
    k = 1.22
    x = 610
  }
  if (view === 'two' && at >= 226) {
    k = 1.04
    x = 640
  }
  const key = (frame, x, y, scale) => ({
    frame,
    x,
    y,
    scale,
    ease: 'sine.inOut',
  })
  let move = k * (i % 3 === 1 ? 0.95 : 1.07)
  if (k === 1) move = at === 0 ? 1.31 : 1.09
  if (['title', 'end'].includes(view)) move = 1
  if (view === 'wide') x = 640
  let camera = [
    key(0, x, y, k),
    key(
      frames - 1,
      x +
        (view === 'wide'
          ? -155
          : view === 'dial'
            ? -23
            : view === 'two'
              ? 8
              : i % 2
                ? 11
                : -12),
      y + (view === 'wide' ? -55 : 5),
      Math.max(move, 1.05),
    ),
  ]
  if (view === 'title' || view === 'end') camera = [key(0, 640, 360, 1)]
  if (set === 'rise') {
    const c = {
      start: [520, 420, 1.18],
      chase: [741, 312, 1.44],
      dodge: [737, 374, 1.24],
      dive: [538, 444, 1.31],
      recover: [767, 284, 1.26],
    }[view]
    camera = [key(0, x, y, k), key(frames - 1, ...c)]
  }
  if (view === 'flash')
    camera = [
      key(0, 640, 360, 1),
      key(6, 633, 354, 1.12),
      key(9, 661, 368, 1.09),
      key(frames - 1, 640, 360, 1.01),
    ]
  return {
    id: 's' + at,
    project: set,
    motionStartFrame: at * 24,
    durationFrames: frames,
    camera,
    notes: words || view,
  }
}
export function cut(dir) {
  const voices = takes(dir)
  const projects = Object.fromEntries(
    Object.entries(sets).map(([id, build]) => [id, build(rows, voices)]),
  )
  const shots = rows.map(shot).filter((s) => Object.hasOwn(projects, s.project))
  return parseFilm({
    version: 1,
    id: 'leave-it-on',
    title: 'The Night Shift · Leave It On',
    fps: 24,
    width: 1280,
    height: 720,
    background: '#171d32',
    projects,
    shots,
  })
}
export function soundtrack(dir) {
  const bytes = read(join(dir, 'mix.wav')),
    hash = mediaHash(bytes),
    id = 'master'
  return {
    version: 1,
    sampleRate: 48000,
    cues: [{ id, frame: 0 }],
    sources: [
      {
        id,
        hash,
        terms:
          'Original score, effects and synthetic dialogue. See pilot production notes.',
      },
    ],
    media: [{ hash, wav: bytes.toString('base64') }],
    clips: [{ id, source: id, cue: id }],
  }
}
