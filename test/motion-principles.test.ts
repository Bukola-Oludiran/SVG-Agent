import { describe, it, expect } from 'vitest'
import {
  compileMotion,
  convertPreset,
  emptyMotion,
  presetTracks,
} from '../src/motion/core'
import { analyzePrinciples, scaleMotion } from '../src/motion/principles'
import type { MotionSpec, Preset } from '../src/motion/types'

const spec = (over: Partial<MotionSpec>): MotionSpec => ({
  ...emptyMotion(),
  ...over,
})
const value = (m: MotionSpec, time: number, target: string, property: string) =>
  compileMotion(m)
    .sample(time)
    .find((s) => s.target === target && s.property === property)?.value
const swing = (id: string, target: string, amount = 10, period = 2): Preset => ({
  id,
  target,
  verb: 'swing',
  amount,
  period,
})

describe('squash & stretch keeps volume', () => {
  const m = spec({
    presets: [{ id: 'sq', target: 'ball', verb: 'squash', amount: 0.25, period: 1 }],
  })
  it('drives scaleX as the inverse of scaleY at every time', () => {
    for (const t of [0, 0.1, 0.25, 0.4, 0.5, 0.77, 1.3]) {
      const sy = value(m, t, 'ball', 'scaleY')!,
        sx = value(m, t, 'ball', 'scaleX')!
      expect(sx * sy).toBeCloseTo(1, 9)
    }
    expect(value(m, 0.5, 'ball', 'scaleY')).toBeCloseTo(1.25)
  })
  it('owns both axes, so a competing scaleX track is rejected', () => {
    expect(() =>
      compileMotion({
        ...m,
        tracks: [
          { id: 'x', target: 'ball', property: 'scaleX', keys: [{ time: 0, value: 1 }] },
        ],
      }),
    ).toThrow(/Conflicting tracks: ball\/scaleX/)
  })
  it('works for keyed tracks and sequences via preserveVolume', () => {
    const keyed = spec({
      tracks: [
        {
          id: 'land',
          target: 'body',
          property: 'scaleY',
          preserveVolume: true,
          keys: [
            { time: 0, value: 1 },
            { time: 0.2, value: 0.7 },
          ],
        },
      ],
    })
    expect(value(keyed, 0.2, 'body', 'scaleX')).toBeCloseTo(1 / 0.7)
    const seq = spec({
      sequences: [
        {
          id: 'impact',
          repeat: false,
          preserveVolume: true,
          steps: [{ targets: ['body'], values: { scaleY: 0.8 }, duration: 0.1 }],
        },
      ],
    })
    expect(value(seq, 0.1, 'body', 'scaleX')).toBeCloseTo(1.25)
  })
  it('leaves existing presets byte-identical', () => {
    const breathe = presetTracks({ id: 'b', target: 't', verb: 'breathe', period: 3 })
    expect(breathe[0]).not.toHaveProperty('preserveVolume')
  })
})

describe('jitter (straight-ahead flicker)', () => {
  const flame: Preset = {
    id: 'flame',
    target: 'fire',
    verb: 'jitter',
    property: 'scaleY',
    amount: 0.1,
    period: 2,
    rate: 8,
  }
  it('is irregular but seeded: same seed, same keys; loops seamlessly', () => {
    const a = presetTracks(flame, 7)[0]!,
      b = presetTracks(flame, 7)[0]!,
      c = presetTracks(flame, 8)[0]!
    expect(a.keys).toEqual(b.keys)
    expect(a.keys).not.toEqual(c.keys)
    expect(a.keys).toHaveLength(17)
    expect(a.keys.at(-1)!.value).toBe(a.keys[0]!.value)
    const steps = a.keys.slice(1).map((k, i) => Math.abs(k.value - a.keys[i]!.value))
    expect(new Set(steps.map((s) => s.toFixed(4))).size).toBeGreaterThan(4)
  })
  it('keeps opacity within 0–1 and only dims', () => {
    const [t] = presetTracks({ ...flame, property: 'opacity', amount: 0.9 }, 3)
    for (const k of t!.keys) {
      expect(k.value).toBeGreaterThanOrEqual(0)
      expect(k.value).toBeLessThanOrEqual(1)
    }
  })
})

