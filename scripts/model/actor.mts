// Mira. The face, flight jacket and pack have dedicated front, quarter,
// side, rear-quarter and rear projections. L and R refer to her own sides.
import { dot, line, oval, path } from '../short/ink.mts'

type Point = [number, number]
type Joint = { name: string; target: string; pivot: Point; parent?: string }
type Socket = { name: string; joint: string; point: Point }
type View = { svg: string; joints: Joint[]; sockets: Socket[] }
type Side = 'L' | 'R'
const ink = '#221932',
  hair = '#292044',
  sheen = '#493367',
  rim = '#775490'
const face = '#b85a3a',
  blush = '#ca5437',
  shadow = '#893d3a'
const pearl = '#fff9e2',
  oat = '#ffd598',
  amber = '#ffb92f',
  red = '#da3a2c',
  orange = '#ff7023'
const blue = '#324264',
  navy = '#232542',
  high = '#52658b',
  teal = '#008d96',
  mint = '#66efce'
const outline = (w = 3.8, c = ink) =>
  `stroke="${c}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${w}"`
const shape = (d: string, c: string, w = 3.8) => path(d, c, outline(w))
const at = (x: number, y: number, body: string, sx = 1, sy = 1) =>
  `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${body}</g>`
const sparkle = path('M0 -9 Q1 -1 8 0 Q1 1 0 9 Q-1 1 -8 0 Q-1 -1 0 -9', pearl)

function puff(x: number) {
  return at(
    x,
    0,
    shape(
      'M-30 85 Q-55 88 -56 69 C-74 61 -71 37 -55 34 C-59 17 -40 4 -25 11 C-18 0 3 -3 14 8 C30 -1 48 9 50 22 C72 24 76 46 63 56 C71 73 49 89 34 79 L26 89 Z',
      hair,
    ) +
      path(
        'M-55 34 C-59 17 -40 4 -25 11 C-18 0 3 -3 14 8 C30 -1 48 9 50 22 C64 22 73 38 65 48 Q59 31 36 35 C42 20 21 16 13 25 Q-3 14 -14 32 C-31 25 -46 37 -42 49 Q-57 46 -59 59 Q-76 44 -55 34',
        sheen,
      ) +
      path(
        'M-52 28 Q-45 8 -24 15 Q-16 2 6 8 Q-10 8 -15 20 Q-36 15 -44 28Z M26 10 Q41 9 45 25 L40 23 Q38 15 26 10',
        rim,
      ) +
      line(
        'M-58 66 Q-60 54 -49 53 M54 68 Q61 61 55 53 M-31 31 Q-38 32 -38 41',
        ink,
        3,
      ) +
      shape('M-36 71 Q-2 56 35 68 L33 84 L-31 90Z', orange, 3) +
      line('M-25 73 Q-7 66 8 68', oat, 3),
  )
}

export function ear(x: number, y: number, dir: number, radio: boolean) {
  const e =
    shape('M4 -8 C-8 -21 -22 -6 -12 7 Q-6 16 4 9', face, 3) +
    line('M-9 -4 Q-3 -7 -1 1', shadow, 2.5)
  const badge =
    dot(-4, 0, 16, teal, outline(3)) +
    dot(-4, 0, 12, mint) +
    dot(-4, 0, 8, navy) +
    at(-4, 0, sparkle, 0.65, 0.65) +
    line('M-13 -5 Q-11 -11 -4 -11', pearl, 2) +
    shape('M-4 13L1 21L-4 27L-9 21Z', amber, 2.3)
  return at(
    x,
    y,
    e +
      (radio
        ? badge
        : dot(-6, 9, 5, amber, outline(2.4)) + dot(-7, 8, 1.8, pearl)),
    dir,
  )
}

