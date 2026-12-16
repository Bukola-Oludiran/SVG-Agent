import {
  clamp,
  lerp,
  mix,
  smooth,
  surfaceById,
  type XY,
  type Course,
  type Surface,
  type Jump,
} from './plan'

// X points down the course, Y points down the page. Local coordinates are in
// body units. A planted foot owns a world point until its scheduled release.
export const feet = ['fore', 'farFore', 'rear', 'farRear'] as const
export type Foot = (typeof feet)[number]
export type Target = {
  point: XY
  support?: string
  wall?: boolean
  roll?: [number, number]
}
export type Stance = Record<Foot, Target>
export interface KeyPose {
  hip: XY
  shoulder: XY
  arch: number
  neck: number
  pitch: number
  tail: number
}
export interface Moment extends KeyPose {
  frame: number
  beat: string
  phase: string
  origin: XY
  feet: Stance
}
export function world(p: Course, o: XY, a: XY): XY {
  return [o[0] + p.direction * p.body.scale * a[0], o[1] + p.body.scale * a[1]]
}
const glide = (x: number, y: number): Target => ({ point: [x, y] })
const pin = (s: Surface, x: number, y = 0, wall = false): Target => ({
  point: [x, y],
  support: s.id,
  ...(wall ? { wall } : {}),
})
const rest = (s: Surface): Stance => ({
  fore: pin(s, 38),
  farFore: pin(s, 56),
  rear: pin(s, -46),
  farRear: pin(s, -27),
})
const built = (
  hip: XY,
  shoulder: XY,
  arch: number,
  neck: number,
  pitch: number,
  tail: number,
): KeyPose => ({ hip, shoulder, arch, neck, pitch, tail })
const alert = built([-36, -55], [34, -55], 4, 22, 0, 46)
const loaded = built([-26, -44], [27, -40], 12, 13, 3, 19)
const brace = built([-27, -40], [27, -30], 7, 10, -8, -4)
const push = built([-34, -45], [34, -78], -1, 16, -18, -13)
// A landing starts with an almost straight foreleg. Let the hip and
// trailing hock stay up while the shoulder takes the first two frames.
const reach = built([-39, -77], [28, -50], 0, 14, 15, 10)
const trail: XY = [-82, -32],
  farTrail: XY = [-56, -23],
  otherFore: XY = [82, -12]
const crouch = built([-29, -40], [32, -31], 12, 8, 13, 55)
const blend = (a: KeyPose, b: KeyPose, t: number) =>
  built(
    lerp(a.hip, b.hip, t),
    lerp(a.shoulder, b.shoulder, t),
    mix(a.arch, b.arch, t),
    mix(a.neck, b.neck, t),
    mix(a.pitch, b.pitch, t),
    mix(a.tail, b.tail, t),
  )

