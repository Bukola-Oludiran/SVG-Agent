import { parseMotion } from './schema'
import type {
  Keyframe,
  MotionSpec,
  Preset,
  Property,
  PropertyTrack,
  Sample,
} from './types'
export * from './types'
export { parseMotion, parseProject, validateMesh } from './schema'
export function easing(name: string | undefined, t: number): number {
  switch (name) {
    case 'power1.in':
      return t * t
    case 'power1.out':
      return 1 - (1 - t) ** 2
    case 'hold':
      return t < 1 ? 0 : 1
    case 'sine.inOut':
      return (1 - Math.cos(Math.PI * t)) / 2
    case 'sine.in':
      return 1 - Math.cos((t * Math.PI) / 2)
    case 'sine.out':
      return Math.sin((t * Math.PI) / 2)
    case 'power2.in':
      return t ** 3
    case 'power2.out':
      return 1 - (1 - t) ** 3
    case 'power2.inOut':
      return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
    case 'power3.in':
      return t ** 4
    case 'power3.out':
      return 1 - (1 - t) ** 4
    case 'back.out(2)':
      return 1 + 3 * (t - 1) ** 3 + 2 * (t - 1) ** 2
    default:
      return t
  }
}
export const restValue = (p: Property): number =>
  ['scaleX', 'scaleY', 'opacity'].includes(p) ? 1 : 0