function eye(x: number, y: number, dir: number, wide: number, look: number) {
  const cx = 2 + look * dir
  return at(
    x,
    y,
    path('M-23 -2Q-16 -24 3 -19Q17 -17 18 4 Q-4 20 -23 -2', shadow) +
      shape(
        'M-18 -3Q-12 -18 3 -14 Q16 -12 16 4 C13 17 -14 19 -18 -3',
        pearl,
        2.6,
      ) +
      dot(cx, 0, 12, ink) +
      dot(cx, 1, 9.5, '#76392f') +
      oval(cx, 5, 7, 4, orange) +
      dot(cx, -2, 8, ink) +
      dot(cx - 3, -5, 3.6, '#ffffff') +
      dot(cx + 4, 5, 1.7, pearl) +
      path(
        'M-25 -11Q-22 -6 -17 -9Q-9 -20 4 -16Q16 -14 17 0 Q14 -10 4 -12Q-9 -15 -16 -1L-24 -4L-20 -5Q-25 -7 -25 -11',
        ink,
      ) +
      path('M-20 -19 Q-11 -33 5 -28 Q15 -27 13 -21 Q-3 -25 -20 -19', ink),
    dir * wide,
  )
}

function smile(x: number, y: number, w: number) {
  return at(
    x,
    y,
    path('M-10 1 Q1 3 10 -1 Q7 10 1 9 Q-6 10 -10 1', shadow) +
      shape('M-16 -3 Q-3 4 13 -1 Q-1 15 -16 -3', ink, 1.5) +
      path('M-12 -1 Q-3 4 11 0 Q3 7 -6 4 Z', pearl) +
      line('M-17 -1 Q-18 -4 -13 -5', shadow, 2),
    w,
  )
}
function cheek(x: number, y: number, w: number) {
  return at(
    x,
    y,
    oval(0, 0, 12, 5, blush) +
      dot(-5, -2, 1.6, oat) +
      dot(1, -1, 1.5, oat) +
      dot(-1, 3, 1.2, oat),
    w,
  )
}

