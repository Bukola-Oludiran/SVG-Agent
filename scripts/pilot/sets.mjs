import {
  ink,
  paper,
  gold,
  aqua,
  teal,
  rose,
  rep,
  g,
  at,
  group as G,
  fade,
  p,
  l,
  e,
  dot,
  b,
  grad,
  star,
  glow,
  animator,
} from './ink.mjs'
import { arm, cat, robot, act, pin } from './cast.mjs'
const metal = grad('metal'),
  brass = grad('brass'),
  navy = '#18233c',
  violet = '#54446c'
const grid = (n, w, c) => rep(n, (i) => b(i * w, 0, w - 3, 400, c, 4, ink, 2))
function weather(a, rows, inside = false) {
  const { loop, tr } = a
  let sky =
    b(-100, -100, 1500, 900, grad('sky')) +
    rep(84, (i) =>
      i % 7
        ? dot((i * 477) % 1300, (i * 197) % 420, 1 + (i % 2), '#ffe2bd')
        : star((i * 177) % 1300, (i * 73) % 450, 0.6),
    ) +
    at(
      911,
      174,
      dot(0, 0, 173, grad('halo')) +
        dot(0, 0, 72, '#fff7bc') +
        dot(24, -17, 60, '#414071'),
    ) +
    G('storm', b(-100, -100, 1500, 900, grad('squall'))) +
    G(
      'morningSky',
      b(-100, -100, 1500, 900, grad('dawn')) +
        dot(877, 429, 120, paper) +
        glow(877, 429, 324),
    )
  tr('storm', 'opacity', [
    [0, 0],
    [55, 0],
    [62, 1],
  ])
  tr('morningSky', 'opacity', [
    [0, 0],
    [260, 0],
    [272, 0.8],
    [295, 1],
  ])
  for (let k = 0; k < 3; k++) {
    const sc = 1 + k * 0.3
    const cloud =
      p(
        'M0 40Q11 23 50 23Q68-2 88 8C111-27 169-22 182 16Q224 6 241 30Q288 29 307 40Z',
        k === 0 ? '#9584bf' : k === 1 ? '#5b658e' : '#404869',
      ) + l('M80 50h128m15 0h44', '#ab9abc', 3)
    const id = 'cloud' + k
    sky += fade(
      0.38,
      G(
        id,
        rep(8, (i) =>
          at(-200 + 300 * i, 84 + 110 * k + ((i * 119) % 95), cloud, sc),
        ),
      ),
    )
    loop(id, 'x', 35 - 8 * k, [0, -600], 'linear')
  }
  sky += G('flash', b(0, 0, 1280, 720, '#edfaff'))
  tr('flash', 'opacity', [
    [0, 0],
    ...[60.7, 63.23, 77, 86.5, 158, 228.8, 236, 240.28, 244.6].flatMap((t) => [
      [t - 0.05, 0],
      [t, 0.87],
      [t + 0.09, 0],
      [t + 0.19, 0.45],
      [t + 0.51, 0],
    ]),
  ])
  sky +=
    p(
      'M-30 407L96 374L123 394L221 362L296 409L474 347L595 410L702 384L799 427L944 399L995 370L1040 381L1171 328L1340 404V559H-40Z',
      '#45456d',
    ) +
    p(
      'M0 449L97 412L199 432L244 397L389 455L584 411L763 450L971 435L1109 388L1300 432V490H0Z',
      '#2a375d',
    ) +
    b(-20, 466, 1340, 340, grad('water')) +
    rep(56, (i) =>
      at(
        (i * 287) % 1280,
        435 + ((i * 17) % 26),
        b(0, 0, 4, 5, gold, 1) + fade(0.45, l('M0 36l-3 20', gold, 2)),
      ),
    )
  for (let k = 0; k < 4; k++) {
    const id = 'wake' + k
    sky += G(
      id,
      rep(17, (i) =>
        at(
          i * 126 - 320,
          486 + 60 * k + ((i * 13) % 46),
          l('M0 0q16-5 35-1t47 0', k % 2 ? '#5089a7' : '#6caebb', 2 + k),
        ),
      ),
    )
    loop(id, 'x', 3 + k * 0.31, [-45, 52, -45])
    loop(id, 'y', 2 + k * 0.17, [0, 5, 0, -4, 0])
  }
  const rain = rep(3, (j) =>
    at(
      -285 * j,
      620 * j,
      rep(76, (i) =>
        l(
          `M${((i * 317) % 1910) - 25} ${((i * 291) % 620) - 570}l-16 35`,
          '#d0f7ff',
          (i % 2) + 1,
        ),
      ),
    ),
  )
  tr('rain', 'opacity', [
    [0, 0.09],
    [54, 0.09],
    [62, 0.37],
    [226, 0.26],
    [238, 0.58],
    [257, 0.26],
    [270, 0],
  ])
  loop('rain', 'x', 0.68, [0, -285], 'linear')
  loop('rain', 'y', 0.68, [0, -620], 'linear')
  return sky + G('rain', rain)
}
function clock(a) {
  a.tr('minute', 'rotation', [
    [0, -6],
    [22, -6],
    [23.5, 0],
    [24, -6],
    [57, 0],
    [210, 8],
    [285, 15],
  ])
  a.loop('tick', 'rotation', 60, [0, 360], 'linear')
  return at(
    1083,
    174,
    dot(0, 6, 124, ink) +
      dot(0, 0, 119, brass, ink, 7) +
      dot(0, 0, 102, ink) +
      dot(0, 0, 94, '#ffe6a7') +
      rep(60, (i) =>
        g(
          'rotate(' + i * 6 + ')',
          l('M0-87v' + (i % 5 ? 4 : 13), navy, i % 5 ? 2 : 6),
        ),
      ) +
      star(0, 0, 2.6, '#da9558') +
      G('minute', l('M0 9V-72', ink, 7)) +
      l('M0 4L-17-47', ink, 10) +
      G('tick', l('M0-80V21', rose, 3)) +
      dot(0, 0, 10, gold, ink, 4),
  )
}
function speaker(a, rows) {
  a.tr('calls', 'opacity', [
    [0, 0],
    ...rows
      .filter((r) => r.who === 'J')
      .flatMap(({ at, end }) => [
        [at - 0.2, 0],
        [at, 0.94],
        [end - 0.5, 1],
        [end - 0.2, 0],
      ]),
  ])
  a.loop('dial', 'rotation', 0.21, [-19, 20, -19])
  return at(
    146,
    475,
    b(-100, -152, 202, 254, grad('wood'), 27, ink, 8) +
      b(-87, -138, 176, 210, brass, 20, ink, 4) +
      b(-76, -125, 153, 108, ink, 16) +
      rep(6, (i) => b(-64, -114 + i * 16, 128, 7, '#905143', 5)) +
      b(-67, -4, 103, 48, ink, 9) +
      b(-59, 4, 87, 29, '#b54e38', 5) +
      dot(56, 17, 13, metal, ink, 4) +
      G(
        'calls',
        glow(-12, 11, 160) +
          b(-59, 4, 87, 29, gold, 5) +
          at(-20, 31, G('dial', l('M0 0V-24', ink, 3))) +
          dot(56, 17, 10, aqua),
      ) +
      rep(3, (i) => dot(-46 + 44 * i, 56, 9, navy, ink, 3)),
  )
}
export function room(rows, voices) {
  const a = animator(),
    { loop, tr } = a
  let art = weather(a, rows, true)
  art +=
    b(0, 0, 202, 720, grad('wood')) +
    b(986, 0, 310, 720, grad('wood')) +
    at(0, 330, grid(5, 44, '#74383d')) +
    at(1000, 325, grid(7, 45, '#71393c')) +
    p('M0 0H1280V42H1012L854 32H349L189 117H0Z', metal, ink, 9) +
    rep(3, (i) =>
      at(
        [188, 636, 987][i],
        0,
        b(-14, -2, 28, 566, metal, 8, ink, 5) +
          b(-21, 67, 42, 41, brass, 5, ink, 4),
      ),
    ) +
    b(184, 395, 814, 21, metal, 5, ink, 5) +
    b(185, 49, 794, 8, '#b57359') +
    p(
      'M182 320V5H504Q218 59 182 320M985 320V5H706Q957 47 985 320',
      metal,
      ink,
      6,
    ) +
    l('M107 346V33H-3M1202 583V318Q1202 288 1242 288H1290', ink, 42) +
    l('M107 346V33H-3M1202 583V318Q1202 288 1242 288H1290', '#cb8052', 30) +
    l('M99 333V39H0M1194 563V310', '#ffd181', 4) +
    b(0, 508, 1280, 199, grad('wood'), 3, ink, 8) +
    clock(a) +
    at(
      1121,
      429,
      b(-65, -108, 132, 200, metal, 16, ink, 6) +
        b(-49, -91, 98, 74, ink, 7) +
        rep(4, (i) =>
          b(-40, -83 + i * 16, 65 + i * 4, 5, i === 3 ? rose : aqua, 3),
        ) +
        dot(0, 36, 40, brass, ink, 6) +
        l('M-14 42l34-20', ink, 9),
    ) +
    speaker(a, rows)
  art +=
    G('blackout', b(0, 0, 1280, 720, '#0c1027')) +
    cat() +
    b(-10, 562, 1310, 180, grad('wood'), 8, ink, 7) +
    l('M0 572H1280', '#ffb467', 4) +
    rep(23, (i) => l(`M${i * 60} 578l${(i - 10) * 11} 145`, '#482335', 3)) +
    p('M69 720L153 618H788L877 730', metal, ink, 8) +
    rep(3, (i) =>
      at(
        248 + 173 * i,
        677,
        b(-70, -39, 139, 75, ink, 12) +
          b(-61, -31, 121, 59, '#175064', 7) +
          rep(11, (j) =>
            b(
              -55 + 10 * j,
              -18 + 3 * ((j * 11) % 9),
              6,
              31 - 3 * ((j * 11) % 9),
              j > 8 ? gold : aqua,
              2,
            ),
          ),
      ),
    ) +
    arm(-1) +
    arm(1) +
    at(
      1052,
      622,
      b(-74, -57, 144, 97, ink, 36, ink, 8) +
        b(-89, -52, 143, 44, '#a73937', 19, ink, 6) +
        b(-82, -43, 129, 22, rose, 11) +
        b(-12, -28, 24, 82, gold, 6, ink, 5),
    )
  art += at(846, 321, G('travel', G('hover', G('bank', robot()))))
  tr(
    'hover',
    'y',
    Array.from({ length: 401 }, (_, i) => [
      i * 0.75,
      i * 0.75 >= 209 && i * 0.75 <= 225 ? 0 : 11 * Math.sin(i * 1.32),
    ]),
  )
  tr(
    'bank',
    'rotation',
    Array.from({ length: 201 }, (_, i) => [
      i * 1.5,
      i * 1.5 >= 209 && i * 1.5 <= 225 ? 0 : 4 * Math.sin(i * 1.42),
    ]),
  )
  tr('travel', 'x', [
    [0, 90],
    [7, 0],
    [21, 29],
    [33, -24],
    [36, -38],
    [51, 0],
    [82, 7],
    [100, -21],
    [125, -22],
    [131, 12],
    [166, -19],
    [188, -45],
    [202, -15],
    [206, 0],
    [210, -126],
    [224, -126],
    [226, -32],
    [227.2, 226],
    [227.95, 800],
    [270, 800],
    [271, 0],
    [283, -32],
    [295, -58],
  ])
  tr('travel', 'y', [
    [0, -55],
    [8, 0],
    [20, 48],
    [29, 0],
    [34, -23],
    [39, 0],
    [42, 0],
    [63, -40],
    [66, 0],
    [98, 0],
    [100, -50],
    [103, 0],
    [122, -28],
    [153, -43],
    [164, -4],
    [179, 7],
    [193, -30],
    [200, 1],
    [206, 0],
    [209, -48],
    [225, -48],
    [226, -44],
    [228, 204],
    [271, 0],
    [288, -17],
    [294, 12],
  ])
  tr('blackout', 'opacity', [
    [0, 0],
    [63, 0],
    [63.35, 0.66],
    [64, 0.32],
    [65, 0.22],
    [269, 0.22],
    [272, 0],
  ])
  act(a, rows, voices)
  return a.finish(
    art +
      G('lamplight', glow(84, 51, 235)) +
      at(
        64,
        0,
        l('M0 0V86', ink, 10) +
          dot(0, 136, 27, paper, ink, 6) +
          p('M-75 130L-21 70H22L73 130Z', grad('orb'), ink, 7),
      ) +
      glow(64, 138, 158),
  )
}
import { loadVendoredFont } from '../../src/type/font-loader.ts'
const font = loadVendoredFont('Inter-Bold.ttf'),
  serif = loadVendoredFont('SourceSerif4-Bold.ttf')
