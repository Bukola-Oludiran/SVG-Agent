import { z } from 'zod'
import { eyeDrawings, eyePoseIndex } from '../characters/eye-drawings'
import type { Def, Shape } from '../ir/types'
import {
  hex,
  finite,
  unit,
  signed,
  pair,
  M,
  C,
  Q,
  L,
  Z,
  gradient,
  group,
  path,
  oval,
  star,
  ink,
  type Drawing,
} from './art'

const stroke = hex.default('#21183d')
export const eye = z
  .object({
    type: z.literal('Eye'),
    irisColor: hex.default('#ff771b'),
    ink: stroke,
    glint: hex.default('#91f6ff'),
    openness: unit.default(1),
    gaze: pair.refine((a) => a.every((v) => Math.abs(v) <= 1)).default([0, 0]),
    pupilSize: finite.min(0.15).max(0.85).default(0.48),
    irisSize: finite.min(0.18).max(0.76).default(0.46),
    pupilShape: z.enum(['round', 'slit', 'diamond']).default('round'),
    curvature: finite.min(0.2).max(1.1).default(0.67),
    tilt: signed.default(0),
    lashes: finite.int().min(0).max(14).default(4),
    rays: finite.int().min(0).max(48).default(19),
    glintOffset: signed.optional(),
    lightSide: z.enum(['left', 'right']).default('left'),
    reflection: z.enum(['studio', 'soft', 'none']).default('studio'),
    poses: z.union([z.literal(1), finite.int().min(3).max(24)]).default(1),
    upperWeight: finite.min(0.1).max(0.9).default(0.76),
  })
  .strict()
export const mouth = z
  .object({
    type: z.literal('Mouth'),
    ink: stroke,
    poses: finite.int().min(1).max(12).default(1),
    lip: hex.default('#a63349'),
    openness: unit.default(0.58),
    smile: signed.default(0.7),
    teeth: unit.default(0.17),
  })
  .strict()
export const brow = z
  .object({
    type: z.literal('Brow'),
    ink: stroke,
    arch: signed.default(0.55),
    tilt: signed.default(0),
    weight: finite.min(0.01).max(0.4).default(0.13),
  })
  .strict()
export const nose = z
  .object({
    type: z.literal('Nose'),
    ink: hex.default('#a23f55'),
    shadow: hex.default('#fb987e'),
    turn: signed.default(0.6),
  })
  .strict()
export const cheek = z
  .object({ type: z.literal('Cheek'), ink: hex.default('#f16f75'), strength: unit.default(0.55) })
  .strict()
export const ear = z
  .object({
    type: z.literal('Ear'),
    ink: stroke,
    skin: hex.default('#ffe0c6'),
    shadow: hex.default('#f18c78'),
  })
  .strict()
type Feature = z.infer<typeof eye | typeof mouth | typeof brow | typeof nose | typeof ear | typeof cheek>

