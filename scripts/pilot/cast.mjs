import {
  ink,
  paper,
  gold,
  aqua,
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
} from './ink.mjs'
const brass = grad('brass'),
  shell = grad('orb'),
  dark = '#100f25'
const sides = (fn) => fn(-1) + fn(1)
const flip = (i, s) => g('scale(' + i + ' 1)', s)
export function pin(x, y, r = 8) {
  return (
    dot(x, y, r, '#ba7050', ink, 2) +
    l(`M${x - r * 0.4} ${y + r * 0.5}l${r * 0.8} -${r}`, '#582c3a', 2)
  )
}
function talk(id, bot = false) {
  const color = bot ? aqua : dark
  const banks = [
    l('M-14 0Q0 4 14 0', color, 5),
    l('M-14 6Q0-5 14 6', color, 5),
    l('M-18 -4Q0 14 18 -4', color, 5),
    b(-15, -5, 30, 11, bot ? aqua : paper, 5, color, bot ? 0 : 4),
    e(0, 3, 10, 12, color),
    p('M-19 -5 Q0 -10 19 -5 C17 23 -16 23 -19 -5Z', color) +
      (!bot ? p('M-12 9Q0 3 12 9Q1 21-12 9', '#ef726e') : ''),
  ]
  return banks.map((x, i) => G(id + 'lip' + i, x)).join('')
}
function eyes(i) {
  const name = 'eye' + (i + 1),
    cx = i === 1 ? 75 : -41
  const socket =
    e(0, 0, 40, 49, '#fff2d2', dark, 6) +
    G(
      name + 'iris',
      e(6, 1, 28, 40, '#e5903d', dark, 3) +
        e(8, -2, 21, 34, dark) +
        dot(16, -19, 9, 'white') +
        dot(0, -6, 4, paper) +
        l('M-10 26Q3 40 19 28', gold, 4),
    )
  return at(
    cx,
    0,
    G(name + 'open', socket) +
      G(
        name + 'half',
        p('M-39 2Q-41-47-2-49Q36-48 40 2Q0-8-39 2', '#484265', dark, 5),
      ) +
      G(
        name + 'shut',
        l('M-34 1Q-4 24 34 1', dark, 10) + l('M-34 0Q-5 19 34 0', gold, 4),
      ) +
      at(
        0,
        -60,
        G(
          name + 'brow',
          p('M-31 4Q-10-12 26 0Q28 7 22 8Q0 2-26 11Z', '#ffcc87', dark, 3),
        ),
      ),
  )
}
export function cat() {
  const ears = sides((i) =>
    flip(
      i,
      at(
        108,
        -74,
        G(
          'ear' + (i + 1),
          p('M-66-17Q-3-107 38-106Q59-98 33 47L-36 12Z', grad('fur'), ink, 8) +
            p('M-21-29Q1-71 27-78L21-2Z', '#e97269') +
            l('M-16-54Q12-93 35-98', '#ffbd71', 5),
        ),
      ),
    ),
  )
  const face = G(
    'face',
    p(
      'M-117 34 Q-93 3-48 29 Q14 51 64 27Q108 7 131 45 Q119 124 4 120Q-100 114-117 34',
      '#f6b986',
    ) +
      sides(eyes) +
      sides((i) =>
        flip(
          i,
          e(107, 54, 20, 9, '#e77d6a') +
            l('M115 44L173 33M117 55L163 65', '#ffd9a5', 3),
        ),
      ) +
      at(
        21,
        0,
        e(0, 67, 64, 39, '#ffe3b6') +
          p('M-15 38Q0 31 16 38Q19 47 1 54Q-16 49-15 38', dark) +
          l('M-7 39L2 39', '#e68b7b', 3) +
          at(3, 73, talk('n')) +
          sides((i) =>
            flip(
              i,
              dot(38, 59, 2.3, '#a26657') +
                dot(46, 67, 2, '#a26657') +
                dot(33, 72, 2, '#a26657'),
            ),
          ),
      ),
  )
  const hat =
    p(
      'M-129-74 C-156-162 -53-211 14-195 Q105-186 119-103L119-82Z',
      '#147985',
      ink,
      7,
    ) +
    l('M-108-120Q-64-196 30-185', '#49c8ac', 9) +
    rep(7, (i) =>
      l(
        `M${-103 + i * 31} -94q-2 -48 ${48 - i * 13} ${-54 - Math.sin(i * 0.48) * 28}`,
        '#195868',
        5,
      ),
    ) +
    p(
      'M-145-95 Q-30-155 115-100 Q140-95 135-65Q134-57 117-58Q-2-94-138-51Q-164-56-145-95',
      '#24a397',
      ink,
      7,
    ) +
    l('M-141-89Q-20-143 118-94', '#7de7bd', 5) +
    at(
      11,
      -101,
      dot(0, 0, 29, brass, ink, 5) +
        dot(0, 0, 21, ink) +
        star(0, 0, 1, gold) +
        dot(0, 0, 4, paper),
    )
  const head =
    ears +
    p(
      'M-146-32Q-134-121 0-117Q128-126 144-38L151 10L161 19L145 32L156 48L138 53Q120 125 5 129Q-100 129-141 57L-161 49L-149 33L-163 20L-147 7Z',
      grad('fur'),
      dark,
      8,
    ) +
    face +
    hat +
    at(
      -139,
      -10,
      b(-28, -46, 52, 95, ink, 20) +
        e(-2, 0, 25, 39, brass, ink, 5) +
        e(-5, 0, 14, 25, ink) +
        l('M-7-12V10', aqua, 6),
    )
  const body =
    p('M-132 278Q-150 119-67 92L63 86Q152 107 154 287Z', grad('coat'), ink, 9) +
    l('M31 123L41 280', ink, 9) +
    rep(2, (i) => dot(12, 204 + i * 35, 9, gold, ink, 4)) +
    p(
      'M-99 92Q-154 151-77 171Q45 206 111 138Q127 122 92 94Z',
      '#e99425',
      ink,
      7,
    ) +
    l('M-94 124Q-27 172 89 122', '#ffda6a', 21) +
    l('M-89 142Q-23 176 46 150', '#ffe89c', 4)
  const scarf = at(
    -77,
    132,
    G(
      'scarf',
      p('M0-10Q-69 36-134-2L-121 34L-142 48Q-71 69 10 13Z', gold, ink, 7) +
        l('M-106 15L-112 47M-94 19L-99 49', rose, 7),
    ),
  )
  return at(416, 307, scarf + body + at(0, 104, G('head', at(0, -104, head))))
}
export function arm(i) {
  return at(
    416 + 116 * i,
    480,
    G(
      'arm' + (i + 1),
      flip(
        i,
        p('M-52 85Q-60 3-18-31Q24-52 46-7Q73 44 60 95Z', grad('coat'), ink, 7) +
          b(-46, 38, 110, 39, '#23928f', 13, ink, 6) +
          b(-48, 67, 116, 52, grad('fur'), 24, ink, 7) +
          l('M-13 116Q-15 102-10 98M13 116Q9 100 16 98', '#876579', 4),
      ),
    ),
  )
}
export function robot() {
  const wings = sides((i) =>
    flip(
      i,
      at(
        97,
        2,
        G(
          'wing' + (i + 1),
          p('M-5 0C45-77 120-80 101-37 Q90-7 6 16Z', '#7ae0dc', ink, 6) +
            p('M5 12Q119-25 81 11Q65 34 5 27Z', '#3898ab', ink, 5) +
            l('M15-6L83-46', '#d0fff1', 6),
        ),
      ),
    ),
  )
  const aerial = at(
    0,
    -94,
    G(
      'stem',
      l('M0 0Q-9-44 14-61', ink, 10) +
        l('M0 0Q-9-44 14-61', gold, 4) +
        dot(14, -61, 15, rose, ink, 5) +
        dot(9, -66, 5, paper) +
        G('tip', glow(14, -61, 58)),
    ),
  )
  const eyes = sides((i) =>
    at(
      i * 40,
      -12,
      G(
        'lamp' + (i + 1),
        G(
          'lite' + (i + 1),
          b(-12, -20, 24, 42, aqua, 12) + dot(-4, -10, 4, paper),
        ) +
          G('slit' + (i + 1), l('M-12 1Q0 6 12 1', aqua, 6)) +
          at(0, -31, G('visor' + (i + 1), l('M-16 0L14 0', '#58ccc6', 5))),
      ),
    ),
  )
  const wax = at(
    0,
    101,
    G(
      'drum',
      b(-84, -33, 168, 65, grad('metal'), 18, ink, 6) +
        b(-66, -25, 132, 50, ink, 10) +
        G(
          'wax',
          b(-56, -21, 112, 42, brass, 5) +
            rep(19, (i) => l(`M${-51 + i * 5.7}-20v40`, '#a75533', 2)) +
            G('shine', b(-55, -14, 110, 5, '#fff4af', 3)),
        ) +
        sides((i) => b(66 * i - 7, -22, 14, 44, gold, 5, ink, 3)) +
        G('needle', p('M-8-34H8L0-4Z', paper, ink, 3)) +
        G('record', glow(0, 0, 86)),
    ),
  )
  return (
    wings +
    aerial +
    b(-66, 32, 132, 95, grad('metal'), 18, ink, 7) +
    b(-76, 36, 152, 44, brass, 12, ink, 6) +
    wax +
    p(
      'M-115 37Q-121-116-3-115Q113-119 115 37L122 51Q110 72 0 72Q-108 71-122 51Z',
      shell,
      ink,
      8,
    ) +
    l('M-88-54Q-64-103 0-104', paper, 6) +
    sides((i) =>
      at(i * 108, -5, b(-13, -25, 26, 57, brass, 10, ink, 5) + pin(0, 0, 6)),
    ) +
    G(
      'screen',
      b(-97, -61, 194, 116, ink, 49, ink, 5) +
        b(-90, -54, 180, 100, grad('glass'), 43, '#823e31', 3) +
        eyes +
        at(0, 19, talk('b', true), 0.8) +
        sides((i) => flip(i, l('M60 10l3 6M69 8l3 6', '#ef9a59', 4))),
    ) +
    star(3, -86, 0.6, paper)
  )
}
export function act(a, rows, voices, { nell = true } = {}) {
  const { tr, loop, toggle } = a
  const cues = rows.filter(
    (r) => r.set === 'room' || r.set === 'rise' || r.set === 'deck',
  )
  const mood = (fn) => [
    [0, fn('soft')],
    ...cues.flatMap((r) => [
      [r.at, fn(r.mood, r)],
      [r.end - 0.45, fn(r.mood, r)],
    ]),
  ]
  const angles = {
    dry: 7,
    up: -7,
    sad: 8,
    soft: 3,
    worry: -4,
    smile: -5,
    firm: 1,
    shock: -9,
    sly: 6,
  }
  const feeling = (m) =>
    ({ sad: 23, worry: 19, firm: -23, dry: -9, shock: 14, sly: -14 })[m] ?? 1
  for (const id of nell ? ['n', 'b'] : ['b']) {
    const n = id === 'n'
    const lips = Array.from({ length: 6 }, () => [])
    const speech = []
    for (const r of cues) {
      const speak = r.who === id.toUpperCase() && r.at !== 255
      const base = ['smile', 'sly'].includes(r.mood)
        ? 2
        : ['sad', 'worry', 'shock'].includes(r.mood)
          ? 1
          : 0
      speech.push([r.at, base])
      if (speak) {
        const v = voices[r.at]
        for (const [t, shape] of v.mouth)
          speech.push([r.at + v.delay + t / 24, shape])
        speech.push([r.at + v.delay + v.duration, base])
      }
    }
    for (const [t, k] of speech)
      for (let i = 0; i < 6; i++) lips[i].push([t, +(i === k)])
    lips.forEach((keys, i) => tr(id + 'lip' + i, 'visible', keys, 'hold'))
  }
  for (const i of [-1, 1]) {
    const j = i + 1
    const blinks = [
      9, 16.4, 25.2, 35.8, 42, 44.2, 50, 66, 74.1, 83.7, 90.5, 95, 103, 115,
      126, 133, 146.3, 151.2, 162, 168.2, 177.5, 187, 194, 200, 213, 219, 223.1,
      242, 272, 280, 285, 290, 294,
    ]
    const closed = blinks.map((t) => [t + 0.85, t + 1.01])
    toggle('slit' + j, closed)
    tr(
      'lite' + j,
      'visible',
      [
        [0, 1],
        ...closed.flatMap(([t, u]) => [
          [t, 0],
          [u, 1],
        ]),
      ],
      'hold',
    )
    tr(
      'visor' + j,
      'rotation',
      mood((m) => feeling(m) * i),
    )
    tr(
      'lamp' + j,
      'y',
      mood((m) => (m === 'shock' ? 5 : m === 'sad' ? -7 : 0)),
    )
    loop('wing' + j, 'rotation', 0.24, [12, -23, 12])
    if (!nell) continue
    tr('wing' + j, 'scaleX', [
      [0, 1],
      [206, 1],
      [209, 0.33],
      [224, 0.33],
      [226, 1],
    ])
    const name = 'eye' + j
    const lids = blinks.map((t) => [
      t,
      t + ([42, 177.5, 194, 223.1].includes(t) ? 0.64 : 0.125),
    ])
    toggle(name + 'shut', lids)
    tr(
      name + 'open',
      'visible',
      [
        [0, 1],
        ...lids.flatMap(([t, u]) => [
          [t, 0],
          [u, 1],
        ]),
      ],
      'hold',
    )
    toggle(
      name + 'half',
      lids.flatMap(([t, u]) => [
        [t - 0.06, t],
        [u, u + 0.06],
      ]),
    )
    tr(
      name + 'brow',
      'rotation',
      mood((m) => feeling(m) * i + (m === 'dry' ? 9 : 0)),
    )
    tr(
      name + 'brow',
      'y',
      mood((m) =>
        m === 'shock' ? 14 : m === 'firm' ? -10 : m === 'sly' ? i * 7 : 0,
      ),
    )
    tr(
      'ear' + j,
      'rotation',
      mood((m) => i * (m === 'sad' ? 16 : m === 'shock' ? -15 : 0)),
    )
    tr(
      name + 'iris',
      'x',
      mood((m, r) =>
        r?.who === 'J' ? -15 : ['sad', 'worry'].includes(m) ? -4 : 4,
      ),
    )
    tr(
      name + 'iris',
      'y',
      mood((m) => (m === 'sad' ? -6 : m === 'shock' ? 6 : 0)),
    )
  }
  loop('stem', 'rotation', 1.41, [-9, 6, -9])
  loop('tip', 'opacity', 1, [0.2, 1, 0.2])
  loop('shine', 'y', 0.47, [0, -24, 0])
  tr('record', 'opacity', [
    [0, 0],
    [38, 0],
    [39, 1],
    [42, 1],
    [43, 0],
    [218, 0],
    [219, 1],
    [224, 1],
    [225, 0],
    [254, 0],
    [255, 1],
    [269, 1],
    [270, 0],
  ])
  tr('needle', 'x', [
    [0, -42],
    [38, -42],
    [42, 45],
    [218, 45],
    [224, -45],
    [255, -45],
    [267, 45],
  ])
  tr(
    'screen',
    'x',
    mood((m, r) => (r?.set === 'rise' ? 5 : m === 'sad' ? -6 : -4)),
  )
  if (!nell) return
  const nods = []
  for (const r of cues) {
    const v = angles[r.mood] ?? 0
    nods.push(
      [r.at, v],
      [r.at + 0.29, v + (r.who === 'N' ? 4 : -3)],
      [r.at + 0.7, v - 1],
      [r.end - 0.45, v],
    )
  }
  tr('head', 'rotation', nods)
  tr(
    'face',
    'x',
    mood((m, r) => (r?.who === 'J' ? -25 : m === 'sad' ? -8 : 5)),
  )
  loop('head', 'y', 3.7, [0, -5, 0])
  loop('scarf', 'rotation', 2.2, [-5, 3, -5])
  tr('arm0', 'rotation', [
    [0, 1],
    [64, 1],
    [65, 29],
    [74, 29],
    [76, 1],
    [93, 1],
    [94, 25],
    [95, 21],
    [96, 31],
    [98, 0],
    [153, 0],
    [154, 27],
    [159, 27],
    [161, 0],
    [270, 0],
    [271, 27],
    [279, 27],
    [282, 0],
  ])
  tr('arm2', 'rotation', [
    [0, 0],
    [10, 1],
    [11, -24],
    [13, 0],
    [31, 0],
    [35, -25],
    [39, -29],
    [43, -24],
    [48, 0],
    [81, 0],
    [82, -34],
    [85, 0],
    [118, 0],
    [123, -42],
    [129, -22],
    [134, 0],
    [191, 0],
    [193, -54],
    [198, -49],
    [202, 0],
    [206, 0],
    [209, -90],
    [224, -90],
    [226, 0],
    [241, 0],
    [242, -54],
    [244, 0],
    [282, 0],
    [283, -18],
    [290, 0],
  ])
}