function type(
  words,
  y,
  h,
  color = paper,
  fontFace = font,
  x = 640,
  space = 0.04,
) {
  const opts = { letterSpacing: space, kerning: true }
  return p(
    fontFace
      .getPath(
        words,
        x - fontFace.getAdvanceWidth(words, h, opts) / 2,
        y,
        h,
        opts,
      )
      .toPathData(2),
    color,
  )
}
function tower() {
  return (
    p('M-100 0L-53-365H53L100 0Z', paper, ink, 7) +
    p('M0-365H53L100 0H21Z', '#b2796a') +
    p(
      'M-76-201L63-295L71-234L-85-130ZM-94-63L77-180L86-107L-101 9Z',
      rose,
      ink,
      4,
    ) +
    rep(3, (i) =>
      at(
        -24 + i * 12,
        -71 - i * 98,
        b(-14, -22, 30, 54, ink, 14) +
          b(-8, -15, 17, 32, gold, 6) +
          glow(0, 0, 46),
      ),
    ) +
    b(-95, -380, 190, 24, metal, 8, ink, 5) +
    b(-68, -473, 136, 95, grad('glass'), 4, ink, 7) +
    G(
      'beacon',
      b(-60, -470, 120, 84, brass, 3) +
        glow(0, -425, 186) +
        dot(0, -425, 31, paper),
    ) +
    rep(4, (i) => b(-64 + i * 40, -471, 7, 90, navy, 3)) +
    p('M-96-471L-26-520H27L97-471Z', grad('coat'), ink, 6) +
    b(-100, -479, 200, 13, metal, 5, ink, 5) +
    l('M0-518V-560', ink, 8) +
    dot(0, -556, 10, gold, ink, 4) +
    l('M-110-372V-421H110V-372M-110-400H110', ink, 5) +
    b(-117, -377, 234, 19, metal, 5, ink, 4) +
    rep(9, (i) => l(`M${-107 + 27 * i}-420v44`, ink, 4))
  )
}
function boat(a) {
  a.loop('paddle', 'rotation', 2.2, [0, 360], 'linear')
  a.loop('flag', 'rotation', 0.9, [-7, 10, -7])
  a.loop('boat', 'rotation', 3.8, [-4, 6, -4])
  a.loop('boat', 'y', 2.87, [-13, 8, -13])
  const smoke = rep(4, (i) => {
    const id = 'smoke' + i
    a.loop(id, 'y', 2 + i * 0.17, [0, 23, 0])
    a.loop(id, 'x', 1.7 + i * 0.07, [-18, 0, -18])
    return fade(
      0.52,
      G(id, e(91 + 72 * i, -211 - i * 9, 50 + i * 11, 25 + i * 3, '#c3b5bf')),
    )
  })
  return G(
    'boat',
    smoke +
      l('M-120-165L-99-245L83-132M-100-143V-258', ink, 5) +
      at(
        -100,
        -249,
        G(
          'flag',
          p('M0 0H93L65 16L94 38H0Z', rose, ink, 5) + star(32, 18, 0.7),
        ),
      ) +
      b(43, -196, 80, 117, grad('coat'), 10, ink, 6) +
      b(33, -202, 99, 29, metal, 5, ink, 5) +
      b(-159, -146, 191, 92, paper, 13, ink, 6) +
      b(-173, -159, 221, 23, metal, 8, ink, 5) +
      rep(4, (i) => b(-144 + i * 44, -125, 32, 53, grad('orb'), 7, ink, 5)) +
      b(-191, -81, 393, 70, brass, 7, ink, 6) +
      rep(
        8,
        (i) =>
          b(-179 + i * 46, -71, 36, 40, grad('glass'), 5, ink, 4) +
          b(-174 + i * 46, -67, 24, 21, gold, 4),
      ) +
      p('M-266-48L-165-17H237L194 52H-178Q-227 39-266-48', metal, ink, 8) +
      l('M-225 8L-187 30H190', rose, 12) +
      at(
        85,
        4,
        dot(0, 0, 63, ink) +
          G(
            'paddle',
            dot(0, 0, 53, grad('coat')) +
              rep(8, (i) =>
                g('rotate(' + 45 * i + ')', l('M0 0V-46', gold, 8)),
              ) +
              dot(0, 0, 20, brass, ink, 5),
          ),
      ) +
      star(-183, 3, 0.9) +
      dot(-168, -117, 12, paper) +
      glow(-168, -117, 105) +
      fade(0.24, p('M-161-125L-576-88V-1L-161-112Z', paper)),
  )
}
function swell(a, base = 553) {
  return rep(3, (k) => {
    const id = 'surf' + k
    a.loop(id, 'x', 3.5 - k * 0.66, [0, -244], 'linear')
    a.loop(id, 'y', 2 + k * 0.72, [0, 12, 0, -4, 0])
    const line = `M-380 ${base + k * 58}` + 'q61 -48 122 0t122 0'.repeat(10)
    return G(
      id,
      p(line + 'v280h-2440Z', ['#205378', '#19375c', '#142441'][k]) +
        l(line, k === 0 ? '#8acecb' : '#447798', 5) +
        rep(13, (i) =>
          at(
            182 * i - 340,
            base + 26 + k * 58,
            l('M0 0q18-13 50-5t31 0', '#5289aa', 3),
          ),
        ),
    )
  })
}
export function sea(rows) {
  const a = animator(),
    { loop, tr, toggle } = a
  tr('beacon', 'opacity', [
    [0, 1],
    [62, 1],
    [62.1, 0],
  ])
  loop('sweep', 'rotation', 6, [-9, 17, -9])
  toggle('ray', [[0, 62]])
  toggle('card', [[54, 60]])
  toggle('credits', [[295, 301]])
  loop('circles', 'opacity', 1.33, [0.3, 0.9, 0.3])
  toggle('rings', [[255, 268]])
  tr('return', 'x', [
    [0, 1620],
    [259, 1400],
    [267, 1050],
    [271, 657],
    [295, 620],
  ])
  const scene =
    weather(a, rows) +
    at(
      321,
      146,
      G(
        'ray',
        G('sweep', fade(0.24, p('M0-17L1334-205V152L0 15Z', '#fff2b5'))),
      ),
    ) +
    at(321, 570, tower()) +
    p(
      'M-20 579L125 500L179 516L239 491L422 510L460 501L526 553L595 601H-30Z',
      ink,
    ) +
    p('M56 544L144 511L191 535L263 511L239 547L161 587Z', '#4a4269') +
    at(
      370,
      170,
      G(
        'rings',
        G(
          'circles',
          rep(4, (i) =>
            g(
              'scale(' + (1 + i * 1.05) + ')',
              l('M70 -60Q130 0 70 60', gold, 3),
            ),
          ),
        ),
      ),
    ) +
    at(0, 536, G('return', at(0, 0, boat(a), 0.58))) +
    swell(a) +
    G(
      'card',
      b(0, 0, 1280, 720, '#17112e', 0) +
        b(35, 35, 1210, 650, 'none', 32, '#bc8057', 3) +
        b(45, 45, 1190, 630, 'none', 27, '#634256', 2) +
        glow(640, 206, 300) +
        rep(24, (i) =>
          at(
            640,
            196,
            g(
              'rotate(' + 15 * i + ')',
              l('M0 -67v-' + (i % 2 ? 13 : 30), gold, 3),
            ),
          ),
        ) +
        star(640, 196, 2.7) +
        type('T H E   N I G H T   S H I F T', 347, 26, gold) +
        type('Leave It On', 490, 134, paper, serif, 640, -0.035) +
        type('G U L L   R O C K     /     0 1', 592, 17, '#68d7c9'),
    ) +
    G(
      'credits',
      fade(0.71, b(0, 0, 1280, 720, ink)) +
        type('Leave It On', 269, 100, paper, serif) +
        type('A N   S V G - A G E N T   P I L O T', 340, 22, gold) +
        type('NELL   /   BIX   /   JUNE   /   DAD', 441, 20, paper) +
        type(
          'Stock voices by Kokoro   ·   Original art and music',
          485,
          20,
          '#fbd69b',
        ) +
        star(640, 560, 1.3, aqua),
    )
  return a.finish(scene)
}
export function sky(rows) {
  const a = animator()
  a.tr('cross', 'x', [
    [0, 870],
    [72, 793],
    [77, 589],
    [87, 753],
    [94, 583],
    [158, 762],
    [161, 629],
    [263, 743],
    [267, 399],
  ])
  a.loop('cross', 'y', 4, [14, -21, 14])
  a.loop('fogbank', 'x', 6, [0, -158, 0])
  return a.finish(
    weather(a, rows) +
      p('M-35 584L70 331L137 462L172 429L268 609Z', navy, ink, 7) +
      at(0, 476, G('cross', boat(a))) +
      swell(a, 523) +
      fade(
        0.39,
        G(
          'fogbank',
          rep(6, (i) =>
            e(321 * i - 112, 468 + (i % 2) * 37, 309, 77, grad('mist')),
          ),
        ),
      ),
  )
}
export function deck(rows, voices) {
  const a = animator(),
    { tr, toggle, loop } = a
  act(a, rows, voices, { nell: false })
  tr('dock', 'x', [
    [0, -500],
    [248, -450],
    [249, 68],
    [250, 0],
  ])
  tr('dock', 'y', [
    [0, 150],
    [248, 150],
    [249, 65],
    [250, 0],
  ])
  tr('dock', 'rotation', [
    [0, 12],
    [249, -14],
    [250, 0],
  ])
  tr('valve', 'rotation', [
    [0, 0],
    [98, 0],
    [98.6, -10],
    [99.8, 9],
    [100, 0],
    [251, 0],
    [255, -3],
    [269, 0],
  ])
  toggle('call', [[254.95, 269]])
  loop('signal', 'opacity', 1, [0.29, 1, 0.29])
  const horn =
    at(
      719,
      395,
      G(
        'valve',
        p('M-55 8Q170-18 288-200L366 39Q181 8-45 77Z', brass, ink, 9) +
          l('M40 17Q202-15 275-123', paper, 7) +
          at(
            329,
            -82,
            e(0, 0, 76, 150, brass, ink, 7) +
              e(4, 0, 54, 128, grad('wood'), ink, 6) +
              e(22, 4, 29, 81, ink),
            1,
            -17,
          ) +
          b(-48, -22, 63, 118, metal, 9, ink, 5) +
          rep(4, (i) => pin(1, -5 + i * 28, 5)),
      ),
    ) +
    at(
      1075,
      300,
      G(
        'call',
        G(
          'signal',
          glow(0, 0, 254) +
            rep(3, (i) => at(i * 37, 0, l('M52 -84Q101 0 52 84', gold, 8))),
        ),
      ),
    )
  return a.finish(
    weather(a, rows) +
      rep(6, (i) => b(i * 254 - 9, 0, 25, 589, metal, 4, ink, 6)) +
      l('M0 74H1280M0 491H1280', navy, 26) +
      l('M0 72H1280M0 490H1280', '#9c7874', 4) +
      b(0, 569, 1280, 200, grad('wood'), 0, ink, 8) +
      rep(13, (i) => l(`M${i * 105} 571l${(i - 6) * 42} 165`, ink, 5)) +
      p('M333 580H753L679 419H433Z', metal, ink, 7) +
      b(379, 449, 329, 42, brass, 8, ink, 8) +
      b(434, 408, 211, 63, ink, 17) +
      horn +
      at(540, 303, G('dock', robot())) +
      b(430, 432, 218, 34, metal, 9, ink, 7) +
      rep(6, (i) => b(452 + 31 * i, 443, 18, 9, i < 4 ? gold : aqua, 4)) +
      pin(424, 471) +
      pin(673, 471),
  )
}
export function rise(rows, voices) {
  const a = animator()
  act(a, rows, voices, { nell: false })
  const { tr, loop } = a
  const flight = [
    [228, 234, 585, -29],
    [230, 501, 334, 11],
    [232, 691, 278, 14],
    [234, 688, 361, -23],
    [235, 449, 465, -7],
    [236, 562, 230, 31],
    [237, 819, 378, 24],
    [238, 684, 281, -32],
    [239, 625, 209, -28],
    [240, 548, 318, 50],
    [241, 496, 442, 98],
    [242, 447, 598, 154],
    [244, 457, 598, 154],
    [245, 581, 523, 293],
    [246, 697, 312, 378],
    [248, 1037, 144, 377],
  ]
  for (const [j, prop] of ['x', 'y', 'rotation'].entries())
    tr(
      'fly',
      prop,
      flight.map((v) => [v[0], v[j + 1] * (j === 1 ? -1 : 1)]),
    )
  loop('shaft', 'y', 1.38, [0, -340], 'linear')
  loop('speed', 'y', 0.52, [0, -360], 'linear')
  loop('chain', 'y', 1.8, [0, -412], 'linear')
  tr('gust', 'x', [
    [0, 1600],
    [234, 1600],
    [235, 917],
    [236.4, 50],
    [237, -420],
    [238, -540],
  ])
  const pulley =
    b(-98, -24, 196, 48, metal, 7, ink, 8) +
    dot(0, 0, 66, brass, ink, 8) +
    dot(0, 0, 47, metal, ink, 6) +
    pin(0, 0, 27)
  return a.finish(
    weather(a, rows) +
      G(
        'shaft',
        rep(5, (i) =>
          at(
            0,
            i * 340 - 540,
            b(-3, 0, 295, 340, grad('wood'), 5, ink, 7) +
              b(2, 30, 295, 31, brass, 4, ink, 6) +
              rep(5, (j) => pin(25 + j * 58, 46)) +
              b(84, 111, 112, 174, metal, 55, ink, 6) +
              b(102, 127, 71, 133, grad('orb'), 38, ink, 5) +
              l('M138 124v128M100 199h85', navy, 7),
          ),
        ),
      ) +
      G(
        'speed',
        rep(50, (i) =>
          l(
            `M${(i * 317) % 1300} ${((i * 197) % 1250) - 540}l-15 104`,
            '#a2c4d7',
            2,
          ),
        ),
      ) +
      G('fly', robot()) +
      at(
        0,
        331,
        G(
          'gust',
          p('M-220-44Q-45-105 163-30L240 36L-50 80Z', grad('coat'), ink, 7) +
            l('M-229-43L178 32', paper, 9) +
            l('M-182 65Q-71 3 53-48', gold, 7),
        ),
      ) +
      at(
        1171,
        0,
        G(
          'chain',
          l('M0-560V890', ink, 32) +
            rep(5, (i) => at(0, i * 412 - 601, pulley)),
        ),
      ),
  )
}
// Two glimpses of the same hallway, seen from the landing.
export function hall(rows) {
  const a = animator(),
    { tr } = a
  const wood = grad('wood')
  const stairs = rep(9, (i) =>
    at(
      140 + i * 61,
      599 - i * 48,
      b(-40, 0, 109, 55, wood, 3, ink, 5) +
        b(-52, -12, 125, 18, '#ca7450', 4, ink, 5),
    ),
  )
  const light = at(
    891,
    204,
    l('M0-240V-34', ink, 10) +
      p('M-77 0L-34-56H35L77 0Z', brass, ink, 7) +
      b(-46, 0, 92, 92, metal, 16, ink, 6) +
      G(
        'light',
        glow(0, 61, 405) +
          b(-37, 5, 74, 74, paper, 16) +
          p('M-32 78L-415 554H327L34 78Z', '#ffbe5740') +
          glow(0, 57, 242),
      ) +
      l('M0 0V89M-40 45H40', ink, 6),
  )
  tr('light', 'opacity', [
    [0, 0.02],
    [189.8, 0.02],
    [189.94, 1],
    [190.14, 0.53],
    [190.44, 1],
  ])
  tr('warm', 'opacity', [
    [0, 0],
    [189.8, 0],
    [190.5, 0.72],
  ])
  tr('knob', 'rotation', [
    [0, 0],
    [165.4, 0],
    [165.7, 21],
    [166, 0],
  ])
  tr('little', 'x', [
    [0, 39],
    [165, 39],
    [168, 379],
    [169, 804],
    [188, 800],
    [189.8, 347],
    [191, 342],
    [192.9, 222],
  ])
  tr('little', 'y', [
    [0, 0],
    [165, 0],
    [168, 275],
    [169, 614],
    [188, 614],
    [189.8, 242],
    [191, 242],
    [192.9, 144],
  ])
  const kid =
    p(
      'M-56 8L-68-57L-28-38Q0-48 22-35L69-60L58 12Q65 47 30 57L51 148H-51L-28 57Q-66 52-56 8Z',
      ink,
      navy,
      6,
    ) +
    p('M-55-43Q-62-108 6-109Q56-106 59-48Z', teal, ink, 6) +
    b(-70, -57, 140, 31, '#4ec3b4', 10, ink, 6) +
    p('M-42 50H40V81L-36 74L-111 97L-100 67Z', gold, ink, 5) +
    l('M-18 133l-7 44m52-46l7 43', ink, 19) +
    e(41, 6, 10, 17, gold) +
    dot(45, 4, 5, ink)
  return a.finish(
    b(0, 0, 1280, 720, grad('glass')) +
      at(623, 140, grid(11, 66, '#493045')) +
      b(629, 40, 652, 530, '#313048', 5, ink, 8) +
      b(630, 73, 622, 458, '#524158', 20, ink, 8) +
      b(0, 520, 1280, 213, wood) +
      b(39, 74, 351, 564, wood, 28, ink, 10) +
      b(73, 97, 279, 496, navy, 21, ink, 7) +
      dot(211, 248, 88, brass, ink, 7) +
      dot(211, 248, 73, grad('sky'), ink, 6) +
      star(211, 247, 2.1) +
      at(298, 436, G('knob', dot(0, 0, 17, brass) + l('M-48 0H0', gold, 12))) +
      G('warm', fade(0.42, b(0, 0, 1280, 720, '#ff984c'))) +
      light +
      at(149, 404, G('little', at(0, 0, kid, 0.78))) +
      p('M0 688H167L673 274V740H0Z', navy) +
      stairs +
      rep(6, (i) => at(122 + i * 96, 508 - i * 76, b(-9, 0, 18, 175, ink, 6))) +
      l('M85 515L655 65', ink, 37) +
      l('M85 507L655 57', '#ae7159', 8) +
      at(
        679,
        84,
        b(-35, 0, 67, 658, metal, 8, ink, 9) + dot(0, 0, 45, brass, ink, 6),
      ),
  )
}