// Ordered local pose knots. An exact knot always returns its authored value.
function curve<T>(
  f: number,
  knots: [number, T][],
  tween: (a: T, b: T, t: number) => T,
) {
  const i = knots.findIndex(([x]) => f <= x)
  if (i <= 0) return knots[i < 0 ? knots.length - 1 : 0]![1]
  const [l, a] = knots[i - 1]!,
    [r, b] = knots[i]!
  return tween(a, b, (f - l) / (r - l))
}
const stroke = (f: number, keys: [number, XY][]) => curve(f, keys, lerp)
function standing(s: Surface, t: number) {
  const breathe = Math.sin((t * Math.PI) / 28)
  return {
    ...alert,
    shoulder: [34, -55 - breathe * 1.6] as XY,
    neck: 22 + breathe * 1.1,
    tail: 46 + Math.sin(t * 0.16) * 8,
    feet: rest(s),
  }
}
function loadFeet(s: Surface): Stance {
  return {
    fore: pin(s, 36),
    farFore: pin(s, 53),
    rear: pin(s, -17),
    farRear: pin(s, 0),
  }
}
// Use one phase clock for the spine and staggered clocks for the paws. Both
// suspended phases need their own drawings. The feet cross under a rounded
// back, then separate as the spine straightens in the next suspension.
const cycle: [number, KeyPose][] = [
  [0, built([-24, -50], [24, -50], 17, 14, 4, 14)],
  [2, built([-28, -39], [31, -48], 8, 11, -6, 3)],
  [3.5, built([-36, -45], [38, -59], 0, 10, -6, -4)],
  [5, built([-42, -59], [42, -55], -4, 10, 3, -7)],
  [6.5, built([-38, -61], [37, -42], 2, 9, 10, 6)],
  [8, built([-32, -55], [30, -36], 10, 9, 8, 19)],
  [10, built([-25, -54], [25, -51], 17, 12, 5, 24)],
  [12, built([-24, -50], [24, -50], 17, 14, 4, 14)],
]
function gallop(
  s: Surface,
  t: number,
  frames: number,
  strides: number,
  distance: number,
  loading: boolean,
  rolling: boolean,
  preRoll: number,
) {
  const period = frames / strides
  const ramp = 2.5,
    slow = loading ? 0.35 : 1
  const ease = (f: number) =>
    rolling ? f : f < ramp ? (f * f) / (2 * ramp) : f - ramp * 0.5
  const before = ease(preRoll)
  const total = frames - ramp * 0.5 * ((rolling ? 0 : 1) + slow) - before
  const travel = (f: number) =>
    (distance *
      (ease(f) -
        before -
        slow *
          (frames - f < ramp ? (ramp - frames + f) ** 2 / (2 * ramp) : 0))) /
    total
  const x = travel(t)
  const ph = (12 * t) / period,
    a = ph % 12
  const phase =
    a < 3.5 ? 'drive' : a < 6 ? 'extended' : a < 9 ? 'catch' : 'gathered'
  const from = rolling ? 1 : clamp(t / 3),
    to = clamp(1 - (frames - t) / 3)
  const base = blend(
    blend(alert, curve(a, cycle, blend), from),
    loading ? loaded : alert,
    to,
  )
  function leg(id: Foot): Target {
    const front = id === 'fore' || id === 'farFore',
      near = id === 'fore' || id === 'rear'
    const shift = front ? (near ? 6 : 7) : near ? 2 : 1
    // Round a pair together. A fractional stride can otherwise merge
    // the two touches (for example two strides in 22 frames).
    const stride = Math.floor((ph - shift + 6) / 12) * 12
    const at = (k: number) => Math.round(((stride + k) * period) / 12)
    const follows = front ? !near : near
    const start = follows ? Math.max(at(shift), at(shift - 1) + 1) : at(shift)
    // Leave one full airborne drawing before the next pair. At the
    // shortest stride the second contact lasts only one exposure.
    const last = start + Math.max(1, Math.round(period / 12))
    const end = follows
      ? Math.max(start, Math.min(last, at(front ? 13 : 6) - 2))
      : last
    // Pin in world space. The take's speed only changes where each pad lands.
    const anchor =
      start === 1 && !rolling
        ? rest(s)[id].point[0]
        : travel((start + end) / 2) + (front ? 38 : -26) + (follows ? 4 : -4)
    const r = (12 * (t - start)) / period,
      released = (12 * (end - start)) / period
    if (t === 0) return rest(s)[id]
    if (t === frames) return (loading ? loadFeet(s) : rest(s))[id]
    if (start >= 1 && end <= frames - 2 && t >= start && t <= end)
      return pin(s, anchor - x)
    let pt: XY
    if (front) {
      const v: XY = near ? [13, -23] : [4, -14]
      pt = stroke(r, [
        [-6, v],
        [-4, [48, -23]],
        [-2, [94, -28]],
        [-1, [76, -15]],
        [0, [anchor - travel(start), 0]],
        [released, [anchor - travel(end), 0]],
        [2.6, [1, -7]],
        [4, [-9, -20]],
        [6, v],
      ])
    } else {
      pt = stroke(r, [
        [-6, [-107, -27]],
        [-4, [-72, -15]],
        [-2, [4, -21]],
        [-1, [9, -12]],
        [0, [anchor - travel(start), 0]],
        [released, [anchor - travel(end), 0]],
        [2.5, [-79, -13]],
        [4, [-116, -26]],
        [6, [-107, -27]],
      ])
    }
    if (t < 3 && (start < 1 || t < start))
      pt = lerp(rest(s)[id].point, pt, from)
    if (to > 0) {
      const final = (loading ? loadFeet(s) : rest(s))[id].point
      pt = lerp(pt, [final[0] + distance - x, final[1]], to)
    }
    return glide(pt[0], Math.min(-2, pt[1]))
  }
  return {
    ...base,
    x,
    phase,
    feet: {
      fore: leg('fore'),
      farFore: leg('farFore'),
      rear: leg('rear'),
      farRear: leg('farRear'),
    },
  }
}

