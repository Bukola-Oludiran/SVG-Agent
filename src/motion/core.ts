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
const DEFAULT_AMOUNT: Partial<Record<Preset['verb'], number>> = {
  breathe: 0.02,
  squash: 0.1,
}
const isFactor = (p: Property) => ['scaleX', 'scaleY', 'opacity'].includes(p)
/** Expand a preset into keyed tracks. `follow` depends on other channels and is baked by compileMotion. */
export function presetTracks(p: Preset, seed = 1): PropertyTrack[] {
  const jitterProperty = p.property ?? 'rotation'
  const amount =
    p.amount ??
    DEFAULT_AMOUNT[p.verb] ??
    (p.verb === 'jitter'
      ? jitterProperty === 'opacity'
        ? 0.3
        : isFactor(jitterProperty)
          ? 0.05
          : 3
      : 5)
  const ease = p.ease ?? 'sine.inOut'
  const pivot =
    p.pivot ??
    (p.verb === 'wag'
      ? { kind: 'root' as const }
      : p.verb === 'limb'
        ? { kind: 'joint' as const, target: p.anchor ?? 'torso' }
        : {
            kind: 'box' as const,
            x: 0.5,
            y: ['breathe', 'squash', 'jitter'].includes(p.verb) ? 1 : 0.5,
          })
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
    case 'squash':
      // Stretch by `amount` (negative squashes); scaleX follows as 1/scaleY, keeping the area.
      return [{ ...make('scaleY', [1, 1 + amount, 1]), preserveVolume: true }]
    case 'jitter': {
      // Straight-ahead irregularity (fire, smoke, loose hair): seeded, so every seek agrees.
      const random = rng(trackSeed(seed, p.id)),
        count = Math.max(2, Math.round(p.period * (p.rate ?? 6))),
        values = Array.from({ length: count }, () => {
          const r = random()
          if (jitterProperty === 'opacity') return Math.max(0, 1 - amount * r)
          return (isFactor(jitterProperty) ? 1 : 0) + amount * (2 * r - 1)
        })
      values.push(values[0]!)
      return [
        make(
          jitterProperty,
          values,
          values.map((_, i) => (p.period * i) / count),
        ),
      ]
    }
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
    case 'follow':
      return []
    default:
      return [make('rotation', [-amount, amount, -amount])]
  }
}
/** Local time of a track at document time, or undefined before its delay. Steps quantize document time. */
function trackTime(
  t: PropertyTrack,
  time: number,
  docSteps?: number,
): number | undefined {
  const steps = t.steps ?? docSteps ?? 0
  if (steps > 0) time = Math.floor(time * steps + 1e-9) / steps
  let local = time - (t.delay ?? 0)
  if (local < 0) return undefined
  const end = t.keys[t.keys.length - 1]!.time,
    cycle = end + (t.repeatDelay ?? 0)
  if (t.repeat && cycle > 0) local %= cycle
  if (t.timeEase && end > 0 && local < end)
    local = easing(t.timeEase, local / end) * end
  return local
}
export function sampleTrack(
  t: PropertyTrack,
  time: number,
  docSteps?: number,
): number | undefined {
  const local = trackTime(t, time, docSteps)
  if (local === undefined) return undefined
  if (t.property === 'visible' || t.property === 'paintOrder' || t.property === 'projectionFrame') {
    // The latest exposure or paint order key wins without interpolation.
    let v = t.keys[0]!.value
    for (const k of t.keys) if (k.time <= local + 1e-9) v = k.value
    return v
  }
  return sampleKeys(t.keys, local)
}
const FOLLOW_KEYS_PER_SECOND = 60
const FOLLOW_SUBSTEPS = 4
/**
 * Follow-through / drag: a damped spring chases the summed source motion; the part is driven by the
 * spring's lag. When the parent moves the tip trails; when it stops the tip overshoots and settles.
 * Baked into ordinary linear keys at compile time, so players and seeks stay pure functions of time.
 */