// The facial rig can replace the face without duplicating Mira's silhouette,
// hair, costume, or near/far limb assignments. The static sheet needs no rig.
type FaceArtist = (
  projection: number,
  mirror: number,
  skin: string,
) => {
  features: string
  foreground: string
}
export function hairBase(px: number, shift: number) {
  const curlBase =
    shape(
      'M-47 154 Q-65 148 -62 131 C-80 124 -76 106 -69 101 Q-75 83 -55 76 C-53 63 -39 56 -25 61 C-10 49 6 48 19 58 Q37 50 50 67 Q69 71 66 89 Q80 102 66 117 Q72 139 54 145 Q36 171 -4 167 Q-38 167 -47 154',
      hair,
    ) +
    path(
      'M-67 118Q-76 109 -64 101Q-70 84 -51 80Q-46 61 -24 66Q-3 49 17 63Q40 56 48 72Q34 66 27 77Q7 64 -5 78Q-33 72 -36 90 Q-57 88 -56 108Q-66 108 -67 118',
      sheen,
    )
  const band = at(
    px * 0.67,
    -7,
    shape('M-42 66Q-6 43 38 64L34 84Q-6 70 -37 86Z', orange, 2.6) +
      line('M-37 66Q-13 51 15 59', amber, 3),
  )
  return puff(px) + band + at(shift, 0, curlBase)
}
function head(k: number, mirror: number, artist?: FaceArtist) {
  const px = [0, -22, -34, -22, 0][k]!
  const base = hairBase(px, [0, -5, -7, -3, 0][k]!)
  if (k === 4)
    return (
      base +
      ear(-54, 143, 1, mirror < 0) +
      ear(54, 143, -1, mirror > 0) +
      path(
        'M-56 130 Q-19 161 21 143 Q50 136 59 115 C63 127 56 138 43 143 Q41 160 28 157 Q20 175 7 164 Q-9 177 -20 162 Q-38 166 -42 150 Q-53 149 -56 130',
        ink,
      ) +
      line(
        'M-30 86 Q-22 77 -8 82 M31 115Q52 109 43 99 M-42 113Q-48 120 -38 126',
        sheen,
        4,
      )
    )
  if (k === 3)
    return (
      base +
      shape(
        'M54 107 Q67 119 59 138 L63 145 L58 148 Q52 169 23 165 L9 145 Z',
        face,
      ) +
      path('M33 93Q60 83 59 111L53 124Q47 106 36 122Z', hair) +
      path(
        'M-36 130Q-15 153 22 127Q41 162 6 157Q-2 172 -19 161 Q-36 170 -44 150',
        ink,
      ) +
      line('M-42 89Q-37 77 -22 81 M-48 123 Q-40 135 -31 130', sheen, 4) +
      ear(32, 143, 1, mirror > 0)
    )
  const skull = [
    'M-54 122Q-55 78 0 77Q54 75 54 120L51 143C49 164 23 180 4 181Q-21 182 -43 162Q-54 152 -54 122',
    'M-41 118 Q-32 71 19 80 Q68 77 61 125 Q59 134 62 141 Q65 157 49 169 Q30 188 7 179Q-33 171 -40 147Z',
    'M-19 112Q12 83 41 89 Q64 94 62 121 Q61 131 60 134 L72 143 Q72 148 60 149 L58 157 Q59 174 47 178Q22 186 -20 157Z',
  ][k]!
  const features =
    k === 0
      ? eye(-25, 131, 1, 1, 0) +
        eye(25, 131, -1, 1, 0) +
        cheek(-35, 150, 1) +
        cheek(35, 150, -1) +
        path('M1 133 Q3 142 8 146Q4 154 -7 148', shadow) +
        line('M-3 149Q0 151 6 148', ink, 2.4) +
        smile(1, 160, 1.15)
      : k === 1
        ? eye(47, 129, -1, 0.73, 1) +
          eye(6, 132, 1, 1.04, 3) +
          cheek(-9, 151, 1) +
          cheek(55, 148, -0.65) +
          shape('M31 131 Q33 138 41 144 Q40 149 30 149', face, 2.2) +
          path('M27 149Q34 157 40 146Z', shadow) +
          smile(31, 160, 1)
        : eye(43, 131, 1, 0.92, 4) +
          cheek(24, 150, 1) +
          line('M58 149 L51 149', ink, 2.4) +
          smile(47, 159, 0.76)
  const bangs = [
    'M-55 134 Q-78 110 -52 88 C-44 67 29 49 55 89 Q71 114 52 127 Q46 118 45 106Q31 107 28 92 Q10 109 -7 96 Q-28 115 -39 104 Q-41 125 -55 134',
    'M-36 141 Q-66 124 -52 90 C-41 69 3 50 45 73 Q67 74 63 98 Q60 105 56 109 L51 96 Q42 98 38 89 Q26 108 10 96 Q-7 114 -22 104 Q-19 123 -36 141',
    'M-31 150 Q-62 115 -35 84 Q2 48 50 77 Q74 84 64 105 Q59 109 55 98 Q42 107 33 92 Q28 112 12 106 Q21 122 5 137Q-1 147 -31 150',
  ][k]!
  const skin =
    shape(skull, face) +
    at(
      k === 0 ? -49 : k === 1 ? -36 : -14,
      0,
      path('M0 127Q4 89 24 91Q11 111 10 127L9 150L1 148Z', shadow),
    ) +
    (k === 0
      ? path(
          'M-48 138Q-39 161 -6 173 Q20 181 43 157 Q19 185 -8 179 Q-49 169 -48 138',
          shadow,
        )
      : k === 1
        ? path('M-36 141 Q-2 178 31 177Q7 188 -27 162Z', shadow)
        : path('M-14 141 Q11 173 43 178Q23 178 -11 157Z', shadow))
  const faceArt = artist?.(k, mirror, skin)
  return (
    base +
    (faceArt?.features ?? skin + features) +
    shape(bangs, hair, 3) +
    at(
      [0, 6, 10][k]!,
      0,
      path(
        'M-44 91 Q-35 70 -15 76Q2 62 17 73Q37 62 47 83Q31 76 24 87 Q9 78 -2 87Q-17 81 -26 95Q-36 87 -44 91',
        sheen,
      ) + line('M-29 82Q-24 78 -17 79 M3 74Q12 71 17 76', rim, 3),
    ) +
    (faceArt?.foreground ?? '') +
    (k === 0 ? ear(53, 144, -1, mirror < 0) : '') +
    ear([-53, -40, -10][k]!, 143, 1, mirror > 0)
  )
}