function launch(s: Surface, t: number, loadedRun: boolean) {
  const start = loadedRun ? loadFeet(s) : rest(s)
  const extend = loadedRun ? 65 : 36
  const crouching = loadedRun ? loaded : alert
  const u = clamp((t - 0.53) / 0.47)
  const x = extend * (0.16 * smooth(t / 0.53) + 0.84 * u ** 1.45)
  const body =
    t < 0.53 ? blend(crouching, brace, smooth(t / 0.53)) : blend(brace, push, u)
  const limb = (id: Foot, delay: number, tip: XY): Target => {
    const a = start[id].point[0]
    if (u <= delay) return pin(s, a - x)
    const k = (u - delay) / (1 - delay)
    const point = lerp([a - extend * (0.16 + 0.84 * delay ** 1.45), 0], tip, k)
    return glide(point[0], point[1] - Math.sin(Math.PI * k) * 9)
  }
  return {
    ...body,
    x,
    phase: t < 0.53 ? 'load' : 'push',
    feet: {
      fore: limb('fore', 0, [71, -55]),
      farFore: limb('farFore', 0.14, [51, -47]),
      rear: pin(s, start.rear.point[0] - x),
      farRear: limb('farRear', 0.79, [-80, -8]),
    },
  }
}

// Carry the hips over the last front plant. Replant the hind pair under the
// chest before extending beyond the lip. The last toe owns the takeoff mark.
function spring(s: Surface, t: number, toe: number, frames: number) {
  const k = clamp((t - 0.52) / 0.48)
  const x = t <= 0.52 ? ((toe + 14) * t) / 0.52 : toe + 14 + 75 * k ** 1.26
  const body = curve(
    t,
    [
      [0, loaded],
      [0.31, built([-25, -47], [28, -32], 14, 12, 7, 7)],
      [0.52, built([-22, -36], [24, -35], 10, 9, -8, -1)],
      [0.72, built([-24, -39], [23, -57], 6, 15, -19, -9)],
      [1, built([-27, -53], [31, -88], 0, 15, -20, -11)],
    ],
    blend,
  )
  function fore(near: boolean) {
    // Do not ask a planted ankle to stay behind a fast shoulder. Snap
    // the release to the last reachable exposure so the first departing
    // drawing cannot round to another touchdown.
    const limit = near ? 0.23 : Math.min(0.38, (0.52 * 72) / (toe + 14))
    const release =
        Math.min(Math.floor(limit * frames), Math.ceil(0.33 * frames) - 1) /
        frames,
      a = near ? 36 : 53
    if (t <= release) return pin(s, a - x)
    return {
      point: stroke(t, [
        [release, [a - ((toe + 14) * release) / 0.52, 0]],
        [0.54, near ? [38, -16] : [20, -9]],
        [0.8, near ? [67, -40] : [46, -31]],
        [1, near ? [87, -69] : [68, -55]],
      ]),
    }
  }
  function rear(near: boolean) {
    const plant = near ? 0.44 : 0.33,
      step = near ? toe : toe - 16
    if (!t) return loadFeet(s)[near ? 'rear' : 'farRear']
    if (t < plant) {
      const u = t / plant
      return glide(
        mix(near ? -17 : 0, step, u) - x,
        -Math.sin(Math.PI * u) * (near ? 12 : 9),
      )
    }
    if (near || t <= 0.8) return pin(s, step - x)
    return {
      point: stroke(t, [
        [0.8, [-68, 0]],
        [1, [-83, -14]],
      ]),
    }
  }
  return {
    ...body,
    x,
    phase: t < 0.52 ? 'load' : 'push',
    feet: {
      fore: fore(true),
      farFore: fore(false),
      rear: rear(true),
      farRear: rear(false),
    },
  }
}

