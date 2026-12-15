import { z } from 'zod'
import {
  finite,
  hex,
  unit,
  signed,
  pair,
  group,
  path,
  oval,
  star,
  M,
  Q,
  L,
  Z,
  type Drawing,
  type Point,
} from './art'
import { eye, mouth, brow, nose, ear, cheek } from './features'
import { surface } from './surface'
import { hair } from './hair'
import { castShadow } from './cast'
import { accessory } from './accessory'
import type { Group, Shape } from '../ir/types'

export const portrait = z
  .object({
    type: z.literal('Portrait'),
    turn: finite.min(-48).max(48).default(0),
    pitch: finite.min(-18).max(18).default(0),
    eyeSpacing: finite.min(0.9).max(1.1).default(1),
    gaze: eye.shape.gaze,
    openness: unit.default(1),
    mouthOpen: unit.default(0.61),
    smile: signed.default(0.78),
    browTilt: signed.default(0.16),
    poses: eye.shape.poses,
    mouthPoses: mouth.shape.poses,
    irisColor: eye.shape.irisColor,
    skin: hex.default('#fff0d9'),
    shade: hex.default('#fa9a7e'),
    ink: hex.default('#231638'),
    rootColor: hair.shape.rootColor,
    tipColor: hair.shape.tipColor,
    streak: hair.shape.light,
    accent: accessory.shape.accent,
    key: surface.shape.key.default([-0.54, 0.46, 1]),
    hairstyle: z.enum(['sweep', 'bob', 'bare']).default('sweep'),
    cast: z.enum(['drawn', 'auto', 'off']).default('drawn'),
    earcup: z.enum(['left', 'right', 'off']).default('off'),
    pin: z.enum(['star', 'orbit', 'bolt', 'off']).default('off'),
    wind: pair.default([0, 0]),
    tick: hair.shape.tick,
    seed: finite.int().min(0).max(100000).default(16),
  })
  .strict()