export function pack(
  k: number,
  offset?: number,
  width = [0.88, 0.85, 0.5, 0.85, 1][k]!,
) {
  return at(
    offset ?? [0, -32, -62, -39, 0][k]!,
    197,
    line('M-22 3L-20 -9Q0 -16 20 -9L21 3', ink, 12) +
      line('M-22 3L-20 -9Q0 -16 20 -9L21 3', amber, 6) +
      shape(
        'M-48 18Q-47 -5 -32 -5H33Q47 -4 47 20L49 100Q50 112 39 114L-39 114Q-49 112 -49 100Z',
        navy,
        4 / width,
      ) +
      shape(
        'M-42 27Q-42 5 -31 5H31Q42 8 42 28L44 97Q43 107 35 107H-32Q-43 107 -43 98Z',
        teal,
      ) +
      path(
        'M-42 26Q-42 6 -31 6L29 6L38 11H-25Q-36 11 -36 24L-36 90L-42 96Z',
        mint,
      ) +
      shape('M-35 61Q-35 55 -26 55H26Q35 55 35 61L36 97L-35 97Z', orange, 3) +
      shape('M-35 59H35V71L0 84L-35 71Z', amber, 2.5) +
      line('M-31 61L0 72L29 61', pearl, 2.6) +
      shape('M-7 73H7V90H-7Z', navy, 2) +
      line('M-4 83H4', mint, 3) +
      (k === 2
        ? line('M-12 29L11 29 M-12 39L11 39', navy, 5)
        : at(
            0,
            32,
            shape(
              'M-31 -10L-10 -8L0 -17L10 -8L31 -10L24 4L10 7L0 16L-10 7L-24 4Z',
              pearl,
              2.4,
            ) +
              dot(0, 0, 12, orange, outline(2.5)) +
              sparkle,
          )),
    width,
  )
}

export function jacket(
  k: number,
  mirror: number,
  w = [1, 0.93, 0.72, 0.93, 1][k]!,
  zip = [0, 31, 49, 60, 60][k]!,
  tagX?: number,
) {
  const badge = at(
    tagX ?? [mirror > 0 ? -19 : 19, mirror > 0 ? -5 : 41, 23, 0, 0][k]!,
    235,
    shape('M-14 -8H14V7H-14Z', navy, 2) +
      line('M-1 -3H10 M-1 1H6', pearl, 1.7) +
      dot(-8, 0, 3.5, mint),
    k === 2 ? 0.7 : k === 1 && mirror < 0 ? 0.38 : 1,
  )
  const straps = (dx: number, s: number) =>
    at(
      dx,
      0,
      shape('M-6 193Q-9 218 -2 252L8 251Q5 212 12 198Z', navy, 2.5) +
        shape('M-6 220H7L8 229H-5Z', teal, 2) +
        line('M-3 223H4', mint, 1.8),
      s,
    )
  const neck = at(
    [0, 4, 10, 5, 0][k]!,
    0,
    shape('M-19 158L18 158L19 195L2 217L-19 199Z', face) +
      path('M-18 166H18V188Q3 190 -18 179Z', shadow),
  )
  const coat = at(
    0,
    0,
    shape(
      'M-51 210Q-43 194 -23 192L0 189L30 193Q54 202 53 222Q57 248 43 268Q55 280 42 292Q0 303 -42 292Q-51 288 -45 266Q-55 237 -51 210Z',
      orange,
    ) +
      path(
        'M-50 220Q-41 259 -29 265L-33 274Q-19 280 -5 275Q10 283 23 278L41 268Q46 289 39 290L-40 290Q-49 284 -41 265Z',
        red,
      ) +
      shape(
        'M-50 215Q-43 195 -22 193L0 190L30 194Q51 204 52 217L53 248L-47 253Z',
        pearl,
        3.1,
      ) +
      path('M-48 219L-35 232L-28 246L28 244L49 237L53 246L-46 251Z', oat) +
      line('M-42 257L49 252', amber, 3.3) +
      (k === 0
        ? line('M-35 264 L-21 280 M35 264 L21 280', red, 6) +
          line('M-35 264 L-21 280 M35 264 L21 280', ink, 2)
        : '') +
      (k <= 2
        ? line(`M${zip} 215 Q${zip + 8} 247 ${zip - 2} 291`, ink, 4) +
          line(`M${zip - 4} 216 Q${zip + 3} 251 ${zip - 6} 275`, pearl, 2) +
          at(zip + 1, 230, shape('M-4 -6H4L6 7H-5Z', amber, 2))
        : '') +
      (k !== 2 ? straps(-36, 1) + straps(37, -1) : straps(5, 1)) +
      shape('M-42 285Q-17 290 43 284L44 302Q4 310 -43 304Z', teal, 3) +
      line('M-40 290Q-2 295 40 289', mint, 2.5) +
      (k < 2
        ? at(
            zip,
            296,
            shape('M-12 -9H12V9H-12Z', amber, 2.4) +
              shape('M-6 -3H6V4H-6Z', ink, 1) +
              line('M1 0H8', pearl, 1.8),
          )
        : ''),
    w,
  )
  const collar = at(
    [0, 4, 5, 0, 0][k]!,
    0,
    shape(
      'M-36 189Q-29 173 -26 172L-20 178Q-3 193 18 182L29 173L37 193Q27 210 3 215Q-11 210 -36 189',
      teal,
      3,
    ) +
      shape('M-34 174Q-10 194 27 178L32 191Q-2 212 -38 188Z', orange, 3) +
      path('M-32 178Q-13 193 17 184Q-6 198 -33 184Z', amber),
    k === 2 ? 0.92 : 1,
  )
  return (
    coat +
    (k === 0 || k === 1 || (k === 2 && mirror > 0) ? badge : '') +
    neck +
    collar
  )
}