export function feature(id: string, r: Feature): Drawing {
  const k = r.ink,
    w = '#ffffff'
  if (r.type === 'Cheek') {
    const tint = id + '-tint'
    return {
      defs: [
        {
          kind: 'radialGradient',
          id: tint,
          center: { x: 0.5, y: 0.5 },
          r: 0.5,
          stops: [0, 1].map((offset) => ({
            offset,
            color: { kind: 'hex', value: k },
            opacity: r.strength * (1 - offset),
          })),
        },
      ],
      parts: [oval(id + '-blush', 0, 0, 1, 0.44, tint), oval(id + '-light', -0.21, 0.112, 0.085, 0.027, w)],
    }
  }
  if (r.type === 'Brow')
    return {
      parts: [
        ink(
          id + '-arch',
          [M(-1, -r.tilt * 0.4), Q(0, r.arch, 1, r.tilt * 0.4)],
          k,
          r.weight,
          [0, 0.7, 1, 0.8, 0.1],
        ),
      ],
    }
  if (r.type === 'Ear')
    return {
      parts: [
        path(
          id + '-rim',
          [M(0.36, 0.48), C(-0.08, 1.32, -0.88, 0.81, -0.53, -0.02), Q(-0.14, -1.26, 0.29, -0.52), Z],
          r.skin,
          k,
          0.045,
        ),
        path(
          id + '-concha',
          [
            M(0.13, 0.44),
            Q(-0.56, 0.96, -0.36, 0.1),
            Q(-0.1, 0.47, -0.08, -0.32),
            Q(0.18, -0.33, 0.13, 0.44),
          ],
          r.shadow,
        ),
        ink(id + '-ridge', [M(-0.35, 0.27), Q(-0.05, 0.55, 0.05, -0.23)], k, 0.04),
      ],
    }
  if (r.type === 'Nose') {
    const tip = r.turn * 0.68
    return {
      parts: [
        path(id + '-plane', [M(0, 0.72), L(tip, 0), L(-0.24, -0.38), L(tip * 0.48, 0.02), Z], r.shadow),
        ink(id + '-tip', [M(tip * 0.7, 0.18), Q(tip * 1.4, 0, -0.12, -0.25)], k, 0.095),
        oval(id + '-light', -0.035, 0.19, 0.13, 0.06, w),
      ],
    }
  }
  if (r.type === 'Mouth') {
    if (r.poses > 1) {
      const drawings = Array.from({ length: r.poses }, (_, i) => ({
        name: i === 0 ? 'closed' : 'open-' + i,
        target: id + '-pose-' + i,
      }))
      const defs: Def[] = []
      const parts = drawings.map(({ target }, i) => {
        const drawing = feature(target, { ...r, poses: 1, openness: i / (r.poses - 1) })
        defs.push(...(drawing.defs ?? []))
        return {
          ...group(target, drawing.parts),
          paint: { opacity: Number(i === Math.round(r.openness * (r.poses - 1))) },
        }
      })
      return { parts, defs, controls: { target: id, drawings } }
    }
    const s = r.smile * 0.44,
      a = r.openness
    const edge = [M(-1, 0), Q(0, -s, 1, 0)]
    const lower = Q(0, -s - a * 1.65, -1, 0)
    const parts: Shape[] = []
    if (a > 0) {
      const clip = id + '-opening'
      const outline = [...edge, lower, Z]
      const inside = group(
        id + '-inside',
        [
          path(id + '-cavity', outline, r.lip),
          oval(id + '-tongue', 0, -s / 2 - a * 0.87, 0.69, a * 0.42, '#ff8c89'),
          ...(r.teeth > 0
            ? [path(id + '-teeth', [...edge, Q(0, -s - a * r.teeth * 1.65, -1, 0), Z], w)]
            : []),
        ],
        clip,
      )
      return {
        defs: [{ kind: 'clipPath', id: clip, shape: path(clip + '-shape', outline, w) }],
        parts: [
          inside,
          path(id + '-outline', outline, 'none', k, 0.044),
          oval(id + '-shine', 0, -s / 2 - a * 0.825 - 0.094, 0.105, 0.023, w),
        ],
      }
    }
    parts.push(ink(id + '-seam', edge, k, 0.059, [0.15, 1, 0.95, 0.15]))
    return { parts }
  }
  const parts: Shape[] = [],
    defs: Def[] = [gradient(id + '-iris', ['#fff2a0', r.irisColor, k, k])]
  const steps = Array.from({ length: r.poses }, (_, i) => {
    const target = id + '-pose-' + i,
      closure = r.poses === 1 ? 1 - r.openness : i / (r.poses - 1)
    return {
      target,
      closure,
      ...(closure < 1 ? { interior: target + '-inside', pupil: target + '-pupil' } : {}),
    }
  })
  const rig = r.poses === 1 ? undefined : eyeDrawings.parse({ poses: steps, upperWeight: r.upperWeight })
  const active = rig ? eyePoseIndex(rig, 1 - r.openness) : 0
  for (const [i, { target: t, closure, interior, pupil }] of steps.entries()) {
    const c = r.curvature,
      d = 0.22 * r.tilt
    // Both lids travel to the same seam. Only the aperture changes with closure.
    const top = c * (1 - 1.66 * r.upperWeight * closure),
      bottom = top - c * 1.66 * (1 - closure)
    const upper = [M(-1, d), C(-0.61, top + d, 0.45, top - d, 1, -d)]
    const lower = [M(1, -d), C(0.5, bottom - d, -0.55, bottom + d, -1, d)]
    const layers: Shape[] = []
    if (interior && pupil) {
      const clip = t + '-aperture',
        outline = [...upper, lower[1]!, Z]
      defs.push({ kind: 'clipPath', id: clip, shape: path(clip + '-edge', outline, w) })
      const R = r.irisSize,
        P = R * r.pupilSize,
        x = r.gaze[0] * 0.47,
        y = 0.07 + r.gaze[1] * 0.24
      const iris: Shape[] = [oval(t + '-disc', x, y, R, R * 1.16, id + '-iris', k, 0.043)]
      for (let j = 0; j < r.rays; j++) {
        const theta = ((j + 0.5) / r.rays) * Math.PI * 0.86 + 0.07 * Math.PI
        const ray = (f: number, offset = 0): [number, number] => [
          x + R * f * Math.cos(theta + offset),
          y - 1.16 * R * f * Math.sin(theta + offset),
        ]
        iris.push(
          path(
            t + '-ray-' + j,
            [M(...ray(0.96, -0.029)), L(...ray(0.56 + 0.23 * (j % 2))), L(...ray(0.95, 0.03)), Z],
            j % 3 ? '#ffce57' : '#fff8c8',
          ),
        )
      }
      iris.push(
        r.pupilShape === 'diamond'
          ? path(t + '-core', [M(x - P, y), L(x, y + P * 1.35), L(x + P, y), L(x, y - P * 1.35), Z], k)
          : oval(t + '-core', x, y, P * (r.pupilShape === 'slit' ? 0.32 : 1), P * 1.37, k),
      )
      const side = r.glintOffset ?? (r.lightSide === 'left' ? 1 : -1)
      if (r.reflection !== 'none') {
        iris.push(
          oval(t + '-window', x - side * R * 0.51, y + R * 0.31, R * 0.32, R * 0.24, w),
          oval(t + '-rim', x - side * R * 0.75, y - R * 0.04, R * 0.091, R * 0.091, r.glint),
        )
        if (r.reflection === 'studio')
          iris.push(
            star(t + '-flare', x + side * R * 0.52, y - R * 0.37, R * 0.26, w),
            oval(t + '-pin', x + side * 0.7 * R, y - 0.07 * R, 0.07 * R, 0.07 * R, w),
            star(t + '-cross', x + 0.09 * R, y + 0.07 * R, 0.101 * R, w),
          )
      }
      layers.push(
        group(
          interior,
          [
            path(t + '-white', outline, '#fffdfa'),
            path(t + '-shade', [...upper, Q(0, top * 0.7, -1, d), Z], '#cfcaed'),
            group(pupil, iris),
          ],
          clip,
        ),
      )
      layers.push(
        ink(t + '-waterline', lower, '#8d3651', 0.022),
        ink(t + '-tear', [M(0.18, bottom * 0.7), Q(0.42, bottom * 0.64, 0.6, bottom * 0.5)], w, 0.024),
      )
    }
    layers.push(ink(t + '-liner', upper, k, 0.124, [0.14, 1, 0.82, 0.5, 0]))
    for (let j = 0; j < r.lashes; j++) {
      const u = ((j + 0.15) / (r.lashes + 1)) * 0.35,
        v = 1 - u
      const x = -v * v * v - 3 * 0.61 * v * v * u + 3 * 0.45 * v * u * u + u * u * u
      const y = d * v * v * v + 3 * (top + d) * v * v * u + 3 * (top - d) * v * u * u - d * u * u * u
      const length = 0.27 * (1 - (j / (r.lashes + 1)) * 0.6)
      layers.push(
        path(
          t + '-lash-' + j,
          [
            M(x - 0.04, y - 0.03),
            Q(x - length * 0.7, y, x - length, y + length * 0.8),
            Q(x - length * 0.34, y + 0.01, x + 0.12, y + 0.043),
            Z,
          ],
          k,
        ),
      )
    }
    parts.push({ ...group(t, layers), paint: { opacity: i === active ? 1 : 0 } })
  }
  return {
    parts,
    defs,
    controls: { socket: id, drawings: rig, active: steps[active]!.target, pupil: steps[active]!.pupil },
  }
}
