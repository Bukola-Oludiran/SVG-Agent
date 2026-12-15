import {
  compile,
  join as m,
  arc as q,
  curve as c,
  line as l,
  path,
  stroke,
  close,
  box,
  oval,
  ink,
  navy,
  pearl,
} from '../body/actors.mts'
import { ear, hairBase, pack, jacket } from '../model/actor.mts'
import { aperture, mouths } from '../face/art.mts'
import type { PropertyTrack } from '../../src/motion/core'
import { shapes } from '../../src/film/voice'

export const angles = [0, 10, 20, 30, 40, 50, 60, 68, 76, 83, 90, 98, 106]
export const bodyAngles = [0, 15, 30, 45, 60, 75, 90]
export const lips = [...shapes, 'smile', 'gasp'] as const
const skin = '#b85a3a',
  shade = '#893d3a',
  hair = '#292044',
  orange = '#ff772c'
const group = (name: string, art: string, visible = true) =>
  `<g id="${name}" data-motion-units="document" opacity="${Number(visible)}">${art}</g>`
const place = (x: number, y: number, s: number, art: string, sy = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s} ${sy})">${art}</g>`
const bank = (angles: number[], id: string, draw: (a: number) => string) =>
  angles.map((a, i) => group(id + a, draw(a), !i)).join('')
