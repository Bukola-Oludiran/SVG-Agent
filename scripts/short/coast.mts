import {
  g,
  dot,
  rect,
  path,
  line,
  op,
  many,
  grad,
  cream,
  ink,
  ochre,
  sin,
  cos,
  ramp,
  type Timing,
} from './ink.mjs'
const palettes = [
  [
    '#193254',
    '#7c6687',
    '#ffae72',
    '#ffdc9a',
    '#85526a',
    '#533e64',
    '#34738c',
    '#193a5c',
  ],
  [
    '#15304c',
    '#286382',
    '#78b3b4',
    '#ffd197',
    '#426682',
    '#21425f',
    '#24788d',
    '#102f4e',
  ],
  [
    '#07142c',
    '#1d4059',
    '#5c8591',
    '#a2c1c3',
    '#37556c',
    '#1b354f',
    '#15506a',
    '#0a1b37',
  ],
  [
    '#13324e',
    '#596795',
    '#ee8890',
    '#ffd795',
    '#815479',
    '#423968',
    '#34829a',
    '#143858',
  ],
]
export function horizon(t: Timing) {
  const { i, start, n } = t
  const phase = i < 3 ? 0 : i < 10 ? 1 : i < 14 ? 2 : 3
  const [top, mid, sky, rim, mountain, hill, sea, deep] = palettes[phase] as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ]
  const moonX = phase === 0 ? 672 : phase === 3 ? 648 : 280
  const defs =
    grad('skies', [top, mid, sky, rim]) +
    grad('ocean', [sea, deep, '#091e3c']) +
    grad('ember', ['#fffbae', '#ffad35', '#fb5529']) +
    grad('glow', ['#ffec9c.94', '#ffae41.29', '#ff75380'], true) +
    grad('fog', ['#aad9ee0', '#c0deea.5', '#e0efed0'], true) +
    grad('edge', ['#0811310', '#09112d0', '#080c28.38'], true) +
    grad('rust', ['#ff9845', '#d84627', '#8e2d30']) +
    grad('wool', ['#796297', '#374477', '#182447']) +
    grad('ice', ['#ffffe9', '#a6dfed', '#4383bc'])
  t.xy('clouds', (f) => [
    -((start + f) % 10000) * 0.09,
    2 * sin((start + f) / 45),
  ])
  t.xy('highCoast', (f) => [(-14 * f) / n, 0])
  const clouds = many(20, (k) => {
    const x = ((k * 389) % 1800) - 200,
      y = 42 + ((k * 71) % 216)
    return g(
      '',
      path(
        'M-110 4 Q-76 1 -44 1 Q-21 -20 6 -8 Q32 -30 54 -4 L126 3 Q37 7 -110 4Z',
        cream,
      ) + line('M-66 9H56', cream, 1),
      x,
      y,
      0.55 + 0.27 * (k % 4),
      op(0.06 + 0.04 * (k % 4)),
    )
  })
  const stars = many(95, (k) => {
    const x = 13 + ((k * 337) % 945),
      y = 3 + (((k + 19) * 179) % 204)
    return k % 12
      ? dot(x, y, k % 4 === 0 ? 1.15 : 0.55, cream, op(0.32 + 0.19 * (k % 4)))
      : g('', path('M0 -5L1 0L5 1L1 2L0 6L-1 2L-5 1L-1 0Z', cream), x, y, 0.65)
  })
  const sun = g(
    '',
    dot(0, 0, 189, 'url(#glow)') +
      dot(0, 0, 92, rim, op(0.12)) +
      dot(
        0,
        0,
        72,
        cream,
        'stroke="' + cream + '" stroke-width=".6" fill-opacity="0"',
      ) +
      dot(0, 0, 61, cream) +
      many(16, (k) =>
        line(
          `M${-36 + k * 3} ${-34 + k * 5}h${12 + (k % 4) * 4}`,
          rim,
          0.75,
          op(0.42),
        ),
      ),
    moonX,
    i >= 14 ? 224 : 143,
    1,
    op(phase === 2 ? 0.09 : phase === 1 ? 0.52 : 1),
  )
  const land = many(3, (k) =>
    g(
      '',
      many(12, (j) => {
        const x = j * 109 - 74,
          y = 273 - ((j * 67 + k * 37) % 95) + k * 29
        return (
          path(
            `M${x - 108} 352L${x - 51} ${y + 39}l38 -20l13 -19l21 8l36 46L${x + 126} 352Z`,
            k === 2 ? hill : mountain,
          ) + path(`M${x} ${y}l21 8l36 46l-23 -8l-11 -18l3 12Z`, rim, op(0.14))
        )
      }),
      0,
      0,
      1,
      op(0.27 + k * 0.23),
    ),
  )
  let water =
    rect(-100, 320, 1160, 250, 'url(#ocean)') +
    rect(0, 320, 960, 1.5, rim, op(0.72))
  for (let k = 0; k < 5; k++) {
    const id = 'current' + k
    const drift = (f: number) => (start + f) / (10 - k * 1.6)
    t.xy(id, (f) => [18 * sin(drift(f) / 9 + k), 1.9 * sin(drift(f) / 4 + k)])
    t.opacity(id, (f) => 0.53 + 0.14 * cos(drift(f) / 2))
    water += g(
      id,
      many(23, (j) => {
        const x = ((j * 137 + k * 91) % 1080) - 54,
          y = 323 + k * 39 + ((j * 11) % 39)
        return g(
          '',
          path(
            'M0 1 Q19 -4 26 0 Q41 4 65 -1 Q43 8 24 3Z',
            j % 4 === 1 ? rim : '#8ddce1',
            op(0.24 + 0.13 * (j % 4)),
          ) + line('M19 6h14', cream, 0.95),
          x,
          y,
          0.35 + k * 0.26,
        )
      }) +
        many(7, (j) =>
          rect(
            moonX - 48 + ((j * 17 + k * 47) % 70),
            323 + k * 37 + j * 5,
            12 + (((k + j) * 13) % 66),
            1 + k * 0.42,
            rim,
            op(0.8),
          ),
        ),
    )
  }
  return (
    `<defs>${defs}</defs>` +
    rect(0, 0, 960, 331, 'url(#skies)') +
    stars +
    sun +
    g('clouds', clouds) +
    g('highCoast', land) +
    water
  )
}