function armArt(upperX: number, lowerX: number, close: boolean) {
  // Elbows and wrists stay under rounded cuffs at the ends of both sleeves.
  const sleeve =
    shape(
      `M-18 -1C-13 -24 13 -25 21 -1L${upperX + 17} 50 Q${upperX + 23} 70 ${upperX + 1} 76Q${upperX - 21} 72 ${upperX - 18} 55Z`,
      orange,
    ) +
    path(
      `M-17 0L${upperX - 7} 32L${upperX + 13} 54L${upperX - 5} 70 Q${upperX - 20} 63 ${upperX - 16} 53Z`,
      red,
    ) +
    shape(
      `M-18 0Q-12 -22 7 -16Q21 -13 21 1L${upperX * 0.42 + 19} 26Q${upperX * 0.42} 34 ${upperX * 0.42 - 18} 26Z`,
      pearl,
      3,
    ) +
    path(
      `M-16 0L${upperX * 0.42 - 8} 19L${upperX * 0.42 + 12} 27L${upperX * 0.42 - 17} 25Z`,
      oat,
    ) +
    line(
      `M${upperX * 0.52 - 15} 32 Q${upperX * 0.52} 39 ${upperX * 0.52 + 16} 33`,
      amber,
      3,
    ) +
    (close
      ? at(
          4 + upperX * 0.16,
          8,
          dot(0, 0, 11, teal, outline(2.4)) +
            dot(0, 0, 8, navy) +
            at(0, 0, sparkle, 0.8, 0.8),
        )
      : '')
  const fore =
    shape(
      `M-19 -5Q0 -12 19 -5 L${lowerX + 15} 55Q${lowerX} 65 ${lowerX - 14} 56Z`,
      orange,
    ) +
    path(`M-17 -3L${lowerX - 5} 42L${lowerX + 11} 49L${lowerX - 13} 53Z`, red) +
    line('M-7 3 Q4 8 13 3', amber, 3.5) +
    line(
      `M${lowerX * 0.6 - 10} 31 Q${lowerX * 0.6} 36 ${lowerX * 0.6 + 11} 30`,
      oat,
      3,
    ) +
    at(
      lowerX,
      51,
      shape('M-15 -13 Q-3 -9 15 -12 L17 6Q3 13 -16 7Z', navy, 3) +
        line('M-13 -7Q1 -3 13 -7', mint, 4) +
        line('M-12 2Q-2 6 13 1', high, 3),
    )
  const glove =
    shape(
      'M-11 -4L12 -4Q19 5 17 14L12 19 Q11 26 3 25 Q-3 31 -10 25Q-20 24 -16 10 Z',
      blue,
      3.5,
    ) +
    path('M-13 9Q-6 16 9 12L6 22L-4 25L-13 21Z', navy) +
    shape('M-4 -1Q-10 8 -3 13Q-1 19 3 19L8 13L7 0Z', high, 2.1) +
    line('M-9 17L-10 22 M-2 19L-3 25 M5 18L5 22', ink, 2) +
    line('M-12 4L-14 11', mint, 2)
  return { sleeve, fore, glove }
}