function fly(t: number, from: ReturnType<typeof launch>, wall: boolean) {
  const body = curve(
    t,
    [
      [0, from],
      [0.34, built([-41, -52], [44, -65], -5, 11, -6, 14)],
      [0.66, built([-42, -59], [44, -53], -2, 11, 6, 5)],
      [1, wall ? hook : reach],
    ],
    blend,
  )
  const limb = (id: Foot, keys: [number, XY][]): Target => ({
    point: stroke(t, [[0, from.feet[id].point], ...keys]),
  })
  return {
    ...body,
    phase: t < 0.38 ? 'rise' : t < 0.62 ? 'float' : 'reach',
    feet: {
      fore: limb('fore', [
        [0.28, wall ? [108, -44] : [106, -36]],
        [0.56, wall ? [107, -33] : [105, -29]],
        [0.82, wall ? [88, -20] : [94, -16]],
        [1, wall ? [56, 0] : [71, 0]],
      ]),
      farFore: limb('farFore', [
        [0.23, wall ? [89, -35] : [96, -51]],
        [0.51, wall ? [98, -31] : [106, -43]],
        [0.83, [98, -33]],
        [1, wall ? [60, -14] : otherFore],
      ]),
      rear: limb('rear', [
        [0.23, [-116, -27]],
        [0.45, [-125, -45]],
        [0.77, wall ? [-101, -27] : [-115, -37]],
        [1, wall ? [-30, 75] : trail],
      ]),
      farRear: limb('farRear', [
        [0.21, [-104, -14]],
        [0.48, [-120, -30]],
        [0.78, wall ? [-79, -22] : [-97, -23]],
        [1, wall ? [2, 69] : farTrail],
      ]),
    },
  }
}

// Land straight into a gathered suspension. The following stride catches
// the hind feet. A fixed braking pose here would reset horizontal speed.
function runThrough(s: Surface, t: number, n: number) {
  const u = t / n,
    x = mix(-71, 49, u)
  const body = curve(
    u,
    [
      [0, reach],
      [0.28, built([-35, -59], [34, -34], 8, 8, 15, 27)],
      [0.52, built([-31, -51], [31, -36], 11, 10, 9, 31)],
      [1, cycle[0]![1]],
    ],
    blend,
  )
  function fore(near: boolean) {
    const delay = near ? 0 : 1,
      plant = near ? 0 : 19
    const release = delay + Math.round(n * 0.31)
    if (t < delay) return glide(...otherFore)
    if (t <= release) return pin(s, plant - x)
    const a = (t - release) / (n - release)
    return glide(
      mix(plant + 71 - (120 * release) / n, near ? 13 : 4, a) -
        23 * Math.sin(a * Math.PI),
      -(near ? 23 : 14) * a,
    )
  }
  const rear = (near: boolean) => ({
    point: stroke(u, [
      [0, near ? trail : farTrail],
      [0.42, near ? [-67, -24] : [-38, -19]],
      [0.79, near ? [-34, -20] : [-5, -17]],
      [1, near ? [4, -21] : [9, -12]],
    ]),
  })
  return {
    ...body,
    x,
    phase: t < 2 ? 'land' : u < 0.62 ? 'absorb' : 'gathered',
    feet: {
      fore: fore(true),
      farFore: fore(false),
      rear: rear(true),
      farRear: rear(false),
    },
  }
}