export function sampleKeys(keys: Keyframe[], time: number): number {
  if (time <= keys[0]!.time) return keys[0]!.value
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!,
      b = keys[i]!
    if (time <= b.time)
      return (
        a.value +
        (b.value - a.value) *
          easing(a.ease, (time - a.time) / (b.time - a.time))
      )
  }
  return keys[keys.length - 1]!.value
}
function rng(seed: number): () => number {
  let a = seed | 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function trackSeed(seed: number, id: string): number {
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  return seed
}
export function presetTracks(p: Preset): PropertyTrack[] {
  const amount = p.amount ?? (p.verb === 'breathe' ? 0.02 : 5)
  const ease = p.ease ?? 'sine.inOut'
  const pivot =
    p.pivot ??
    (p.verb === 'wag'
      ? { kind: 'root' as const }
      : p.verb === 'limb'
        ? { kind: 'joint' as const, target: p.anchor ?? 'torso' }
        : { kind: 'box' as const, x: 0.5, y: p.verb === 'breathe' ? 1 : 0.5 })
  const make = (
    property: Property,
    values: number[],
    times = [0, p.period / 2, p.period],
  ): PropertyTrack => ({
    id: `${p.id}:${property}`,
    target: p.target,
    property,
    pivot,
    delay: p.delay,
    repeat: true,
    keys: values.map((value, i) => ({ time: times[i]!, value, ease })),
  })
  switch (p.verb) {
    case 'bob':
      return [make('y', [0, amount, 0])]
    case 'breathe':
      return [make('scaleY', [1, 1 + amount, 1])]
    case 'fade':
      return [make('opacity', [p.from ?? 1, p.to ?? 0.3, p.from ?? 1])]
    case 'float':
      return [
        make(
          'y',
          [-amount / 3, amount / 6, (amount * 2) / 3],
          [0, (p.period * 1.2) / 2.6, p.period],
        ),
        make('opacity', [0, 1, 0], [0, (p.period * 1.2) / 2.6, p.period]),
      ].map((t) => ({
        ...t,
        timeEase: p.ease ?? 'sine.out',
        keys: t.keys.map((k) => ({ ...k, ease: 'linear' })),
      }))
    case 'blink':
      return []
    default:
      return [make('rotation', [-amount, amount, -amount])]
  }
}
export interface CompiledMotion {
  spec: MotionSpec
  tracks: PropertyTrack[]
  sample(time: number): Sample[]
}
export function compileMotion(input: unknown): CompiledMotion {
  const spec = parseMotion(input)
  const tracks = [
    ...spec.tracks.map((t) => structuredClone(t)),
    ...spec.presets.flatMap(presetTracks),
  ]
  for (const sequence of spec.sequences) {
    const labels = new Map<string, number>()
    const groups = new Map<string, { track: PropertyTrack; end: number }>()
    let cursor = 0
    for (const step of sequence.steps) {
      let start = cursor
      if (typeof step.at === 'number') start = step.at
      if (typeof step.at === 'string') {
        const match = /^([^+]+?)(?:\+=([\d.]+))?$/.exec(step.at)
        if (!match || !labels.has(match[1]!))
          throw new Error(`Unknown sequence label ${step.at}`)
        start = labels.get(match[1]!)! + Number(match[2] ?? 0)
      }
      for (const target of step.targets)
        for (const [property, value] of Object.entries(step.values) as [
          Property,
          number,
        ][]) {
          const key = `${target}\0${property}`
          let group = groups.get(key)
          if (!group) {
            group = {
              track: {
                id: `${sequence.id}:${target}:${property}`,
                target,
                property,
                keys: [{ time: 0, value: restValue(property) }],
                pivot: step.pivot,
                delay: sequence.delay,
                repeat: sequence.repeat ?? true,
                repeatDelay: sequence.repeatDelay,
              },
              end: 0,
            }
            groups.set(key, group)
          }
          if (start < group.end - 1e-9)
            throw new Error(
              `Overlapping sequence steps for ${target}/${property}`,
            )
          if (JSON.stringify(group.track.pivot) !== JSON.stringify(step.pivot))
            throw new Error('A sequence channel must keep the same pivot')
          if (Math.abs(start - group.end) < 1e-9) start = group.end
          const ks = group.track.keys,
            last = ks[ks.length - 1]!
          if (last.time < start)
            ks.push({ time: start, value: last.value, ease: step.ease })
          else last.ease = step.ease
          ks.push({ time: start + step.duration, value, ease: 'hold' })
          group.end = start + step.duration
        }
      cursor = Math.max(cursor, start + step.duration)
      if (step.label) {
        if (labels.has(step.label))
          throw new Error(`Duplicate label ${step.label}`)
        labels.set(step.label, start + step.duration)
      }
    }
    for (const { track } of groups.values()) {
      const last = track.keys[track.keys.length - 1]!
      if (last.time < cursor)
        track.keys.push({ time: cursor, value: last.value })
      tracks.push(track)
    }
  }
  const ownership = new Set<string>()
  const claim = (target: string, property: Property) => {
    const k = `${target}\0${property}`
    if (ownership.has(k))
      throw new Error(`Conflicting tracks: ${target}/${property}`)
    ownership.add(k)
  }
  tracks.forEach((t) => claim(t.target, t.property))
  const blinks = spec.presets
    .filter((p) => p.verb === 'blink')
    .map((p) => {
      claim(p.target, 'scaleY')
      const random = rng(trackSeed(spec.seed, p.id)),
        starts = [0.5 + random() * 1.5],
        gap = p.gap ?? [2.2, 4.8]
      return { p, starts, random, gap }
    })
  return {
    spec,
    tracks,
    sample(time) {
      if (!Number.isFinite(time) || time < 0)
        throw new Error('Seek time must be finite and nonnegative')
      const result: Sample[] = []
      for (const t of tracks) {
        let local = time - (t.delay ?? 0)
        if (local < 0) continue
        const end = t.keys[t.keys.length - 1]!.time,
          cycle = end + (t.repeatDelay ?? 0)
        if (t.repeat && cycle > 0) local %= cycle
        if (t.timeEase && end > 0 && local < end)
          local = easing(t.timeEase, local / end) * end
        result.push({
          target: t.target,
          property: t.property,
          value: sampleKeys(t.keys, local),
          pivot: t.pivot,
        })
      }
      for (const { p, starts, random, gap } of blinks) {
        const local = time - (p.delay ?? 0)
        if (local < 0) continue
        while (starts[starts.length - 1]! < local)
          starts.push(
            starts[starts.length - 1]! +
              0.17 +
              gap[0] +
              random() * (gap[1] - gap[0]),
          )
        let lo = 0,
          hi = starts.length
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          if (starts[mid]! <= local) lo = mid + 1
          else hi = mid
        }
        const elapsed = lo ? local - starts[lo - 1]! : -1
        const closed = p.closed ?? 0.1
        const value =
          elapsed < 0 || elapsed > 0.17
            ? 1
            : elapsed <= 0.07
              ? 1 + (closed - 1) * easing('power2.in', elapsed / 0.07)
              : closed +
                (1 - closed) * easing('power2.out', (elapsed - 0.07) / 0.1)
        result.push({
          target: p.target,
          property: 'scaleY',
          value,
          pivot: p.pivot ?? { kind: 'box', x: 0.5, y: 0.55 },
        })
      }
      return result
    },
  }
}
/** Bake a preset over the editor range; replace rather than layering it over its generated tracks. */
export function convertPreset(spec: MotionSpec, id: string): MotionSpec {
  const p = spec.presets.find((t) => t.id === id)
  if (!p) throw new Error('Preset not found')
  let tracks = presetTracks(p)
  if (p.verb === 'blink') {
    const random = rng(trackSeed(spec.seed, p.id)),
      gap = p.gap ?? [2.2, 4.8]
    const keys: Keyframe[] = [{ time: 0, value: 1, ease: 'hold' }]
    let start = 0.5 + random() * 1.5
    const end = spec.previewDuration + Math.max(0, -(p.delay ?? 0))
    while (start <= end) {
      keys.push(
        { time: start, value: 1, ease: 'power2.in' },
        { time: start + 0.07, value: p.closed ?? 0.1, ease: 'power2.out' },
        { time: start + 0.17, value: 1, ease: 'hold' },
      )
      start += 0.17 + gap[0] + random() * (gap[1] - gap[0])
    }
    tracks = [
      {
        id: `${id}:scaleY`,
        target: p.target,
        property: 'scaleY',
        delay: p.delay,
        pivot: p.pivot ?? { kind: 'box', x: 0.5, y: 0.55 },
        keys,
      },
    ]
  }
  return {
    ...spec,
    presets: spec.presets.filter((t) => t.id !== id),
    tracks: [...spec.tracks, ...tracks],
  }
}