function legArt(dx: number, lean: number, k: number, near: boolean) {
  const thigh =
    shape(
      `M-20 2Q-12 -16 18 -6Q24 12 ${dx + 19} 82 Q${dx + 10} 99 ${dx - 16} 86Q${dx - 25} 74 -20 2Z`,
      blue,
    ) +
    path(
      `M-18 14L${dx - 6} 63L${dx + 13} 73L${dx + 7} 90L${dx - 15} 83Z`,
      navy,
    ) +
    line(`M16 18L${dx + 14} 65`, high, 4) +
    (near
      ? at(
          dx * 0.43,
          40,
          shape('M-15 -13H14L13 11L-10 15L-15 10Z', teal, 2.8) +
            shape('M-16 -14L15 -15L13 -5L-2 0L-16 -4Z', navy, 2) +
            line('M-8 -9H0', mint, 2.5),
        )
      : '')
  const heel = k === 4 || k === 3
  const toe = [37, near ? 31 : 50, 57, near ? 39 : 27, 31][k]!
  const boot = at(
    lean,
    0,
    shape(
      `M-19 104L19 100L${toe - 7} 111Q${toe + 7} 118 ${toe} 135L-25 135Q-30 128 -24 119Z`,
      navy,
    ) +
      shape(
        `M-24 127Q-2 130 ${toe} 125L${toe + 1} 137L15 137L9 134L5 137H-25Z`,
        ink,
        2,
      ) +
      line(`M-22 131L4 131M15 131L${toe - 3} 130`, oat, 3) +
      shape('M-19 36L22 36L15 78L20 103L13 117L-12 120L-22 109L-16 82Z', navy) +
      path('M-15 50L15 46L6 98L-8 107Z', blue) +
      shape('M-22 32Q-5 39 23 31L24 49Q0 57 -23 49Z', orange, 3) +
      line('M-18 38Q4 44 20 36', amber, 3.5) +
      line('M-14 56L-12 77', high, 3) +
      (heel ? line('M-1 57V87', ink, 3) : '') +
      shape('M-18 90Q0 96 17 88L19 99Q0 108 -20 100Z', teal, 3) +
      (heel ? '' : shape('M-7 92H6V102H-7Z', amber, 2.4)) +
      (heel
        ? line('M-15 113Q-2 120 13 115', high, 4)
        : path(
            `M7 124Q16 107 ${toe - 9} 115Q${toe - 2} 117 ${toe - 1} 123Z`,
            high,
          ) + line(`M14 121Q18 116 ${toe - 13} 117`, pearl, 2.6)),
  )
  const calf =
    shape(
      `M-17 0Q-17 -15 -1 -18Q18 -16 18 -2L${lean + 18} 49H${lean - 17}Z`,
      blue,
    ) +
    (heel
      ? line('M-13 2L4 5L-6 10', navy, 3)
      : at(
          k === 0 ? 0 : near && k === 1 ? 4 : k === 2 ? 8 : 5,
          0,
          shape('M-18 -3Q-3 -17 17 -4L15 12Q7 24 -11 16Z', navy, 2.8) +
            line('M-11 -1 Q0 -7 11 -2', high, 3),
          k === 0 ? 1 : 0.75,
        )) +
    boot
  return { thigh, calf }
}