function landing(s: Surface, elapsed: number, budget: number) {
  // Keep the initial impact brisk. Spread the return to full height across
  // the available recovery. A long edit leaves an alert hold at its end.
  const settle = clamp(budget, 11, 18)
  const t = elapsed < 7 ? elapsed : 7 + 4 * clamp((elapsed - 7) / (settle - 7))
  const x = stroke(t, [
    [0, [-71, 0]],
    [2, [-32, 0]],
    [4, [2, 0]],
    [6, [31, 0]],
    [8, [53, 0]],
    [10, [62, 0]],
    [11, [62, 0]],
  ])[0]
  const body = curve(
    t,
    [
      [0, reach],
      [2, built([-35, -59], [34, -33], 7, 8, 15, 32)],
      [4, { ...crouch, hip: [-32, -52] }],
      [6, built([-28, -46], [25, -41], 13, 12, 4, 62)],
      [8, built([-31, -42], [30, -45], 8, 15, -2, 48)],
      [10, built([-36, -57], [34, -57], 3, 21, -3, 42)],
      [11, alert],
    ],
    blend,
  )
  function fore(near: boolean) {
    const delay = near ? 0 : 1,
      begin = near ? 3 : 5,
      end = delay + 7
    const touch = near ? 0 : 24,
      plant = near ? 100 : 118
    if (t < delay) return glide(...otherFore)
    if (t <= begin) return pin(s, touch - x)
    if (t >= end) return pin(s, plant - x)
    const u = (t - begin) / (end - begin)
    return glide(
      mix(touch, plant, smooth(u)) - x,
      -Math.sin(Math.PI * u) * (near ? 18 : 12),
    )
  }
  const rear = (near: boolean) => {
    const end = near ? 6 : 7,
      plant = near ? 16 : 35
    if (t >= end) return pin(s, plant - x)
    const p = stroke(t, [
      [0, near ? trail : farTrail],
      [2, near ? [-68, -22] : [-42, -17]],
      [4, near ? [-39, -11] : [-10, -13]],
      [end, [plant - (near ? 31 : 42), 0]],
    ])
    return glide(...p)
  }
  return {
    ...body,
    x,
    phase: t < 2 ? 'land' : t < 6 ? 'absorb' : 'recover',
    feet: {
      fore: fore(true),
      farFore: fore(false),
      rear: rear(true),
      farRear: rear(false),
    },
  }
}

const hook = built([-18, 18], [26, -35], 4, 18, -10, 2)
// A high lip is a different action from a ballistic landing. Keep a front
// paw hooked over the top while the trailing pads push against the face.
function vault(s: Surface, t: number, inset: number) {
  const x = stroke(t, [
    [0, [-56, 0]],
    [2, [-48, 0]],
    [4, [-37, 0]],
    [6, [-18, 0]],
    [8, [6, 0]],
    [10, [30, 0]],
    [12, [52, 0]],
    [14, [62, 0]],
  ])[0]
  const body = curve(
    t,
    [
      [0, hook],
      [2, built([-11, 14], [23, -37], 3, 13, 1, 6)],
      [4, built([-17, 0], [24, -41], 7, 12, -7, -4)],
      [6, built([-24, -26], [23, -44], 9, 12, -6, -22)],
      [8, built([-30, -46], [30, -49], 12, 13, 1, -10)],
      [10, { ...loaded, shoulder: [27, -35] }],
      [12, built([-30, -48], [31, -51], 6, 17, -4, 30)],
      [14, alert],
    ],
    blend,
  )
  const fore = (near: boolean) => {
    const b = near ? 5 : 8,
      end = b + 4,
      plant = near ? 75 : 118
    if (near && t > 10) {
      if (t >= 13) return pin(s, 100 - x)
      const u = (t - 10) / 3
      return glide(mix(75, 100, u) - x, -8 * Math.sin(Math.PI * u))
    }
    const touch = near ? 0 : 18
    if (!near && !t) return glide(60, -14)
    if (t <= b) return pin(s, touch - x)
    if (t >= end) return pin(s, plant - x)
    const u = (t - b) / (end - b)
    return glide(mix(touch, plant, smooth(u)) - x, -17 * Math.sin(Math.PI * u))
  }
  const rear = (near: boolean) => {
    const y = near ? 48 : 62,
      plant = near ? 16 : 35,
      start = near ? 2 : 1,
      end = near ? 4 : 3
    if (t < start)
      return {
        point: lerp(near ? [-30, 75] : [2, 69], [-inset - x, y], t / start),
      }
    if (t <= end) return pin(s, -inset - x, y, true)
    if (t >= (near ? 11 : 12)) return pin(s, plant - x)
    return {
      point: stroke(t, [
        [end, [-inset - (near ? -37 : -42.5), y]],
        [6, [-inset - 2, near ? 28 : 13]],
        [8, [-inset - 17, near ? -2 : -15]],
        [9, [-inset - 10, near ? -12 : -19]],
        [near ? 11 : 12, [plant - (near ? 41 : 52), 0]],
      ]),
    }
  }
  return {
    ...body,
    x,
    phase:
      t < 2 ? 'hook' : t < 5 ? 'wall-push' : t < 10 ? 'pull-over' : 'recover',
    feet: {
      fore: fore(true),
      farFore: fore(false),
      rear: rear(true),
      farRear: rear(false),
    },
  }
}

