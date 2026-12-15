import { drawView } from '../model/actor.mts'
import { dot, line, oval, path, round } from '../short/ink.mts'
import { eyeDrawings } from '../../src/characters/eye-drawings'
import type { FaceView } from '../../src/characters/face'
import type { Facing } from '../../src/characters/model-sheet'

const ink = '#221932',
  pearl = '#fff9e2',
  shadow = '#893d3a',
  gold = '#ffd598',
  red = '#e95b54'
const outline = (width: number, color = ink) =>
  `stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`
const g = (id: string, body: string, attrs = '') =>
  `<g id="${id}" data-motion-units="document" ${attrs}>${body}</g>`
const at = (x: number, y: number, w: number) =>
  `transform="translate(${x} ${y}) scale(${w} 1)"`

function iris(x: number) {
  return (
    dot(x, 0, 11.85, ink) +
    dot(x, 0.65, 9.8, '#713730') +
    oval(x, 5.2, 7.2, 4.2, '#fa7231') +
    dot(x, -1.8, 8, ink) +
    dot(x - 3.15, -5, 3.65, '#ffffff') +
    dot(x + 4.6, 5.3, 1.6, pearl)
  )
}

// Fixed canthi; the upper and lower contours travel towards a common seam.
// Every opening gets its own clipping path. There is no eye content in the
// last drawing. The pupil never scales as the eyelids move.
export function aperture(socket: string, cx: number, levels?: number[]) {
  const poses = Array.from({ length: 9 }, (_, i) => {
    const target = socket + '-lid-' + i
    return {
      target,
      closure: i / 8,
      ...(i < 8
        ? { interior: target + '-inside', pupil: target + '-pupil' }
        : {}),
    }
  })
  const drawings = eyeDrawings.parse({
    poses,
    upperWeight: 0.78,
    closeAt: 0.94,
  })
  const svg = poses
    .map(({ target, closure: t, interior, pupil }, index) => {
      if (levels && !levels.includes(index)) return ''
      const p = (a: number, b: number) => round(a + (b - a) * t)
      const upper = `M-18 -2C-12 ${p(-22, 8)} 13 ${p(-21, 10)} 16 2`
      const lower = `C13 ${p(18, 10)} -12 ${p(19, 8)} -18 -2`
      const clip = target + '-clip'
      let body = ''
      if (interior && pupil) {
        body += `<defs><clipPath id="${clip}">${path(upper + lower + 'Z', pearl)}</clipPath></defs>`
        const inner =
          oval(0, 0, 26, 23, pearl) +
          g(pupil, iris(cx)) +
          path(
            `M-18 -2C-12 ${p(-16, 8)} 13 ${p(-16, 10)} 16 2V-30H-18Z`,
            ink,
            'opacity=".1"',
          )
        body +=
          g(interior, inner, `clip-path="url(#${clip})"`) +
          line('M16 2' + lower, ink, 2.1)
      }
      // A warm contour behind the liner, and a tapered outer lash that rotates
      // with the upper lid. Only these ink paths remain when the eye is shut.
      body += line(`M-18 -3C-12 ${p(-27, 4)} 13 ${p(-27, 5)} 16 1`, shadow, 3.2)
      body +=
        line(upper, ink, 3.2 + t * 0.65) +
        path(
          `M-16 ${p(-9, -1)}Q-23 ${p(-6, -1)} -25 ${p(-12, -6)}Q-26 ${p(-7, -1)} -21 0L-25 1Q-20 4 -15 2L-12 ${p(-11, 2)}Z`,
          ink,
        )
      return g(target, body, `opacity="${Number(!index)}"`)
    })
    .join('')
  return { drawings, svg }
}

// Lip contours in local space. The three projections share pronunciation
// names but use different centers and widths. A high near corner on the
// smirk reads differently from the symmetrical smile.
export function mouths() {
  const crease = (d: string) => line(d, shadow, 2.1)
  const gloss = (d: string) => line(d, '#ef976a', 1.6)
  const lips = (d: string) => path(d, ink, outline(1.65))
  return {
    rest: crease('M-4 5Q0 7 5 5') + line('M-11 1Q-4 3 11 0', ink, 2.7),
    press:
      path('M-13 1Q-2 0 13 1Q3 7 -5 6Q-11 5 -13 1', shadow) +
      line('M-13 1Q-8 -1 -3 1T11 .2', ink, 3) +
      gloss('M-4 4L1 4'),
    smile:
      crease('M-16 1Q-17 -2 -13 -4') +
      line('M-15 -2Q-4 11 14 -3', ink, 2.85) +
      gloss('M-3 7Q0 8 3 7'),
    frown:
      crease('M-15 5Q-14 2 -11 1') +
      line('M-13 4Q-3 -5 13 3', ink, 2.85) +
      crease('M-4 5Q0 3 4 5'),
    smirk:
      crease('M-16 -1Q-16 -5 -13 -6') +
      line('M-14 -4Q-8 5 10 1', ink, 2.95) +
      path('M-7 4Q-3 6 2 4Q-4 11 -7 4', shadow),
    open:
      lips('M-13 0Q-6 -5 10 -2Q14 -1 11 4Q9 11 1 10Q-7 11 -13 0Z') +
      path('M-10 -.5Q-4 -3 10 -1L9.5 1Q-5 0 -8 2Z', pearl) +
      path('M-5 7Q0 2 7 7Q5 10 .5 9Q-3 9 -5 7', red),
    round:
      oval(0, 3.4, 6.3, 7.4, ink) +
      path('M-4 7Q0 4 4 7Q0 12 -4 7', red) +
      crease('M-4 13Q0 14 4 12'),
    teeth:
      lips('M-14 2Q-12 -3 -7 -3L9 -3Q13 -3 13 3Q12 7 7 6L-10 6Q-14 6 -14 2Z') +
      path(
        'M-12.5 2Q-11 -1 -7 -1L8 -1Q11 -1 11 3L10 4H-10Q-12 4 -12.5 2',
        pearl,
      ) +
      line('M-12 2Q-6 1 10 2', '#d99066', 0.9),
    grin:
      crease('M-17 0Q-18 -3 -14 -5') +
      lips('M-16 -3 Q-2 2 15 -3 Q12 10 0 10 Q-9 10 -16 -3Z') +
      path('M-13 -1Q-2 2 13 -1L11 2Q1 6 -10 2Z', pearl) +
      path('M-5 8Q0 3 7 7Q3 10 -5 8', red),
    gasp:
      lips('M-9 2C-8 -6 8 -6 9 2Q10 12 0 12Q-10 12 -9 2Z') +
      path('M-6 -1Q0 -4 6 -1L5 1Q0 -1 -5 1Z', pearl) +
      path('M-6 8Q0 4 6 8Q0 14 -6 8', red),
  }
}