export function drawView(name: string, artist?: FaceArtist): View {
  const index = [
    'front',
    'front-right',
    'right',
    'back-right',
    'back',
    'back-left',
    'left',
    'front-left',
  ].indexOf(name)
  if (index === -1) throw new Error('Unsupported Mira angle ' + name)
  // k=0..4 is the common projection from front to rear. On the other
  // side of the turn, reassign the radio, chest tag and named limbs.
  const k = Math.min(index, 8 - index)
  const mirror = index > 4 ? -1 : 1
  const joints: Joint[] = [],
    sockets: Socket[] = []
  // Draw relative to (0,0) at the top centre of the figure. The rig
  // consumes pivots and attachment points in 400 x 600 document space.
  const xy = (x: number, y: number): Point => [200 + x * mirror, 30 + y]
  const joint = (
    key: string,
    parent: string | undefined,
    x: number,
    y: number,
  ) => {
    const target = name + '-' + key
    joints.push({
      name: key,
      target,
      pivot: xy(x, y),
      ...(parent ? { parent } : {}),
    })
    return (art: string) =>
      `<g id="${target}" data-motion-units="document">${art}</g>`
  }
  const body = joint('body', undefined, 0, 307)
  const skull = joint(
    'head',
    'body',
    [0, 3, 7, 3, 0][k]!,
    174,
  )(head(k, mirror, artist))
  sockets.push({
    name: 'crown',
    joint: 'head',
    point: xy([0, -22, -34, -22, 0][k]!, 4),
  })
  // "near" is the visible side on a quarter view. At either pole
  // choose the anatomical right for a stable projection across the seam.
  const side = (near: boolean): Side => (near === mirror > 0 ? 'R' : 'L')
  function arm(near: boolean) {
    const s = side(near)
    const ax = (near ? [-50, -35, -8, 29, 50] : [50, 41, 13, -41, -50])[k]!
    const ex = (near ? [-65, -55, -22, 40, 65] : [65, 56, 35, -56, -65])[k]!
    const hx = (near ? [-65, -48, 3, 54, 65] : [65, 69, 52, -54, -65])[k]!
    const dir = Math.sign(ax)
    const { sleeve, fore, glove } = armArt(
      (ex - ax) * dir,
      (hx - ex) * dir,
      k === 0 || k === 4 || near,
    )
    const a = joint('arm' + s, 'body', ax, 208)
    const f = joint('forearm' + s, 'arm' + s, ex, 265)
    const h = joint('hand' + s, 'forearm' + s, hx, 321)
    sockets.push({ name: 'grip' + s, joint: 'hand' + s, point: xy(hx, 334) })
    return a(
      at(ax, 208, sleeve, dir) +
        f(h(at(hx, 321, glove, dir)) + at(ex, 265, fore, dir)),
    )
  }
  function leg(near: boolean) {
    const s = side(near)
    const hip = (near ? [-22, -16, -7, 14, 22] : [22, 17, 7, -17, -22])[k]!
    const knee = (near ? [-32, -28, -10, 26, 32] : [32, 30, 20, -19, -32])[k]!
    const ankle = (near ? [-42, -38, -21, 36, 42] : [42, 39, 29, -29, -42])[k]!
    const dir = k === 2 || (k === 1 && near) ? 1 : Math.sign(hip)
    const { thigh, calf } = legArt(
      (knee - hip) * dir,
      (ankle - knee) * dir,
      k,
      near || k === 0 || k === 4,
    )
    const l = joint('leg' + s, 'body', hip, 315)
    const c = joint('shin' + s, 'leg' + s, knee, 399)
    return l(at(hip, 315, thigh, dir) + c(at(knee, 399, calf, dir)))
  }
  const hips = at(
    0,
    0,
    shape('M-38 289H38L46 319Q36 343 0 342Q-40 341 -46 318Z', navy),
    k === 2 ? 0.7 : 1,
  )
  const torso = jacket(k, mirror)
  const harness =
    k === 2
      ? line('M-57 216Q-37 196 -15 199M-51 287L-13 292', ink, 20) +
        line('M-57 216Q-37 196 -15 199M-51 287L-13 292', blue, 13) +
        line('M-57 216Q-37 196 -15 199', high, 5)
      : ''
  // Far limbs remain in the rig even when the satchel hides them.
  const costume = k < 3 ? harness + pack(k) + torso : torso + pack(k)
  const farArm = arm(false)
  const nearArm = arm(true)
  const base = hips + leg(false) + leg(true)
  const layers =
    k === 4 || k === 0
      ? base + torso + nearArm + farArm + (k === 4 ? pack(k) : '')
      : farArm + base + costume + nearArm
  const svg = at(200, 30, body(layers + skull), mirror)
  return { svg, joints, sockets }
}