export function choreograph(p: Course) {
  const moments: Moment[] = []
  const scale = p.body.scale,
    d = p.direction * scale
  let x = p.start.x,
    s = surfaceById(p, p.start.on),
    start = 0
  for (const [i, b] of p.beats.entries()) {
    const n = b.until - start
    const previous = p.beats[i - 1]
    const runIn = previous?.kind === 'run'
    const rolling = previous?.kind === 'leap' && previous.exit === 'run'
    const next = p.beats[i + 1]?.kind
    const runOut = next === 'leap' || next === 'climb'
    const base = x
    function jump(a: Jump, frame: number): Moment {
      const to = surfaceById(p, a.on),
        wall = a.kind === 'climb'
      const row = { frame, beat: a.id }
      const margin = ((p.direction === 1 ? s.right : s.left) - base) / d
      const edge =
        !wall &&
        a.launch !== 'standing' &&
        runIn &&
        margin >= 60 &&
        margin <= 108 &&
        (a.paw - base) / d >= 260
      const load = (u: number) =>
        edge ? spring(s, u, margin - 12, a.off - start) : launch(s, u, runIn)
      if (frame <= a.off) {
        const key = load((frame - start) / (a.off - start))
        return { ...row, ...key, origin: [base + d * key.x, s.y] }
      }
      if (frame < a.land) {
        const u = (frame - a.off) / (a.land - a.off),
          from = load(1)
        const ox = mix(base + d * from.x, a.paw - d * (wall ? 56 : 71), u)
        const oy = mix(s.y, to.y, u) - 4 * a.rise * u * (1 - u)
        return { ...row, ...fly(u, from, wall), origin: [ox, oy] }
      }
      const t = frame - a.land
      const k = wall
        ? vault(to, t, (a.paw - (p.direction > 0 ? to.left : to.right)) / d)
        : a.exit === 'run'
          ? runThrough(to, t, a.until - a.land)
          : landing(to, t, a.until - a.land)
      return { ...row, ...k, origin: [a.paw + k.x * d, to.y] }
    }
    for (let frame = start + (i ? 1 : 0); frame <= b.until; frame++) {
      const t = frame - start
      if (b.kind === 'hold')
        moments.push({
          ...standing(s, t),
          frame,
          beat: b.id,
          phase: 'hold',
          origin: [x, s.y],
        })
      else if (b.kind === 'run') {
        const pre = i === 0 ? p.start.preRoll : 0
        const k = gallop(
          s,
          t + pre,
          n + pre,
          b.strides,
          (b.x - base) / d,
          runOut,
          rolling,
          pre,
        )
        moments.push({ ...k, frame, beat: b.id, origin: [base + d * k.x, s.y] })
      } else moments.push(jump(b, frame))
    }
    x = moments.at(-1)!.origin[0]
    if (b.kind === 'leap' || b.kind === 'climb') s = surfaceById(p, b.on)
    start = b.until
  }
  return moments
}