function pine(x: number, y: number, s: number) {
  return g(
    '',
    path(
      'M-3 7L-2 -59L0 -84L2 -59L4 7Z M-18 -12L-9 -33L-15 -29L-5 -53L-10 -51L0 -85L13 -46L7 -48L18 -25L11 -28L22 -7L3 -15L-5 -13Z',
      ink,
    ) + path('M-10 -51L0 -85L-5 -54ZM-16 -28L-6 -52L-11 -30Z', '#537884'),
    x,
    y,
    s,
  )
}
export function tower(t: Timing) {
  const { i, n } = t
  const lit = (f: number) =>
    i === 0 || i >= 18
      ? 1
      : i === 1
        ? 1 -
          ramp(f, 39, 47) +
          ramp(f, 52, 56) -
          ramp(f, 61, 65) +
          ramp(f, 77, 80) -
          ramp(f, 83, 87)
        : i === 17
          ? ramp(f, 112, 129)
          : 0
  t.opacity('beacon', lit, 1)
  t.rot('rays', (f) => -10 + 13 * sin((f + t.start) / 38))
  t.opacity('rays', (f) => 0.33 * lit(f) * (0.62 + 0.38 * cos(f / 22)), 2)
  const sweep = g(
    'rays',
    path('M0 -5L-1280 -92V102L0 5L1300 102V-80Z', '#fff4aa') +
      line('M-1280 0H1280', '#fffadd', 3),
  )
  const architecture =
    path('M-41 0L-26 -149H26L43 0Z', '#ffd0a0') +
    path('M0 -148H26L43 0H4Z', '#ad4a4e') +
    path('M17 -148H26L43 0H28Z', '#712e44') +
    many(3, (k) =>
      path(
        `M${-29 - 4 * k} ${-129 + 43 * k}l${58 + 8 * k} 14l2 16l${-62 - 8 * k} -15Z`,
        '#d8543d',
      ),
    ) +
    many(4, (k) =>
      g(
        '',
        rect(-4, -8, 8, 15, ink, 'rx="4"') + rect(-2, -6, 2, 9, ochre),
        -10,
        -112 + 31 * k,
      ),
    ) +
    path('M-11 0V-16Q0 -32 11 -16V0Z', ink) +
    path('M-43 -154H43L27 -140H-27Z', ink) +
    rect(-26, -199, 52, 46, ink) +
    rect(-20, -191, 40, 34, '#3d5366') +
    many(3, (k) => line(`M${-19 + 19 * k} -195v40`, '#d7a572', 2)) +
    path(
      'M-45 -194Q-23 -195 -12 -211L0 -228L13 -211Q25 -194 45 -194L30 -189H-30Z',
      ink,
    ) +
    path('M-44 -194Q-14 -200 0 -227L-4 -204L16 -196Z', '#bc5552') +
    line('M0 -222v-24', ink, 2) +
    dot(0, -240, 4, ochre) +
    path('M2 -243Q21 -251 34 -237L18 -236L3 -232Z', '#ef6546') +
    line('M-41 -155v-12h82v12', ink, 2) +
    many(9, (k) => line(`M${-40 + k * 10} -166v12`, ink, 1.4)) +
    g(
      '',
      sweep +
        g(
          'beacon',
          dot(0, 0, 128, 'url(#glow)') +
            dot(0, 0, 17, '#ffcd4e') +
            dot(0, 0, 10, '#fffde6'),
        ),
      0,
      -175,
    )
  const x = i === 1 ? 481 : i === 15 ? 623 : 746,
    y = i === 1 ? 460 : 315,
    s = i === 1 ? 1.36 : i === 15 ? 1.06 : i === 18 ? 0.64 : 0.77
  const rock =
    path(
      'M-164 29L-108 8L-81 3L-61 -14L-24 -6L23 -17L66 -8L95 20L166 27Z',
      ink,
    ) +
    many(6, (k) =>
      pine(
        k < 3 ? -57 - k * 13 : 56 + (k - 3) * 10,
        -2 + k,
        0.23 + (k % 3) * 0.13,
      ),
    )
  t.opacity('village', (f) =>
    i === 1
      ? 0.87 - 0.77 * ramp(f, 89, 112)
      : i >= 18
        ? ramp(f, 6, n * 0.62)
        : i === 0
          ? 0.92
          : 0,
  )
  return g(
    '',
    rock +
      architecture +
      g(
        'village',
        many(10, (k) => rect(-71 + 15 * k, 1 + (k % 3) * 3, 5, 4, ochre)),
      ),
    x,
    y,
    s,
  )
}
export function shore(t: Timing) {
  const { i } = t
  if (i === 1 || i === 18) return ''
  if (i === 0 || i === 2 || i === 11 || i === 12 || i === 19)
    return (
      path(
        'M0 365L36 358L55 380L176 399L264 394L384 402L447 424L496 431L561 495L577 541H0Z',
        ink,
      ) +
      path('M0 367L176 399L287 395L422 410L465 426L248 418L0 429Z', '#416069') +
      many(8, (k) => pine(k * 16 - 20, 399, 1.95 - 0.17 * k)) +
      many(29, (k) =>
        g(
          '',
          path('M0 0l-8 -22l10 15l4 -17l1 19l14 -10l-13 21Z', '#264456'),
          (k * 71) % 448,
          440 + (k % 6) * 13,
          0.59 + (k % 3) * 0.28,
        ),
      )
    )
  if (i >= 16)
    return (
      rect(0, 411, 960, 150, ink) +
      rect(0, 411, 960, 10, '#cc8461') +
      many(16, (k) => rect(k * 63, 425, 61, 18, '#423448', 'rx="2"'))
    )
  const gap = i >= 5 && i <= 9
  const section = (x: number) =>
    g(
      '',
      path('M0 0H160V152H143V110C143 9 17 9 17 110V152H0Z', ink) +
        line('M13 140V108C13 7 147 7 147 108V140', '#416079', 6) +
        rect(0, 0, 160, 8, '#c88d66') +
        rect(0, 9, 160, 11, '#535875') +
        many(5, (k) => rect(k * 32, 10, 1.4, 9, ink)) +
        path('M69 27L91 27L86 47H74Z', '#a37569'),
      x,
      417,
    )
  return (
    many(6, (k) => (gap && k === 3 ? '' : section(k * 160))) +
    many(7, (k) =>
      g(
        '',
        rect(-5, -35, 10, 38, ink) +
          path('M-8 -33L0 -46L8 -33Z', '#9f5c53') +
          (k === 6 || (gap && k === 3)
            ? ''
            : line('M0 -29Q80 6 160 -29', ink, 2)),
        160 * k,
        417,
      ),
    )
  )
}
export function weather(t: Timing) {
  const { i, start, n } = t
  const storm = i >= 10 && i <= 13
  let air = ''
  for (let k = 0; k < 3; k++) {
    const id = 'wind' + k
    const speed = 1.9 + k * 1.25
    const x = (f: number) => -(((f + start) * speed) % 1100)
    // Repeating strips meet at the same global clock on both sides of a cut.
    const strip = many(storm ? 37 : 14, (j) => {
      const x = (j * 179 + k * 67) % 1100,
        y = ((j * 53 + 37 * k) % 572) - 16
      return storm
        ? line(
            `M${x} ${y}l-19 26`,
            '#d1ebf4',
            0.68 + k * 0.4,
            op(0.23 + k * 0.09),
          )
        : g(
            '',
            path('M0 0Q3 -3 10 -1Q4 3 0 0', k === 2 ? '#ffd27c' : '#fff1ca'),
            x,
            y,
            0.45 + k * 0.31,
          )
    })
    const base = x(0)
    t.xy(
      id,
      (f) => [
        base - f * speed,
        storm
          ? ((start * speed * 1.3) % 572) + f * speed * 1.3
          : 7 * sin((f + start) / 13 + k),
      ],
      3,
    )
    t.opacity(id, (f) =>
      storm
        ? 0.68 *
          (i === 13 ? 1 - ramp(f, n - 115, n) : i === 10 ? ramp(f, 0, 59) : 1)
        : 0.76,
    )
    air += g(
      id,
      many(4, (b) =>
        g(
          '',
          storm ? many(5, (j) => g('', strip, 0, -572 * j)) : strip,
          b * 1100,
        ),
      ),
    )
  }
  if (storm) {
    t.opacity('spray', (f) =>
      i === 10
        ? 0.82 * ramp(f, n - 104, n - 1)
        : i === 11
          ? 0.82 - 0.64 * ramp(f, 0, 64)
          : 0.28 * (i === 13 ? 1 - ramp(f, n - 80, n) : 1),
    )
    air += g('spray', rect(0, 0, 960, 540, '#96bbd0'))
  }
  return air + rect(0, 0, 960, 540, 'url(#edge)')
}
export function boats(t: Timing) {
  const { i } = t
  return many(3, (k) => {
    const id = 'skiff' + k
    t.xy(id, (f) => [
      (f + t.start - 3912) * 0.24,
      4 * sin((f + t.start) / 16 + k),
    ])
    t.rot(id, (f) => 4 * sin((f + t.start) / 26 + k))
    t.opacity(id + 'lamp', (f) =>
      i === 19 ? 1 : ramp(f, 37 + 39 * k, 47 + 39 * k),
    )
    return g(
      id,
      path('M-63 -18Q0 -5 57 -22L32 3H-34Z', ink) +
        line('M-51 -15Q0 -6 52 -19', '#ffae64', 3) +
        line('M0 -9V-91', ink, 3) +
        path('M-4 -87L-49 -27L-4 -19Z', '#ffdfa0') +
        path('M5 -76Q39 -61 42 -32L4 -28Z', '#de694e') +
        g(
          id + 'lamp',
          dot(0, -27, 49, 'url(#glow)') +
            dot(0, -27, 6, '#fff2a5') +
            many(5, (j) => rect(-16 + j * 3, 9 + 8 * j, 27 - 2 * j, 2, ochre)),
        ),
      [181, 394, 630][k]!,
      [407, 368, 432][k]!,
      [0.87, 0.66, 1.13][k]!,
    )
  })
}