function bakeFollow(
  p: Preset,
  sources: PropertyTrack[],
  previewDuration: number,
): PropertyTrack {
  const property = p.property ?? 'rotation',
    omega = 2 * Math.PI * (p.frequency ?? 2.5),
    zeta = p.damping ?? 0.35,
    gain = p.gain ?? 1,
    drag = (p.mode ?? 'drag') === 'drag'
  const signal = (time: number) =>
    sources.reduce(
      (sum, t) =>
        sum + (sampleTrack(t, time) ?? restValue(t.property)) - restValue(t.property),
      0,
    )
  const settle = Math.min(20, zeta > 0 ? 5 / (zeta * omega) : 20)
  const cycles = sources.map((t) =>
    t.repeat ? t.keys[t.keys.length - 1]!.time + (t.repeatDelay ?? 0) : 0,
  )
  const loop = Math.max(...cycles)
  const loops =
    loop > 0 &&
    cycles.every((c) => {
      const ratio = c > 0 ? loop / c : NaN
      return Math.abs(ratio - Math.round(ratio)) < 1e-6
    })
  const span = loops
      ? loop
      : Math.max(
          previewDuration,
          ...sources.map((t, i) =>
            cycles[i] ? 0 : (t.delay ?? 0) + t.keys[t.keys.length - 1]!.time,
          ),
        ) + settle,
    count = Math.min(7200, Math.max(2, Math.ceil(span * FOLLOW_KEYS_PER_SECOND))),
    dt = span / count / FOLLOW_SUBSTEPS,
    warmCycles = loops ? Math.max(3, Math.ceil(settle / loop)) : 0,
    rest = restValue(property)
  let x = signal(0),
    v = 0,
    time = 0
  const step = () => {
    const target = signal(time)
    v += (omega * omega * (target - x) - 2 * zeta * omega * v) * dt
    x += v * dt
    time += dt
  }
  for (let i = 0; i < warmCycles * count * FOLLOW_SUBSTEPS; i++) step()
  const keys: Keyframe[] = []
  for (let k = 0; k <= count; k++) {
    const offset = drag ? x - signal(time) : x
    keys.push({ time: (span * k) / count, value: rest + gain * offset, ease: 'linear' })
    if (k < count) for (let i = 0; i < FOLLOW_SUBSTEPS; i++) step()
  }
  if (loops) keys[count]!.value = keys[0]!.value
  return {
    id: `${p.id}:${property}`,
    target: p.target,
    property,
    keys,
    repeat: loops,
    ...(property === 'rotation'
      ? {
          pivot:
            p.pivot ??
            (p.anchor
              ? { kind: 'joint' as const, target: p.anchor }
              : { kind: 'root' as const }),
        }
      : p.pivot
        ? { pivot: p.pivot }
        : {}),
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
    ...spec.presets.flatMap((p) => presetTracks(p, spec.seed)),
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
                ...(sequence.preserveVolume &&
                (property === 'scaleX' || property === 'scaleY')
                  ? { preserveVolume: true }
                  : {}),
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
  // Follow presets read other channels, including earlier follows (a chain), so bake in dependency order.
  const channelKey = (target: string, property: Property) =>
    `${target}\0${property}`
  const channels = new Map(tracks.map((t) => [channelKey(t.target, t.property), t]))
  let pending = spec.presets.filter((p) => p.verb === 'follow')
  const followKeys = new Set(
    pending.map((p) => channelKey(p.target, p.property ?? 'rotation')),
  )
  while (pending.length) {
    const ready = pending.filter((p) =>
      p.source!.every((s) => channels.has(channelKey(s.target, s.property))),
    )
    if (!ready.length) {
      const p = pending[0]!,
        missing = p.source!.find(
          (s) => !channels.has(channelKey(s.target, s.property)),
        )!
      throw new Error(
        followKeys.has(channelKey(missing.target, missing.property))
          ? `Cyclic follow chain at ${p.id}`
          : `Follow ${p.id}: no track drives ${missing.target}/${missing.property}`,
      )
    }
    for (const p of ready) {
      const track = bakeFollow(
        p,
        p.source!.map((s) => channels.get(channelKey(s.target, s.property))!),
        spec.previewDuration,
      )
      tracks.push(track)
      channels.set(channelKey(track.target, track.property), track)
    }
    pending = pending.filter((p) => !ready.includes(p))
  }
  const partner = (t: PropertyTrack): Property | undefined =>
    t.preserveVolume
      ? t.property === 'scaleY'
        ? 'scaleX'
        : t.property === 'scaleX'
          ? 'scaleY'
          : undefined
      : undefined
  const ownership = new Set<string>()
  const claim = (target: string, property: Property) => {
    const k = `${target}\0${property}`
    if (ownership.has(k))
      throw new Error(`Conflicting tracks: ${target}/${property}`)
    ownership.add(k)
  }
  tracks.forEach((t) => {
    claim(t.target, t.property)
    const other = partner(t)
    if (other) claim(t.target, other)
  })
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
        const value = sampleTrack(t, time, spec.steps)
        if (value === undefined) continue
        result.push({ target: t.target, property: t.property, value, pivot: t.pivot })
        const other = partner(t)
        if (other)
          result.push({
            target: t.target,
            property: other,
            value: 1 / Math.max(1e-3, value),
            pivot: t.pivot,
          })
      }
      const stepped =
        spec.steps && spec.steps > 0
          ? Math.floor(time * spec.steps + 1e-9) / spec.steps
          : time
      for (const { p, starts, random, gap } of blinks) {
        const local = stepped - (p.delay ?? 0)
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
  let tracks =
    p.verb === 'follow'
      ? compileMotion(spec).tracks.filter((t) => t.id.startsWith(`${id}:`))
      : presetTracks(p, spec.seed)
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