type Beats = [number, number][]
// Each angle has its own contour, feature spacing, eye sockets and lip bank.
// Keep the neck pivot fixed as the ear crosses the centre of the head.
export function turnArt() {
  const tracks: PropertyTrack[] = []
  const add = (
    target: string,
    property: PropertyTrack['property'],
    beats: Beats,
    amount = 1,
  ) => {
    tracks.push({
      target,
      id: 'act:' + target + ':' + property,
      property,
      steps: 0,
      keys: beats.map(([f, value]) => ({
        time: f / 24,
        value: value * amount,
        ease: property === 'visible' ? 'hold' : 'sine.inOut',
      })),
    })
  }
  const lids: Beats = [[0, 0]]
  for (const f of [18, 91, 158, 198])
    [2, 5, 8, 8, 5, 2, 0].forEach((v, i) => lids.push([f + i, v]))
  const head = bank(angles, 'look-', (a) => {
    const id = 'look-' + a
    const t = Math.min(a / 90, 1),
      back = Math.max(0, (a - 90) / 16)
    const s = Math.sin((t * Math.PI) / 2)
    const chin = 4 + 34 * s + 3 * back,
      left = -54 + 36 * t + 10 * back,
      right = 54 + 8 * s - 3 * back
    const nose = Math.max(0, Math.min(1, (a - 55) / 35))
    const face =
      path(
        m(left, 122) +
          q(left - 3, 78, 8 + 28 * t, 79) +
          q(right + 3, 79, right, 121) +
          q(right - 1, 129, right - 1, 135) +
          l(right + 10 * nose, 143) +
          q(right + 10 * nose, 148, right - 2, 149) +
          c(right - 3, 166, right - 7, 179, chin, 181) +
          q(left - 2, 178, left, 145) +
          close,
        skin,
        3.8,
      ) +
      path(
        m(left + 2, 137) +
          q(left + 12, 166, chin + 7, 178) +
          q(left + 6, 176, left + 2, 146) +
          close,
        shade,
      )
    const nx = 1 + 55 * t
    const bridge =
      a < 76
        ? path(
            m(nx - 3, 133) +
              q(nx - 1, 140, nx + 6, 145) +
              q(nx + 6, 150, nx - 4, 149),
            skin,
            2.2,
          ) +
          path(
            m(nx - 9, 149) +
              q(nx, 155, nx + 6, 146) +
              q(nx + 1, 156, nx - 9, 149),
            shade,
          )
        : stroke(m(right - 3, 149) + l(right - 9, 149), ink, 2.3)
    const fx = -53 + 43 * t + 15 * back
    const fringe =
      path(
        m(fx, 142) +
          q(-80 + 36 * t, 115, -51 + 16 * t, 86) +
          c(-35, 60, 28, 49, 54, 78) +
          q(74, 91, 60, 110) +
          q(52, 108, 49, 96) +
          q(39, 103, 32, 91) +
          q(20, 107, 5, 97) +
          q(-6, 112, fx + 14, 106) +
          q(fx + 19, 126, fx, 142) +
          close,
        hair,
        3,
      ) +
      path(
        m(-43 + 10 * t, 91) +
          q(-31 + 9 * t, 69, -14 + 9 * t, 76) +
          q(4, 61, 18, 73) +
          q(40, 62, 50, 86) +
          q(36, 75, 27, 87) +
          q(10, 76, -1, 88) +
          q(-16, 78, -26, 94) +
          close,
        '#493367',
      ) +
      stroke(
        m(-28 + 9 * t, 82) +
          q(-22 + 9 * t, 78, -15 + 9 * t, 79) +
          m(3, 74) +
          q(11, 71, 18, 76),
        '#775490',
        3,
      )
    function eye(side: string, x: number, y: number, w: number) {
      const key = id + '-' + side
      const dir = side === 'far' ? -1 : 1
      const ids = [0, 2, 5, 8]
      const { svg: drawings } = aperture(key, dir * 1.6, ids)
      for (const i of ids) {
        const lid = key + '-lid-' + i
        add(
          lid,
          'visible',
          lids.map(([f, v]) => [f, Number(i === v)]),
        )
        if (i === 0) {
          // Document offsets do not inherit the narrowing of the socket.
          // Keep the gaze inside the visible aperture as the face turns.
          add(
            lid + '-pupil',
            'x',
            [
              [0, 2],
              [7, 2],
              [11, 0],
              [24, 0],
              [50, 1],
              [72, 1],
              [81, 3],
              [112, 3],
              [124, 1.7],
              [134, 1.7],
              [139, 0],
              [171, 0],
              [175, 3],
              [200, 3],
              [211, 1],
            ],
            w,
          )
          add(lid + '-pupil', 'y', [
            [0, -2],
            [10, 2],
            [28, 1],
            [63, 0],
            [81, -2],
            [119, -2],
            [139, -3],
            [165, -3],
            [170, 1],
            [184, 2],
            [209, 0],
          ])
        }
      }
      const brow = key + '-brow'
      add(brow, 'y', [
        [0, 1],
        [14, -1],
        [28, -3],
        [48, 0],
        [78, 1],
        [85, 4],
        [96, 1],
        [114, 0],
        [120, side === 'far' ? 2 : 5],
        [136, -2],
        [150, 1],
        [165, 2],
        [173, 6],
        [193, 6],
        [202, 1],
        [213, -1],
      ])
      const arch = compile(
        path(
          m(-18, 4) +
            q(-11, -7, 3, -3) +
            q(16, -1, 14, 4) +
            q(13, 6, 9, 5) +
            q(-6, 0, -18, 4) +
            close,
          ink,
          3,
          skin,
        ) + stroke(m(-8, -1) + q(-3, -3, 5, -1), '#53304c', 1),
      )
      const cheekX = dir < 0 ? -3 : -11
      const cheek =
        dir < 0 && a >= 60
          ? ''
          : compile(
              oval(cheekX, 19, dir < 0 ? 6.5 : 10, 4.7, '#ca5437') +
                oval(cheekX - 2, 18, 1.4, 1.4, '#ffd598') +
                oval(cheekX + 3, 19, 1.25, 1.25, '#ffd598'),
            )
      return place(
        x,
        y,
        w * dir,
        group(key, cheek + drawings) + place(0, -24, 1, group(brow, arch)),
      )
    }
    const near = eye(
      'near',
      -25 + 66 * t + 2 * back,
      131,
      1 - 0.13 * t * t - 0.24 * back,
    )
    const farWidth = Math.max(0.16, 1 - 1.87 * t * t)
    const far =
      a < 68
        ? eye(
            'far',
            Math.min(25 + 34 * Math.sin(t * 1.9), right - 17 * farWidth - 1),
            130 - 2 * t,
            farWidth,
          )
        : ''
    const art = mouths()
    const mx = 1 + 42 * s + 1 * back
    const mouth = place(
      mx,
      159,
      1.07 - 0.39 * t - 0.24 * back,
      lips
        .map((n) =>
          group(id + '-' + n, art[n === 'seal' ? 'press' : n], n === 'rest'),
        )
        .join(''),
    )
    const comm = group(id + '-radio', ear(fx, 143, 1, true))
    return place(
      -6 * t,
      -161,
      0.925,
      hairBase(-34 * s, -7 * s) +
        (a < 20 ? ear(53, 144, -1, false) : '') +
        compile(face + fringe) +
        far +
        near +
        compile(bridge) +
        mouth +
        comm,
      0.925,
    )
  })
  const torso = bank(bodyAngles, 'coat-', (a) => {
    const u = a / 90,
      k = a < 30 ? 0 : a < 75 ? 1 : 2
    const cargo = pack(k, -62 * u, 0.88 - 0.38 * u * u)
    const suit = jacket(
      k,
      1,
      1 - 0.28 * u * u,
      49 * Math.sin((Math.PI * u) / 2),
      -19 + 42 * u,
    )
    return place(-6 * u, -249, 0.87, cargo + suit, 0.8)
  })
  const pelvis = bank(bodyAngles, 'belt-', (a) => {
    const w = 1 - (0.22 * a) / 90,
      x = (26 * a) / 90
    return place(
      0,
      0,
      w,
      compile(
        path(
          m(-35, -14) +
            l(35, -14) +
            q(45, 15, 12, 22) +
            l(-15, 22) +
            q(-41, 13, -35, -14) +
            close,
          navy,
          3.4,
        ) +
          box(0, -9, 73, 14, 4, navy, 2.8) +
          box(x, -9, 17, 12, 2, '#ffbb35', 2.2) +
          box(x, -9, 9, 5, 1, navy),
      ),
    )
  })
  const shoe = (near: boolean) =>
    bank(bodyAngles, near ? 'sole-' : 'heel-', (a) => {
      const u = Math.sin((a * Math.PI) / 180),
        r = 19 + 21 * u,
        tip = 12 * u
      const base = path(
        m(-14, -8) +
          q(0, -12, 14, -7) +
          q(16, -1, r - 8, 0) +
          q(r + 2, 3, r, 16) +
          l(-17, 16) +
          q(-20, 0, -14, -8) +
          close,
        near ? '#35446b' : '#203153',
        3.2,
      )
      const toe = path(
        m(-16 + 30 * u, 3 - u * 5) +
          q(tip, -3, r - 4, 3) +
          q(r, 5, r - 1, 11) +
          l(-16 + 29 * u, 11) +
          close,
        pearl,
        2,
      )
      const sole =
        box((r - 17) / 2, 14.5, r + 17, 11, 4, ink) +
        stroke(m(-13, 13) + l(r - 4, 13), orange, 2.6)
      return compile(
        base +
          toe +
          sole +
          stroke(
            m(-7 + 6 * u, -5) + l(7 + 4 * u, -3) + m(-6 + 3 * u, -1) + l(7, 1),
            pearl,
            2,
          ),
      )
    })
  const speech = shapes
    .map((n) => {
      const lip =
        n === 'rest'
          ? stroke(m(-2.5, 2) + q(0, 5, 2.5, 2), ink, 1.6)
          : n === 'seal'
            ? stroke(m(-3, 3) + l(3, 3), ink, 1.8)
            : n === 'teeth'
              ? box(0, 3, 7, 2.7, 1.3, pearl, 1.1)
              : oval(0, 3.7, n === 'round' ? 2.5 : 4.1, 3.4, ink) +
                oval(0, 5.2, 1.8, 1, '#f77583')
      return `<Group id="box-lip-${n}" opacity="${Number(n === 'rest')}">${lip}</Group>`
    })
    .join('')
  return {
    head,
    tracks,
    body: { torso, pelvis, boot: shoe(true), farBoot: shoe(false) },
    speech,
  }
}