export function drawFaceView(name: Facing) {
  const prefix = name + '-face-'
  const face: FaceView = {
    name,
    head: name + '-head',
    eyes: [],
    limits: {
      gazeX: 0,
      gazeY: 0,
      brow: 0,
      tilt: 0,
      cheek: 0,
      jaw: 0,
      stretch: 0,
    },
  }
  const drawing = drawView(name, (k, mirror, skin) => {
    face.limits = {
      gazeX: [6, 4, 3.6][k]!,
      gazeY: 4.8,
      brow: 8,
      tilt: 25,
      cheek: 4.5,
      jaw: [7, 6, 5][k]!,
      stretch: [0.27, 0.21, 0.14][k]!,
    }
    const pivot = (x: number, y: number): [number, number] => [
      200 + x * mirror,
      30 + y,
    ]
    const jaw = prefix + 'jaw',
      mouth = prefix + 'mouth'
    face.jaw = { target: jaw, pivot: pivot(0, 136), height: [45, 45, 43][k]! }
    const mx = [1, 30, 45][k]!,
      my = k === 2 ? 158 : 159
    const art = mouths()
    const drawings = Object.keys(art).map((shape) => ({
      name: shape,
      target: mouth + '-' + shape,
    }))
    face.mouth = { target: mouth, pivot: pivot(mx, my), drawings }
    const lips = g(
      mouth,
      drawings
        .map((d) =>
          g(
            d.target,
            art[d.name as keyof typeof art],
            `opacity="${Number(d.name === 'rest')}"`,
          ),
        )
        .join(''),
      at(mx, my, [1.08, 0.96, 0.68][k]!),
    )
    let cheeks = '',
      eyes = '',
      brows = ''
    function eye(
      x: number,
      y: number,
      dir: number,
      w: number,
      cx: number,
      xc: number,
      yc: number,
      wc: number,
    ) {
      const side = dir * mirror > 0 ? 'R' : 'L'
      const socket = prefix + 'eye' + side,
        cheek = prefix + 'cheek' + side,
        brow = prefix + 'brow' + side
      const apertureArt = aperture(socket, cx)
      face.eyes.push({
        side,
        socket,
        drawings: apertureArt.drawings,
        brow,
        cheek,
        tiltSign: dir > 0 ? -1 : 1,
      })
      eyes += g(socket, apertureArt.svg, at(x, y, w * dir))
      cheeks += g(
        cheek,
        oval(0, 0, 11.8, 5.25, '#ca5437') +
          dot(-5, -2, 1.6, gold) +
          dot(1, -1, 1.5, gold) +
          dot(-1, 3, 1.2, gold),
        at(xc, yc, wc * dir),
      )
      const arch = 'M-18 4Q-11 -7 3 -3Q16 -1 14 4Q13 6 9 5Q-6 0 -18 4Z'
      // Raised brows can travel over the fringe. An edge in Mira's skin
      // colour keeps the eyebrows distinct even against a dark curl.
      brows += g(
        brow,
        path(arch, ink, outline(4, '#b85a3a')) +
          path(arch, ink, outline(0.9)) +
          line('M-8 -1Q-3 -3 5 -1', '#53304c', 0.85),
        at(x, y - 24, dir * w),
      )
    }
    const nose = [
      path('M1 133 Q3 142 8 146Q4 154 -7 148', shadow) +
        line('M-3 149Q0 151 6 148', ink, 2.4),
      path('M31 131 Q33 138 41 144 Q40 149 30 149', '#b85a3a', outline(2.2)) +
        path('M27 149Q34 157 40 146Z', shadow),
      line('M58 149 L51 149', ink, 2.4),
    ][k]!
    if (k === 0) {
      eye(-25, 131, 1, 1, 2, -35, 150, 1)
      eye(25, 131, -1, 1, 2, 35, 150, 1)
    } else if (k === 1) {
      eye(47, 129, -1, 0.72, 0.5, 54, 148, 0.55)
      eye(6, 132, 1, 1.04, 4, -9, 151, 1)
    } else {
      eye(43, 131, 1, 0.92, 5, 24, 150, 1)
    }
    return {
      features: g(jaw, skin) + cheeks + eyes + nose + lips,
      foreground: brows,
    }
  })
  return { ...drawing, face }
}