describe('steps (animating on twos)', () => {
  const m = spec({ steps: 12, presets: [swing('s', 'arm')] })
  it('holds each pose for 1/12 s, on the same frames for every channel', () => {
    expect(value(m, 0.01, 'arm', 'rotation')).toBe(value(m, 0.08, 'arm', 'rotation'))
    expect(value(m, 0.08, 'arm', 'rotation')).not.toBe(value(m, 0.09, 'arm', 'rotation'))
    const smooth = spec({ presets: [swing('s', 'arm')] })
    expect(value(m, 1 / 12 + 0.02, 'arm', 'rotation')).toBeCloseTo(
      value(smooth, 1 / 12, 'arm', 'rotation')!,
      9,
    )
  })
  it('lets a track opt back into smooth motion', () => {
    const mixed = spec({
      steps: 12,
      tracks: [
        {
          id: 'smoke',
          target: 'smoke',
          property: 'y',
          steps: 0,
          keys: [
            { time: 0, value: 0 },
            { time: 1, value: 10 },
          ],
        },
      ],
    })
    expect(value(mixed, 0.05, 'smoke', 'y')).toBeCloseTo(0.5)
  })
})

describe('follow-through', () => {
  const tail = (over: Partial<Preset> = {}): Preset => ({
    id: 'tail',
    target: 'tail',
    verb: 'follow',
    period: 1,
    source: [{ target: 'body', property: 'rotation' }],
    ...over,
  })
  it('lags a looping parent and loops with it', () => {
    const m = spec({ presets: [swing('body', 'body', 10, 2), tail()] })
    const track = compileMotion(m).tracks.find((t) => t.id === 'tail:rotation')!
    expect(track.repeat).toBe(true)
    expect(track.keys.at(-1)!.time).toBeCloseTo(2)
    const a = value(m, 0.3, 'tail', 'rotation')!,
      b = value(m, 2.3, 'tail', 'rotation')!
    expect(a).toBeCloseTo(b, 6)
    // Drag opposes the parent's motion: while the body swings forward the tail trails behind.
    const values = Array.from({ length: 40 }, (_, i) => value(m, i * 0.05, 'tail', 'rotation')!)
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(1)
  })
  it('overshoots when the parent stops, then settles to rest', () => {
    const m = spec({
      previewDuration: 2,
      sequences: [
        {
          id: 'turn',
          repeat: false,
          steps: [{ targets: ['body'], values: { rotation: 30 }, duration: 0.3, ease: 'linear' }],
        },
      ],
      presets: [tail({ damping: 0.3 })],
    })
    const during = value(m, 0.25, 'tail', 'rotation')!
    const after = Array.from({ length: 30 }, (_, i) => value(m, 0.35 + i * 0.03, 'tail', 'rotation')!)
    expect(during).toBeLessThan(0) // trailing while the body turns
    expect(Math.max(...after)).toBeGreaterThan(0) // swings past once the body stops
    expect(Math.abs(value(m, 4, 'tail', 'rotation')!)).toBeLessThan(0.3)
  })
  it('chains: each link reads the motion it inherits', () => {
    const m = spec({
      presets: [
        swing('arm', 'arm', 20, 1.6),
        tail({ id: 'fore', target: 'forearm', source: [{ target: 'arm', property: 'rotation' }] }),
        tail({
          id: 'hand',
          target: 'hand',
          frequency: 1.8,
          source: [
            { target: 'arm', property: 'rotation' },
            { target: 'forearm', property: 'rotation' },
          ],
        }),
      ],
    })
    const tracks = compileMotion(m).tracks.map((t) => t.id)
    expect(tracks).toContain('hand:rotation')
    expect(tracks.indexOf('hand:rotation')).toBeGreaterThan(tracks.indexOf('fore:rotation'))
  })
  it('explains missing and cyclic sources', () => {
    expect(() => compileMotion(spec({ presets: [tail()] }))).toThrow(
      /no track drives body\/rotation/,
    )
    expect(() =>
      compileMotion(
        spec({
          presets: [
            tail({ id: 'a', target: 'a', source: [{ target: 'b', property: 'rotation' }] }),
            tail({ id: 'b', target: 'b', source: [{ target: 'a', property: 'rotation' }] }),
          ],
        }),
      ),
    ).toThrow(/Cyclic follow chain/)
    expect(() => compileMotion(spec({ presets: [tail({ source: undefined })] }))).toThrow(
      /needs a source channel/,
    )
  })
  it('converts to the same editable keys', () => {
    const m = spec({ presets: [swing('body', 'body'), tail()] })
    const converted = convertPreset(m, 'tail')
    for (const t of [0, 0.4, 1.1, 3.7])
      expect(value(converted, t, 'tail', 'rotation')).toBeCloseTo(
        value(m, t, 'tail', 'rotation')!,
        9,
      )
  })
})

