import {
  P,
  L,
  G,
  E,
  R,
  many,
  at,
  ink,
  gold,
  navy,
  mint,
  milk,
  dark,
  skin,
  light,
  teal,
  pink,
  star,
  glow,
  Scene,
  type Keys,
  text,
} from './kit.mts'
export function coin(x: number, y: number, r = 1) {
  return at(
    x,
    y,
    E(0, 2, 26, '#be5728', 27, ink, 3) +
      E(0, -1, 25, gold, 25, ink, 2) +
      E(0, -1, 20, '#e97932', 20, milk, 2) +
      many(12, (i) => at(0, -1, E(17, 0, 1, milk), 1, 1, i * 30)) +
      P(
        'M0 -17L5 -6L16 -5L8 2L10 14L0 8L-10 14L-8 2L-16 -5L-5 -6Z',
        '#ffea75',
        ink,
        1.6,
      ) +
      E(0, -1, 3, pink) +
      P('M11 -21L20 -13L11 -12Z', ink),
    r,
  )
}
const palm =
  P(
    'M-120 38Q-95 11 -66 4Q-53 -9 -23 -15L13 -13Q24 -8 17 1L11 5Q18 10 11 19L1 26Q1 34 -10 35Q-11 43 -24 44L-64 43L-96 57Z',
    skin,
    ink,
    4,
  ) +
  P('M-66 22Q-48 42 -13 30L-16 40L-65 41Z', dark) +
  L('M-20 16L11 6M-25 26L1 25M-26 35L-12 35', ink, 2.7)
const thumb =
  P(
    'M-57 13Q-48 1 -22 1L-4 5Q6 8 1 16Q-3 21 -16 19L-33 19L-42 29',
    skin,
    ink,
    3.5,
  ) +
  P('M-15 6Q3 6 -2 14L-14 14Z', '#ec9569') +
  L('M-53 9Q-36 2 -21 5', light, 3)
const cuff =
  P('M-325 16Q-181 32 -97 -1L-79 57Q-202 123 -340 87Z', teal, ink, 5) +
  P('M-258 28L-118 13L-108 24Z', '#5ac9b1') +
  P('M-107 -2L-77 -6L-62 53L-89 64Z', '#135471', ink, 4) +
  L('M-94 1L-79 54', gold, 6) +
  L('M-134 14L-111 36M-151 46L-122 40', '#0b465b', 5)