// The skull stays in a local y-up frame. Features sit on a shallow curved
// facial plane. Screen side stays stable through the front view.
export function drawPortrait(id: string, r: z.infer<typeof portrait>): Drawing {
  if (id.length > 39) throw Error('Keep Portrait IDs to 39 characters for generated component names')
  const parts: Shape[] = [],
    marks: Record<string, Point> = {},
    targets: Record<string, string> = {}
  const angle = (r.turn * Math.PI) / 180,
    turn = Math.sin(angle),
    pitch = (r.pitch * Math.PI) / 180,
    lift = Math.sin(pitch),
    // Rotate each height at its own depth. The nose travels further than the sockets.
    height = (y: number, depth: number) => y * Math.cos(pitch) + depth * lift,
    k = r.ink
  const name = (suffix: string) => id + '-' + suffix
  function add(key: string, design: NonNullable<Group['design']>, x = 0, y = 0, sx = 1, sy = sx, rotate = 0) {
    const layer = group(name(key), [])
    layer.design = design
    layer.transform = { translate: { x, y }, scale: { x: sx, y: sy }, rotate }
    marks[key] = [x, y]
    targets[key] = layer.id!
    parts.push(layer)
  }
  let count = 0
  function lock(key: string, flow: number[], widths: number[], highlight = 0.32, moving = false) {
    add(
      key,
      hair.parse({
        type: 'HairLock',
        flow: flow.map((v, i) => (i % 2 ? v + (moving ? 0.06 : 0.27) * lift * (1 - i / 10) : v)),
        widths,
        highlight,
        ink: k,
        seed: r.seed + count++,
        rootColor: r.rootColor,
        tipColor: r.tipColor,
        light: r.streak,
        wind: moving ? r.wind : [0, 0],
        tick: moving ? r.tick : 0,
        flyaways: moving ? 2 : 0,
        strands: 3,
      }),
    )
  }
  if (r.hairstyle !== 'bare') {
    parts.push(oval(name('crown'), 0, 0.16, 0.938, 1.068, r.rootColor, k, 0.025))
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'west' : 'east'
      lock(
        s + 'Back',
        [side * 0.29, 0.95, side * 1.32, 0.65, side * 0.98, -0.76, side * 0.36, -0.98],
        [0.08, 0.39, 0.4, 0.34, 0],
        0.24,
        true,
      )
      if (r.hairstyle === 'sweep')
        lock(
          s + 'Wisp',
          [side * 0.54, 0.92, side * 1.03, 0.64, side * 0.84, -0.65, side * 1.24, -0.57],
          [0.045, 0.22, 0.22, 0.14, 0],
          0.42,
          true,
        )
    }
  }
  for (const side of [-1, 1])
    add(
      side < 0 ? 'earL' : 'earR',
      ear.parse({ type: 'Ear', ink: k, skin: r.skin, shadow: r.shade }),
      side * (0.788 - 0.135 * turn * turn) - 0.127 * turn,
      height(-0.245, -0.13),
      -side * 0.239,
      0.244,
    )
  add(
    'face',
    surface.parse({
      type: 'Surface',
      axis: [0, 1.035, 0, height(-0.972, 0.25)],
      radii: [0.192, 0.538, 0.721, 0.795, 0.828, 0.84, 0.84, 0.819, 0.779, 0.716, 0.602, 0.446, 0.274, 0.027],
      offsets: [0, 0, 0.035 * turn, 0.12 * turn, 0.29 * turn],
      key: r.key,
      base: r.skin,
      shade: r.shade,
      gloss: '#fffdf6',
      ink: k,
      lineWidth: 0.018,
      cutoff: -0.085,
      sheen: 0,
    }),
  )
  const plane: Record<string, number> = {}
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R',
      mirror = -side
    const theta = side * 0.454 * r.eyeSpacing + angle * 0.59
    const x = 0.807 * Math.sin(theta),
      y = height(-0.136, 0.46 * Math.cos(theta)) + 0.023 * side * turn
    const width = Math.min(0.311, 0.316 * Math.cos(theta) * (1 - 0.3 * Math.max(0, side * turn)))
    plane[label] = width
    add(
      'cheek' + label,
      cheek.parse({ type: 'Cheek', strength: 0.63 }),
      x + side * 0.048,
      height(-0.395, 0.41 * Math.cos(theta)),
      width * 1.02,
      0.251,
    )
    const color = r.key[0] * mirror > 0 ? 'right' : 'left'
    add(
      'eye' + label,
      eye.parse({
        type: 'Eye',
        ink: k,
        openness: r.openness,
        irisColor: r.irisColor,
        irisSize: 0.528,
        curvature: 0.76,
        tilt: 0.21,
        lightSide: color,
        glintOffset: Math.max(-1, Math.min(1, -r.key[0] * mirror * 2.5)),
        gaze: [r.gaze[0] * mirror, r.gaze[1]],
        poses: r.poses,
      }),
      x,
      y,
      width * mirror,
      0.301,
    )
    add(
      'brow' + label,
      brow.parse({ type: 'Brow', ink: k, weight: 0.103, tilt: r.browTilt, arch: 0.448 }),
      x,
      height(0.122, 0.418 * Math.cos(theta)),
      width * 0.852 * mirror,
      0.22,
    )
    for (let i = 0; i < 5; i++) {
      const cx = x + side * width * (0.033 + i * 0.092),
        cy = height(-0.395, 0.41 * Math.cos(theta))
      parts.push(
        path(
          name('flush' + label + i),
          [M(cx - 0.009, cy - 0.005), L(cx + 0.012, cy + 0.038)],
          'none',
          '#f47471',
          0.005,
        ),
      )
    }
  }
  add(
    'nose',
    nose.parse({ type: 'Nose', shadow: r.shade, turn: Math.max(-1, Math.min(1, turn * 2 + 0.16)) }),
    0.592 * turn,
    height(-0.38, 0.56 * Math.cos(angle)),
    0.078,
  )
  add(
    'mouth',
    mouth.parse({ type: 'Mouth', ink: k, openness: r.mouthOpen, poses: r.mouthPoses, smile: r.smile }),
    0.453 * turn,
    height(-0.556, 0.407 * Math.cos(angle)),
    0.26 * Math.cos(angle),
    0.256 * Math.cos(pitch),
  )
  if (r.hairstyle !== 'bare') {
    const part = -0.205 + 0.24 * turn
    const cast = group(
      name('cast'),
      [
        path(
          'shadow-' + name('fringe'),
          [
            M(-0.95, 0.07),
            Q(-0.38, 0.2, part, 0.56),
            Q(0.22, 0.18, 0.877, 0.11),
            L(0.92, 1.22),
            L(-0.92, 1.22),
            Z,
          ],
          r.shade,
        ),
      ],
      name('face-boundary'),
    )
    if (r.cast === 'drawn') parts.push(cast)
    if (r.cast === 'auto') {
      const layer = group(name('cast'), [])
      const casters = ['sweep', 'fringe', 'under', 'side', 'curl', 'parting'].map(name)
      if (r.earcup !== 'off') casters.push(name('audio-center-cushion'))
      layer.design = castShadow.parse({
        type: 'CastShadow',
        caster: casters.join(' '),
        receiver: name('face'),
        separation: 0.14,
        tint: r.shade,
        strength: 0.89,
      })
      parts.push(layer)
    }
    lock(
      'under',
      [part, 0.985, -0.184, 0.72, -0.738, 0.541, -0.735, 0.072],
      [0.192, 0.383, 0.272, 0.101, 0],
      0.34,
    )
    lock('sweep', [part, 1.057, 0.383, 1.068, 0.42, 0.16, 1.01, 0.162], [0.16, 0.422, 0.356, 0.214, 0], 0.237)
    lock(
      'side',
      [part, 1.067, -0.98, 0.964, -0.62, 0.085, -0.967, -0.381],
      [0.13, 0.453, 0.287, 0.22, 0],
      0.285,
    )
    lock(
      'fringe',
      [part, 1.042, part + 0.014, 0.645, 0.126, 0.346, 0.458, 0.172],
      [0.124, 0.33, 0.261, 0.137, 0],
      0.285,
    )
    lock(
      'curl',
      [part, 1.063, -0.24, 0.747, -0.43, 0.302, -0.67, 0.145],
      [0.063, 0.302, 0.184, 0.093, 0],
      0.351,
    )
    if (r.hairstyle === 'sweep') {
      lock('crest', [part, 1.066, -0.512, 1.391, -0.88, 1.05, -0.949, 0.767], [0.009, 0.052, 0.058, 0.03, 0])
      lock(
        'flick',
        [0.746, 0.436, 0.896, 0.11, 0.792, -0.398, 1.085, -0.273],
        [0.13, 0.21, 0.144, 0],
        0.44,
        true,
      )
    }
    lock(
      'parting',
      [part, 1.06, part + 0.194, 1.001, 0.19, 0.35, 0.652, 0.25],
      [0.011, 0.064, 0.093, 0],
      0.348,
    )
    parts.push(star(name('spark'), part - 0.26, 0.85 + 0.2 * lift, 0.099, '#ffffff'))
  }
  if (r.earcup !== 'off') {
    const side = r.earcup === 'left' ? -1 : 1
    add(
      'audio',
      accessory.parse({
        type: 'Accessory',
        boom: r.earcup,
        emblem: 'orbit',
        aspect: 0.82,
        accent: r.accent,
        ink: k,
      }),
      side * 0.928 + 0.096 * turn,
      height(-0.237, -0.07),
      0.314 * (1 - 0.42 * Math.max(0, side * turn)),
      0.348,
      side * 3,
    )
  }
  if (r.pin !== 'off') {
    const side = r.earcup === 'right' ? -1 : 1
    add(
      'clip',
      accessory.parse({
        type: 'Accessory',
        preset: 'pin',
        emblem: r.pin,
        aspect: 1,
        ticks: 0,
        accent: r.accent,
        ink: k,
      }),
      side * 0.63 + 0.14 * turn,
      height(0.68, 0.21),
      0.147,
      0.147,
      -side * 32,
    )
  }
  return { parts, controls: { marks, targets, eyeWidths: plane, turn: r.turn, pitch: r.pitch } }
}