describe('principle checks', () => {
  it('flags twinned limbs but not a hand and the tool it holds', () => {
    const twins = analyzePrinciples(
      spec({ presets: [swing('l', 'leg-left'), swing('r', 'leg-right')] }),
      2,
    )
    expect(twins.twinning).toHaveLength(1)
    const offset = analyzePrinciples(
      spec({ presets: [swing('l', 'leg-left'), { ...swing('r', 'leg-right'), delay: -1 }] }),
      2,
    )
    expect(offset.twinning).toHaveLength(0)
    const rigid = analyzePrinciples(
      spec({
        sequences: [
          {
            id: 'chop',
            steps: [
              {
                targets: ['arm', 'mallet'],
                values: { rotation: 20 },
                duration: 0.4,
                pivot: { kind: 'box', target: 'arm', x: 0.5, y: 1 },
              },
            ],
          },
        ],
      }),
      1,
    )
    expect(rigid.twinning).toHaveLength(0)
  })
  it('reports single-axis scaling and preserved squash', () => {
    const r = analyzePrinciples(
      spec({
        presets: [
          { id: 'b', target: 'chest', verb: 'breathe', amount: 0.06, period: 2 },
          { id: 's', target: 'ball', verb: 'squash', amount: 0.3, period: 1 },
        ],
      }),
      2,
    )
    expect(r.volume.find((v) => v.target === 'chest')!.kind).toBe('single-axis')
    const ball = r.volume.find((v) => v.target === 'ball')!
    expect(ball.kind).toBe('preserved')
    expect(ball.maxAreaChange).toBeLessThan(1e-9)
    expect(r.warnings.some((w) => w.startsWith('chest'))).toBe(true)
  })
  it('exaggerates displacement from rest without touching timing', () => {
    const m = spec({
      presets: [swing('s', 'arm', 10), { id: 'f', target: 'z', verb: 'fade', period: 1 }],
      tracks: [
        {
          id: 'op',
          target: 'glow',
          property: 'opacity',
          keys: [
            { time: 0, value: 1 },
            { time: 1, value: 0.2 },
          ],
        },
      ],
      sequences: [{ id: 'q', steps: [{ targets: ['h'], values: { scaleY: 1.2 }, duration: 1 }] }],
    })
    const big = scaleMotion(m, 2)
    expect(big.presets[0]!.amount).toBe(20)
    expect(big.presets[1]).toEqual(m.presets[1])
    expect(big.tracks[0]!.keys[1]!.value).toBe(0) // clamped, not negative opacity
    expect(big.sequences[0]!.steps[0]!.values.scaleY).toBeCloseTo(1.4)
    expect(big.tracks[0]!.keys.map((k) => k.time)).toEqual([0, 1])
  })
})

