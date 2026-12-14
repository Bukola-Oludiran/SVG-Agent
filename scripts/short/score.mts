import { toWav } from '../film-audio.mjs'
import { boards } from './boards.mts'
import { action } from './cast.mts'
import { Timing, sin, tau, ramp } from './ink.mts'
const rate = 48000,
  samples = 180 * rate
type Cue = { frame: number; name: string; sample: number }
export function compose(
  channel: 'score' | 'weather' | 'foley',
  revised: boolean,
) {
  const left = new Float32Array(samples),
    right = new Float32Array(samples),
    cues: Cue[] = []
  const add = (i: number, v: number, p: number) => {
    if (i < samples) {
      left[i]! += v * (1 - p)
      right[i]! += v * (1 + p)
    }
  }
  let seed = 32159
  const noise = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 1073741824 - 1
  }
  const cue = (frame: number, name: string) => {
    cues.push({ name, frame, sample: frame * 2000 })
    return frame / 24
  }
  function tone(
    at: number,
    note: number,
    duration: number,
    level: number,
    voice: 'bell' | 'piano' | 'bow' | 'soft' = 'piano',
    pan = 0,
  ) {
    const start = Math.round(rate * at),
      n = Math.round(duration * rate)
    const hz = 440 * 2 ** ((note - 69) / 12)
    const v = voice === 'bow',
      bell = voice === 'bell'
    const overtones = bell
      ? [
          [1, 1],
          [2.01, 0.5],
          [3.94, 0.31],
          [5.44, 0.1],
        ]
      : v
        ? [
            [1, 1],
            [1.004, 0.49],
            [2.001, 0.23],
            [3, 0.14],
          ]
        : voice === 'soft'
          ? [
              [1, 1],
              [1.003, 0.2],
            ]
          : [
              [1, 1],
              [2.002, 0.33],
              [3.01, 0.135],
              [4.03, 0.074],
            ]
    for (const [ratio, weight] of overtones) {
      const omega = (tau * hz * ratio!) / rate,
        decay = Math.exp((-(bell ? 4.9 : 5.4) * Math.sqrt(ratio!)) / n)
      let env = 1
      for (let j = 0; j < n && j + start < samples; j++) {
        const pos = j / n
        const a = v
          ? Math.min(1, pos * 4, 3 * (1 - pos)) * (0.84 + 0.13 * sin(4 * pos))
          : env * Math.min(1, j / (bell ? 115 : 400), (n - j) / 1200)
        add(
          start + j,
          level *
            a *
            weight! *
            sin(j * omega + (v ? 0.29 * sin((tau * 5.1 * j) / rate) : 0)),
          pan,
        )
        env *= decay
      }
    }
  }
  function wash(
    at: number,
    duration: number,
    level: number,
    filter: number,
    pan = 0,
  ) {
    let low = 0
    const start = Math.floor(at * rate),
      n = Math.floor(duration * rate)
    for (let i = 0; i < n; i++) {
      low += filter * (noise() - low)
      add(i + start, level * low * sin((Math.PI * i) / n), pan)
    }
  }
  if (channel === 'score') {
    const chords = [
      [38, 57, 62, 65, 69, 76],
      [34, 58, 62, 65, 69, 74],
      [41, 57, 60, 65, 69, 72],
      [36, 55, 60, 64, 67, 74],
      [31, 55, 58, 62, 65, 69],
      [33, 57, 61, 64, 67, 76],
      [36, 55, 60, 65, 67, 72],
      [41, 57, 60, 64, 69, 77],
    ]
    const chart = [
      0, 1, 6, 0, 4, 1, 2, 3, 4, 1, 5, 6, 0, 1, 2, 6, 3, 4, 0, 4, 1, 5, 0, 3, 1,
      6, 2, 3, 4, 5, 0, 1, 2, 6, 7, 7,
    ]
    for (const [bar, k] of chart.entries()) {
      const at = bar * 5,
        c = chords[k]!
      cue(bar * 120, 'measure ' + (bar + 1))
      if (bar === 35) continue
      const storm = bar >= 17 && bar < 24
      const soft = bar === 2 || bar === 14 || bar === 31
      const amp = soft ? 0.34 : bar > 30 ? 1.04 : 0.82
      tone(at, c[0]!, 6.8, 0.076 * amp, 'soft')
      for (const j of [1, 2, 3])
        tone(
          at + j * 0.065,
          c[j]! - 12,
          6.4,
          0.031 * amp,
          'bow',
          (j - 2) * 0.41,
        )
      if (soft) continue
      const figure = storm
        ? [0, 2, 0, 3, 0, 4, 0, 3]
        : bar % 2
          ? [1, 3, 4, 2, 3, 4]
          : [0, 2, 3, 4, 3, 2, 1]
      for (const [j, h] of figure.entries()) {
        if (bar < 4 && j % 2 === 1) continue
        tone(
          at + j * 0.625,
          c[h]! - (h && storm ? 12 : 0),
          storm ? 1.1 : 2.86,
          (j === 0 ? 0.108 : 0.062) * amp,
          'piano',
          0.21 * sin(bar + j),
        )
      }
      if (!storm && bar % 2 === 0) {
        for (const [j, n] of [4, 5, 3, 4].entries())
          tone(
            at + [0, 1.25, 2.18, 3.12][j]!,
            c[n]!,
            3.26,
            0.046 * amp,
            'bell',
            0.25,
          )
      }
    }
    for (const [index, note] of [53, 60, 65, 69, 72, 77].entries())
      tone(
        174 + index * 0.36,
        note,
        5 - index * 0.28,
        0.084,
        'piano',
        index * 0.12 - 0.32,
      )
  } else if (channel === 'weather') {
    for (let ch = 0; ch < 2; ch++) {
      let low = 0,
        high = 0
      for (let j = 0; j < samples; j++) {
        const sec = j / rate,
          storm = ramp(sec, 83, 91) * (1 - ramp(sec, 112, 123))
        low += 0.013 * (noise() - low)
        high += 0.24 * (noise() - high)
        const surf =
          0.36 + 0.28 * sin(sec * 1.18 + ch * 0.2) + 0.14 * sin(sec * 0.63)
        add(
          j,
          (low * (0.145 + 0.24 * storm) + high * 0.019 * surf) *
            (0.45 + surf + 0.58 * storm),
          ch ? 0.6 : -0.6,
        )
      }
    }
    for (let j = 0; j < 7; j++)
      wash(85 + j * 4.4, 3.74, 0.087, 0.13, 0.47 * sin(j * 4))
    for (let j = 0; j < 3200; j++)
      wash(86 + noise() * 13 + 14, 0.019, 0.021, 0.55, noise() * 0.8)
    wash(cue(95 * 24, 'spray'), 3, 0.18, 0.26)
  } else {
    for (const [i, [name, a, b]] of boards.entries()) {
      const r = action(new Timing(i, (b - a) * 24, a * 24, revised))
      for (let j = 0; j < r.steps; j++) {
        const at = cue(a * 24 + (j + 1) * r.period, name + ' step')
        tone(at, j % 2 ? 40 : 43, 0.16, 0.081, 'soft')
        wash(at, 0.08, 0.14, 0.22, j % 2 ? 0.23 : -0.23)
      }
    }
    const strike = (f: number, n: number, label: string) => {
      const at = cue(f, label)
      tone(at, n, 3.72, 0.102, 'bell')
      tone(at + 0.01, n - 12, 3.2, 0.061, 'soft')
    }
    strike(42, 81, 'beacon')
    wash(cue(299, 'light fails'), 0.38, 0.24, 0.082)
    tone(299 / 24, 42, 0.63, 0.135)
    strike(16 * 24 + 123, 86, 'lift')
    for (let i = 0; i < 4; i++) wash(57 + i * 2.11, 0.72, 0.11, 0.045, 0.42)
    const contact = 69 * 24 + 96 + (revised ? 6 : 0)
    strike(contact, 83, 'transfer')
    wash(contact / 24, 0.123, 0.16, 0.31)
    strike(107 * 24, 83, 'returning light')
    strike(155 * 24 + 80, 65, 'cradle')
    wash(cue(155 * 24 + 108, 'ignition'), 1.98, 0.115, 0.043)
    for (const [j, n] of [65, 72, 77].entries())
      strike(163 * 24 + 41 + 39 * j, n, 'boat ' + (j + 1))
  }
  // A short stereo return ties the instruments together. Fade all tails on the same clock.
  for (let i = 0; i < samples; i++) {
    if (channel !== 'weather' && i > 17036) {
      left[i]! += 0.18 * right[i - 17036]!
      right[i]! += 0.194 * left[i - 13271]!
    }
    const fade = Math.min(1, i / 4000) * ramp(samples - i, 0, rate * 2.8)
    left[i]! *= fade
    right[i]! *= fade
    if (Math.max(Math.abs(left[i]!), Math.abs(right[i]!)) >= 0.999)
      throw Error('Clipped stem')
  }
  return {
    bytes: toWav({ left, right, report: { samples, sampleRate: rate } }),
    cues: cues.sort((a, b) => a.frame - b.frame),
  }
}