export function exchange(s: Scene) {
  const a = [
    [0, 180, -18],
    [21, 123, -22],
    [54, 0, 0],
    [102, 0, 0],
    [119, 53, -18],
    [153, 239, -47],
  ]
  const b = [
    [0, -270, 55],
    [46, -204, 58],
    [56, -221, 56],
    [84, 0, 0],
    [109, 0, 0],
    [121, -12, 10],
    [151, -125, 41],
    [167, -136, 32],
  ]
  s.move('giving', a)
  s.move('violet-thumb', a)
  s.move('taking', b)
  s.move('clasp', b)
  s.move('token', [...a.slice(0, 3), ...b.slice(3)])
  s.k('glint', 'opacity', [
    [0, 0],
    [52, 0],
    [58, 1],
    [69, 0],
  ])
  s.turn('thumb', 435, 306, [
    [0, 32],
    [71, 32],
    [84, 0],
  ])
  const alien =
    P(
      'M435 2Q218 -60 86 -30Q58 -38 42 -24L10 -15Q2 -6 21 -6L54 -8Q64 2 45 4L5 10Q-8 23 12 24L56 19Q78 25 95 13L163 21L426 82Z',
      '#3f3590',
      ink,
      4,
    ) +
    L('M85 -19Q160 -34 337 0', mint, 7) +
    many(3, (i) => L(`M${89 + i * 13} -29l-9 46`, gold, 6))
  return (
    G('giving', at(480, 290, alien)) +
    G('taking', at(480, 290, palm + cuff)) +
    G('token', coin(480, 290) + G('glint', star(465, 272, 18, 'white'))) +
    G('clasp', G('thumb', at(480, 290, thumb))) +
    G(
      'violet-thumb',
      at(
        480,
        290,
        P('M58 -20Q51 -33 32 -23L15 -14Q3 -4 19 1L47 -6', '#6752c3', ink, 3) +
          L('M20 -8L26 -12', mint, 4),
      ),
    )
  )
}
export function box() {
  return (
    P('M-107 -54L-80 -80H103L113 -54V50L91 65H-107Z', '#98304a', ink, 6) +
    P('M-107 -54H92V65H-107Z', 'url(#pack)', ink, 5) +
    P('M-107 -55L-84 -79H105L92 -55Z', '#ffdd7e', ink, 4) +
    R(-111, -55, 207, 29, pink, 4, ink, 4) +
    R(-22, -55, 29, 118, '#f8bd40', 0, ink, 3) +
    P('M-22 -54L-1 -79H26L6 -54Z', milk, ink, 3) +
    R(31, -6, 45, 39, '#ffdd92', 2, ink, 3) +
    L('M42 21V3L37 9M42 3L47 9M62 21V3L57 9M62 3L67 9', ink, 3) +
    L('M-97 42L-84 54M-95 31L-73 52', '#c45436', 4)
  )
}
export function dispenser(s: Scene) {
  const load = s.start === 504
  if (s.start === 860)
    s.k('machine', 'y', [
      [0, 0],
      [44, 0],
      [49, 4],
      [69, -238],
    ])
  if (load) {
    s.k('beep', 'opacity', [
      [0, 0.1],
      [18, 0.1],
      [21, 1],
      [30, 0.1],
      [84, 0.1],
      [90, 1],
      [96, 0.2],
      [117, 1],
      [162, 0.3],
    ])
    s.k('push', 'y', [
      [0, 0],
      [108, 0],
      [111, 5],
      [122, 5],
      [126, 0],
    ])
    s.k('machine', 'y', [
      [0, -253],
      [8, -253],
      [22, 8],
      [26, -6],
      [33, 0],
      [133, 0],
      [146, 4],
      [149, -4],
      [152, 6],
      [155, -5],
      [159, 7],
      [165, -5],
      [171, 1],
      [175, -2],
      [180, 0],
    ])
  }
  return G(
    'machine',
    R(416, -36, 160, 230, '#381e35', 18, ink, 6) +
      R(427, 15, 138, 161, 'url(#bus)', 12, ink, 4) +
      R(436, 40, 120, 47, navy, 7, ink) +
      text('FARE', 449, 51, 2.5, mint) +
      R(439, 113, 57, 47, navy, 8, ink) +
      R(446, 120, 43, 31, ink, 5) +
      L('M450 136H486', '#773955', 4) +
      E(533, 133, 25, ink) +
      G(
        'push',
        E(533, 132, 19, '#b1294f') +
          E(533, 128, 17, pink) +
          L('M523 125Q529 115 540 120', milk, 3),
      ) +
      G('beep', R(451, 94, 88, 7, mint, 3) + glow(514, 99, 54, mint)) +
      R(371, 176, 259, 46, navy, 8, ink, 6) +
      R(382, 197, 237, 28, ink, 4) +
      many(11, (i) => P(`M${384 + i * 21} 183h12l-6 11h-12Z`, gold)),
  )
}
export function pay(s: Scene) {
  const a = [
    [0, -103, 188],
    [29, -111, 197],
    [59, -23, 13],
    [74, -22, 2],
    [83, -3, 0],
    [99, -56, 35],
    [111, 62, -11],
    [122, 62, -6],
    [146, -14, 147],
    [168, -50, 362],
  ]
  s.move('wrist', a)
  const arm = reach(
    s,
    'button',
    a.map(([f, x, y]) => [f!, x! + 399, y! + 168]),
    true,
    true,
  )
  s.show('pinch-front', [
    [0, 1],
    [96, 0],
  ])
  s.show('cash', [
    [0, 1],
    [83, 0],
  ])
  s.k(
    'cash',
    'scaleY',
    [
      [0, 0.69],
      [43, 0.69],
      [68, 0.26],
      [81, 0.12],
    ],
    [468, 136],
  )
  s.k(
    'cash',
    'scaleX',
    [
      [0, 0.69],
      [43, 0.69],
      [67, 0.67],
      [78, 0.31],
      [82, 0.06],
    ],
    [468, 136],
  )
  s.show('pinching', [
    [0, 1],
    [96, 0],
  ])
  s.show('point', [
    [0, 0],
    [96, 1],
  ])
  return (
    arm +
    G(
      'wrist',
      at(
        468,
        136,
        G('pinching', at(0, 0, palm, 0.74)) +
          G(
            'point',
            P(
              'M-82 23Q-55 -2 -38 -3L3 -3Q14 -1 5 8L-24 11Q-13 18 -22 25Q-16 39 -37 38Q-45 47 -65 44Z',
              skin,
              ink,
              4,
            ) + L('M-27 12L-46 16M-26 25L-38 28', dark, 3),
          ),
      ) +
        G('cash', coin(468, 136)) +
        G('pinch-front', at(468, 136, thumb, 0.74)),
    )
  )
}
// Continuous two-link sleeves follow the same palm keys as the parcel.
function reach(s: Scene, id: string, keys: Keys, near: boolean, press = false) {
  const base = near ? [162, 365] : [332, 346]
  const upper: Keys = [],
    lower: Keys = [],
    points: Keys = [],
    stretches: Keys = [],
    lengths: Keys = []
  for (const [f, x, y] of keys as [number, number, number][]) {
    const bx = base[0]!,
      by = base[1]! + (press ? 0 : Math.max(0, y - 397) * 0.62)
    const ex = press ? bx + (x - bx) * 0.53 : bx + (x - bx) * 0.42,
      ey = press
        ? Math.min(530, Math.max(354, y + 102))
        : Math.min(518, Math.max(by, y) + 47)
    points.push([f, ex, ey])
    upper.push([f, (Math.atan2(ey - by, ex - bx) * 180) / Math.PI])
    lower.push([f, (Math.atan2(y - ey, x - ex) * 180) / Math.PI])
    stretches.push([f, Math.hypot(ey - by, ex - bx) / 130])
    lengths.push([f, Math.hypot(y - ey, x - ex) / 140])
  }
  s.k(
    id + 'upper',
    'y',
    keys.map(([f, , y]) => [f!, press ? 0 : Math.max(0, y! - 397) * 0.62]),
  )
  s.turn(id + 'upper', base[0]!, base[1]!, upper)
  s.k(id + 'upper', 'scaleX', stretches, base)
  s.move(id + 'fore', points)
  s.turn(id + 'fore', 0, 0, lower)
  s.k(id + 'fore', 'scaleX', lengths, [0, 0])
  if (!press) s.move(id + 'hand', keys, 'linear')
  return (
    G(
      id + 'upper',
      at(
        base[0]!,
        base[1]!,
        R(-28, -34, 183, 68, teal, 32, ink, 5) +
          P('M-6 -31L22 -31L26 31H-4Z', gold, ink, 3) +
          L('M72 -26L101 -5M80 24L106 15', '#14536b', 5),
      ),
    ) +
    G(
      id + 'fore',
      R(-26, -29, 175, 60, '#197686', 29, ink, 5) +
        R(105, -29, 33, 59, navy, 7, ink, 4) +
        L('M120 -25V24', gold, 5) +
        L('M2 -22L37 -14L23 7', '#52bfa8', 6),
    ) +
    (press
      ? ''
      : G(
          id + 'hand',
          P(
            'M-14 -19Q-4 -42 4 -42Q12 -44 12 -31L11 -10L63 -7Q77 -3 65 6L55 7Q59 14 45 17L23 21Q0 23 -14 14Z',
            skin,
            ink,
            4,
          ) +
            L('M15 1L58 5M23 9L47 14', dark, 3) +
            L('M-6 -18L0 -31', light, 4),
        ))
  )
}
export function load(s: Scene) {
  const catchIt = s.start === 696
  const k: Keys = catchIt
    ? [
        [0, 495, 80],
        [47, 495, 80],
        [58, 495, 84],
        [63, 495, 75],
        [66, 495, 81],
        [71, 495, 83],
        [75, 495, 112],
        [78, 495, 152],
        [81, 495, 210],
        [84, 495, 290],
        [86, 495, 352],
        [88, 495, 378],
        [91, 495, 402],
        [95, 495, 390],
        [103, 495, 378],
        [115, 495, 386],
      ]
    : [
        [0, 495, 386],
        [16, 495, 392],
        [36, 476, 342],
        [47, 470, 307],
        [56, 474, 317],
        [75, 474, 315],
      ]
  s.move('parcel', k, 'linear')
  const hands = (offset: number) => [
    ...(catchIt
      ? [
          [0, 425 + offset, 539],
          [21, 444 + offset, 483],
          [49, 487 + offset, 410],
          [65, 472 + offset, 421],
          [79, 495 + offset, 401],
        ]
      : []),
    ...k
      .filter((row) => !catchIt || row[0]! >= 86)
      .map(([f, x, y]) => [f!, x! + offset, y! + 72]),
  ]
  const far = reach(s, 'far', hands(36), false),
    near = reach(s, 'near', hands(-108), true)
  if (catchIt)
    s.show('parcel', [
      [0, 0],
      [71, 1],
    ])
  if (catchIt) {
    s.show('burst', [
      [0, 0],
      [86, 1],
      [94, 0],
    ])
    s.scale('burst', 495, 396, [
      [0, 0.7],
      [85, 0.7],
      [94, 1.22],
    ])
  }
  return (
    far +
    '<defs><clipPath id="chute">' +
    R(0, 204, 960, 400, '#fff') +
    '</clipPath></defs>' +
    G('', G('parcel', box()), 'clip-path="url(#chute)"') +
    near +
    (catchIt
      ? G(
          'burst',
          many(13, (i) =>
            at(
              495,
              396,
              P('M-6 -138L0 -181L5 -136Z', i % 2 ? milk : gold),
              1,
              1,
              (i * 360) / 13,
            ),
          ),
        )
      : '')
  )
}