describe('holds (the clip stops acting)', () => {
  const hop = (keys: [number, number][]) =>
    spec({
      presets: [{ id: 'b', target: 'body', verb: 'breathe', amount: 0.02, period: 2 }],
      tracks: [
        { id: 'hop', target: 'body', property: 'y', keys: keys.map(([time, value]) => ({ time, value })) },
      ],
    })
  it('finds opening, middle and ending holds, ignoring ambient presets', () => {
    const r = analyzePrinciples(hop([[0, 0], [1.5, 0], [2, 40], [2.5, 0], [4, 0], [4.4, 30], [4.8, 0]]), 8)
    expect(r.holds.map((h) => [h.position, h.start, h.end])).toEqual([
      ['opening', 0, 1.5],
      ['middle', 2.5, 4],
      ['ending', 4.8, 8],
    ])
    expect(r.warnings.filter((w) => w.includes('Nothing acts'))).toHaveLength(2)
    expect(r.warnings.some((w) => w.startsWith('Final hold 4.80s–8.00s'))).toBe(true)
  })
  it('allows a pause before a payoff and a short button', () => {
    const r = analyzePrinciples(hop([[0, 0], [0.4, 40], [0.8, 0], [1.4, 0], [1.8, 20], [2.2, 0]]), 3)
    expect(r.holds).toEqual([])
  })
  it('stays quiet for a requested idle loop', () => {
    expect(analyzePrinciples(spec({ presets: [swing('s', 'tail')] }), 6).holds).toEqual([])
  })
  it('counts a face swap as acting', () => {
    const r = analyzePrinciples(
      spec({
        tracks: [
          { id: 'face', target: 'mouth-open', property: 'visible', keys: [{ time: 0, value: 0 }, { time: 0.9, value: 1 }, { time: 1.8, value: 0 }] },
        ],
      }),
      2.5,
    )
    expect(r.holds).toEqual([])
  })
})

describe('existing presets are unchanged', () => {
  it('keeps every original verb on its original channel', () => {
    const channels = (verb: Preset['verb']) =>
      presetTracks({ id: 'p', target: 't', verb, period: 2 }).map((t) => t.property)
    expect(channels('bob')).toEqual(['y'])
    expect(channels('breathe')).toEqual(['scaleY'])
    expect(channels('fade')).toEqual(['opacity'])
    expect(channels('float')).toEqual(['y', 'opacity'])
    expect(channels('swing')).toEqual(['rotation'])
    expect(channels('wag')).toEqual(['rotation'])
    expect(channels('blink')).toEqual([])
  })
})

describe('visible (reveal parts hidden at rest)', () => {
  const m = spec({
    tracks: [
      {
        id: 'shut',
        target: 'eyes-shut',
        property: 'visible',
        keys: [
          { time: 0, value: 0 },
          { time: 1, value: 1, ease: 'sine.inOut' },
          { time: 1.5, value: 0 },
        ],
      },
    ],
  })
  it('switches instantly instead of interpolating', () => {
    expect(value(m, 0.99, 'eyes-shut', 'visible')).toBe(0)
    expect(value(m, 1, 'eyes-shut', 'visible')).toBe(1)
    expect(value(m, 1.49, 'eyes-shut', 'visible')).toBe(1)
    expect(value(m, 1.5, 'eyes-shut', 'visible')).toBe(0)
  })
  it('is track-only and unaffected by exaggeration', () => {
    expect(() =>
      compileMotion(
        spec({
          sequences: [{ id: 's', steps: [{ targets: ['a'], values: { visible: 1 }, duration: 1 }] }],
        }),
      ),
    ).toThrow(/Sequences cannot drive visible/)
    expect(() =>
      compileMotion(
        spec({
          presets: [{ id: 'j', target: 'a', verb: 'jitter', property: 'visible', period: 1 }],
        }),
      ),
    ).toThrow(/Presets cannot drive visible/)
    expect(scaleMotion(m, 2).tracks[0]!.keys.map((k) => k.value)).toEqual([0, 1, 0])
  })
})