export function reveal(s: Scene) {
  s.k('lid', 'y', [
    [0, 0],
    [28, 0],
    [37, 9],
    [45, -37],
    [54, -298],
    [68, -482],
  ])
  s.turn('lid', 482, 281, [
    [0, 0],
    [38, 0],
    [50, -11],
    [61, -26],
  ])
  for (const [i, sgn] of [-1, 1].entries()) {
    const id = 'paper' + i
    s.k(
      id,
      'scaleX',
      [
        [0, 1],
        [57 + i * 19, 1],
        [73 + i * 19, 0.03],
        [85 + i * 19, -0.46],
        [94 + i * 19, -0.4],
      ],
      [480 + sgn * 174, 282],
    )
  }
  s.k('treasure', 'y', [
    [0, 4],
    [113, 4],
    [130, -7],
    [141, 0],
  ])
  s.k('flash', 'opacity', [
    [0, 0],
    [102, 0],
    [115, 1],
    [131, 0],
    [159, 0.8],
    [171, 0],
  ])
  s.turn('flash', 480, 278, [
    [0, 0],
    [105, 0],
    [129, 35],
    [168, 78],
  ])
  return (
    R(265, 125, 430, 336, ink, 20) +
    R(265, 104, 430, 327, 'url(#pack)', 15, ink, 6) +
    R(286, 124, 388, 285, '#692f41', 11, ink, 5) +
    P('M286 124L318 169H648L672 126Z', '#371f35') +
    R(310, 162, 338, 234, '#efa859', 10) +
    many(3, (i) =>
      at(
        480,
        274,
        P(
          'M-147 -73L-67 -108L2 -85L118 -91L160 -37L121 9L143 79L25 93L-63 116L-141 62L-115 18Z',
          i % 2 ? '#d78b67' : '#ffdf9b',
          '#aa624e',
          3,
        ),
        1 - i * 0.15,
        1 - i * 0.15,
        i * 10,
      ),
    ) +
    G(
      'treasure',
      glow(480, 278, 121) +
        coin(480, 278, 1.45) +
        G('flash', star(451, 248, 31, 'white') + star(518, 278, 16, milk)),
    ) +
    many(2, (i) =>
      G(
        'paper' + i,
        at(
          480,
          278,
          P(
            'M-174 -127L32 -106L16 -39L32 38L15 114L-174 129Z',
            i ? '#ffdf9f' : '#ffcd81',
            '#b95741',
            3,
          ) +
            P('M-174 -127L-106 -30L-18 -64L-106 6L-174 129Z', '#ef9c5e') +
            L('M-158 8L-102 27L-61 89', '#ffecbc', 7),
          i ? -1 : 1,
          1,
        ),
      ),
    ) +
    at(
      296,
      379,
      P(
        'M-340 43H-72L-35 -12Q0 -49 11 -29L8 25Q13 47 -40 91L-272 194Z',
        skin,
        ink,
        5,
      ) +
        P('M-252 20L-137 23L-111 133L-279 184Z', teal, ink, 5) +
        L('M-156 34L-136 127', gold, 13),
    ) +
    G(
      'lid',
      R(250, 90, 460, 347, pink, 18, ink, 7) +
        R(262, 99, 435, 321, 'url(#pack)', 12, ink, 3) +
        R(450, 92, 62, 342, gold, 2, ink, 4) +
        L('M464 100V427', milk, 7) +
        R(536, 172, 117, 96, milk, 5, ink, 5) +
        at(
          562,
          196,
          L('M0 47V0L-10 13M0 0L10 13M64 47V0L54 13M64 0L74 13', ink, 6),
        ) +
        P(
          'M131 -128L266 78L390 75Q410 87 388 99L354 106Q361 155 339 158Q321 165 307 155Q290 163 275 151L241 124L23 -57Z',
          skin,
          ink,
          5,
        ) +
        L('M277 150L270 119M306 152L300 116M335 154L330 115', dark, 4) +
        P('M85 -110L238 28L180 104L20 -29Z', teal, ink, 5) +
        L('M220 20L166 87', gold, 9),
    )
  )
}
export function opened(s: Scene) {
  s.move('offer', [
    [0, 0, 0],
    [68, 0, 0],
    [85, -18, -13],
    [100, 0, 0],
    [118, 0, -10],
    [127, 0, 0],
  ])
  return G(
    'offer',
    at(492, 418, box()) +
      P(
        'M380 371L327 330L426 341L548 345L650 322L599 377Z',
        '#ffce7e',
        ink,
        5,
      ) +
      P('M381 369L342 416L558 422L584 370Z', '#ffb04f', ink, 5) +
      P(
        'M380 367L427 347L531 350L584 370L513 392L422 382Z',
        '#ffdc8c',
        '#d47749',
        3,
      ) +
      at(482, 364, coin(0, 0), 0.78, 0.48) +
      L('M395 374L497 383L562 373', '#ffdf9b', 5) +
      at(
        391,
        438,
        at(0, 0, cuff, 0.78) +
          P(
            'M-61 -20L-37 -53Q-22 -64 -16 -52L-19 -24L26 -33Q46 -37 43 -24L34 -16Q51 -9 39 4Q43 18 20 26L-21 32L-51 21Z',
            skin,
            ink,
            5,
          ) +
          L('M-7 -8L35 -16M-5 7L37 3M-10 21L18 17', dark, 4),
      ),
  )
}
