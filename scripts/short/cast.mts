import {
  g,
  dot,
  rect,
  path,
  line,
  oval,
  op,
  many,
  ink,
  cream,
  ochre,
  plum,
  coral,
  turq,
  tau,
  sin,
  cos,
  ramp,
  type Timing,
  type Point,
} from './ink.mjs'
export function action(t: Timing) {
  const { i, n, start } = t
  const walks: Record<number, [number, number, number]> = {
    3: [188, 15, 16],
    4: [175, 12, 14],
    5: [257, 3, 20],
    10: [151, 10, 21],
    13: [164, 10, 19],
    14: [90, 20, 15],
    15: [180, 15, 18],
    16: [219, 5, 26],
  }
  const [origin, steps, period] = walks[i] ?? [
    i === 0 || i === 19 ? 263 : i === 11 || i === 12 ? 290 : 362,
    0,
    16,
  ]
  const phase = (f: number) => Math.min(f / period, steps)
  const x = (f: number) => origin + phase(f) * 34
  const bob = (f: number) =>
    steps && f < steps * period
      ? 3.2 * cos(tau * phase(f))
      : 1.6 * sin((start + f) / 17)
  const ground =
    i === 0 || i === 2 || i === 19 || i === 11 || i === 12 ? 412 : 417
  const hand = (f: number): Point => {
    const raise =
      i === 2
        ? ramp(f, 96, 145)
        : i === 7
          ? ramp(f, 30, 104)
          : i === 8
            ? 1
            : i === 9
              ? 0
              : 0
    const release = i === 8 ? ramp(f, 112 + (t.revised ? 6 : 0), 163) : 0
    if (i >= 9)
      return [
        x(f) + 15 + 18 * sin((f / period) * Math.PI),
        ground - 70 + bob(f),
      ]
    return [
      x(f) + 67 + 14 * raise - 42 * release,
      ground -
        95 -
        45 * raise +
        63 * release +
        (i === 7 || i === 8 ? 0 : bob(f)),
    ]
  }
  const transfer = 96 + (t.revised ? 6 : 0)
  const ring = (f: number): Point => {
    if (i < 8) return hand(f)
    if (i === 8) {
      const a = ramp(f, transfer + 16, n - 1)
      return [443 + 57 * a, 277 - 54 * a]
    }
    if (i === 9)
      return [
        500 + 228 * ramp(f, 0, n),
        223 - 37 * ramp(f, 1, 150) + 4 * sin(f / 16),
      ]
    if (i === 10) return [624 + (110 * f) / n, 185 + 33 * sin(f / 44)]
    if (i === 12)
      return [
        795 - 290 * ramp(f, 3, n),
        122 + 121 * ramp(f, 13, n) + 9 * cos(f / 25),
      ]
    if (i === 13 || i === 14 || i === 15)
      return [
        x(f) + 159 + 15 * sin((start + f) / 28),
        239 + 18 * sin((start + f) / 32),
      ]
    if (i === 16)
      return [
        596 - 36 * ramp(f, 0, n),
        214 + 18 * ramp(f, 0, n) + 4 * sin(f / 15),
      ]
    if (i === 17) return [560, 232 + 53 * ramp(f, 4, 80)]
    return [550, 243]
  }
  const claw = (f: number): Point => {
    if (i === 6)
      return [
        786 - 246 * ramp(f, 4, n),
        -65 + 270 * ramp(f, 0, 112) + 10 * sin(f / 18),
      ]
    if (i === 7)
      return [
        540 - 52 * ramp(f, 0, n),
        205 + 22 * ramp(f, 0, n) + 5 * sin(f / 15),
      ]
    if (i === 8) {
      const reach = 1 - ramp(f, 4, transfer - 14),
        [a, b] = ring(f)
      return [a + 45 * reach, b - 50 * reach]
    }
    if (i === 17) {
      const away = ramp(f, 89, 157)
      return [560 + 157 * away, ring(f)[1] - 104 * away]
    }
    if (i === 19) return [463 + 8 * sin(f / 39), 283 + 13 * sin(f / 25)]
    return ring(f)
  }
  return { x, bob, phase, steps, period, ground, hand, claw, ring, transfer }
}
type Rig = ReturnType<typeof action>
type Position = (f: number) => Point
function limb(
  t: Timing,
  id: string,
  a: Position,
  b: Position,
  len: number,
  color: string,
  width: number,
  bend: number,
  stride = 2,
) {
  const elbow = (f: number): Point => {
    const [x, y] = a(f),
      [u, v] = b(f),
      dx = u - x,
      dy = v - y,
      d = Math.hypot(dx, dy)
    const h =
      (bend * Math.sqrt(Math.max(0, len * len - (d * d) / 4))) /
      Math.max(d, 0.001)
    return [(x + u) / 2 - dy * h, (y + v) / 2 + dx * h]
  }
  function segment(key: string, from: Position, to: Position) {
    const angle = (f: number) => {
      const [x, y] = from(f),
        [u, v] = to(f)
      return (Math.atan2(v - y, u - x) * 360) / tau
    }
    t.xy(key, from, stride)
    let last = angle(0)
    t.rot(
      key,
      (f) => {
        let v = angle(f)
        while (v - last > 180) v -= 360
        while (v - last < -180) v += 360
        return (last = v)
      },
      stride,
    )
    return g(
      key,
      line('M0 0H' + len, ink, width + 4) +
        line('M0 0H' + len, color, width) +
        line('M2 -' + width * 0.24 + 'h' + (len - 4), '#cbd5ed', 1.8, op(0.22)),
    )
  }
  return segment(id + 'Upper', a, elbow) + segment(id + 'Lower', elbow, b)
}
function eye(t: Timing) {
  const { i, n } = t
  const when =
    i === 2
      ? 58
      : i === 11
        ? 67
        : i === 19
          ? 86
          : Math.min(n - 15, 54 + ((i * 47) % 115))
  const blink = (f: number) =>
    ramp(f, when - 3, when) * (1 - ramp(f, when + 2, when + 6))
  t.xy('lid', (f) => [0, 31 * blink(f)], 1)
  t.opacity('closed', blink, 1)
  t.opacity('open', (f) => 1 - ramp(blink(f), 0.88, 1), 1)
  t.xy('iris', (f) => [
    3 +
      (i === 19
        ? 4 * ramp(f, 50, 79)
        : i === 5
          ? 4 * ramp(f, 100, 139)
          : 2 * sin((f + t.start) / 43)),
    i === 2
      ? -6 + 14 * ramp(f, 43, 76) - 11 * ramp(f, 119, 151)
      : i === 11
        ? 5 - 10 * ramp(f, 104, 131)
        : i === 19
          ? -6 * ramp(f, 34, 75)
          : -2.8,
  ])
  return (
    `<defs><clipPath id="aperture"><ellipse rx="16" ry="18"/></clipPath></defs>` +
    g(
      'open',
      oval(0, 0, 17, 19, ink) +
        g(
          '',
          oval(0, 0, 16, 18, '#fff8d7') +
            g(
              'iris',
              oval(0, 0, 12, 16, '#327170') +
                oval(2, -1, 9, 14, ink) +
                dot(6, -8, 4.7, '#ffffff') +
                dot(-2, 6, 1.8, cream),
            ) +
            g(
              'lid',
              rect(-20, -50, 40, 36, '#df5629') +
                line('M-18 -14Q0 -8 18 -14', ink, 3),
            ),
          0,
          0,
          1,
          'clip-path="url(#aperture)"',
        ),
    ) +
    g('closed', line('M-16 0Q0 11 16 0', ink, 4))
  )
}
export function courier(t: Timing, r: Rig) {
  const { i, start } = t
  if (i === 1 || i === 18) return ''
  const lean = (f: number) =>
    i === 11
      ? 13 - 16 * ramp(f, 96, 142)
      : i === 2
        ? 11 * ramp(f, 43, 91) - 16 * ramp(f, 124, 153)
        : i === 19
          ? -8 * ramp(f, 28, 62)
          : i === 5
            ? 9 - 19 * ramp(f, 90, 138)
            : i === 7 || i === 8
              ? -10
              : 4 * sin((start + f) / 26)
  const legs = many(2, (k) => {
    const leg = 'leg' + k
    const foot = (f: number): Point => {
      const u = r.phase(f),
        step = Math.floor((u + k) / 2),
        p = (u + k) % 2
      const swing = Math.max(0, p - 1)
      const dx = r.steps
        ? 34 * (step * 2 - k + 0.5 + 2 * ramp(swing, 0, 1) - u)
        : 0
      return [
        r.x(f) + dx + (k ? 6 : -6),
        r.ground - 8 - 14 * sin(swing * Math.PI),
      ]
    }
    const hip = (f: number): Point => [
      r.x(f) + (k ? 9 : -9),
      r.ground - 66 + r.bob(f),
    ]
    t.xy(leg + 'Boot', foot, 1)
    return (
      limb(
        t,
        leg,
        hip,
        foot,
        35,
        k ? '#635478' : '#343558',
        18,
        -1,
        r.steps ? 1 : 2,
      ) +
      g(
        leg + 'Boot',
        path('M-13 -10H9Q9 -4 20 -3Q29 0 22 8H-13Z', ink) +
          path('M-10 -9H7Q8 -3 19 -2L21 2L-10 3Z', '#863e38') +
          line('M-13 6H22', '#100e23', 4) +
          line('M-8 -7L5 -5', ochre, 2),
      )
    )
  })
  t.xy('body', (f) => [r.x(f), r.ground - 122 + r.bob(f)], 1)
  t.rot('tail', (f) => -8 + 9 * sin((start + f) / 24) + 3 * sin(f / 7))
  t.rot('head', lean, 2)
  t.rot(
    'ear',
    (f) =>
      -6 +
      12 * sin((start + f) / 32) -
      19 * ramp(f, 43, 56) * (1 - ramp(f, 61, 84)),
  )
  const tail = g(
    'tail',
    path(
      'M2 -17C-49 -16 -66 30 -131 -27C-137 29 -81 72 -29 35L12 13Z',
      'url(#rust)',
      'stroke="#391e38" stroke-width="3"',
    ) +
      path(
        'M-131 -27Q-106 -2 -82 -1L-101 8L-85 13L-102 17L-94 29Q-133 14 -131 -27',
        cream,
      ) +
      line('M-69 8Q-52 7 -38 -3', '#ffaf45', 4),
    -22,
    47,
  )
  const coat =
    path(
      'M-23 -23Q-50 -1 -53 35L-71 70Q-30 88 39 68L29 15L19 -22Z',
      'url(#wool)',
      'stroke="#172039" stroke-width="4"',
    ) +
    line('M-64 64Q-25 76 36 61', '#808ecd', 3) +
    path('M-42 -6L28 53L32 42L-33 -13Z', '#d98c53') +
    rect(
      -57,
      22,
      42,
      34,
      '#703b39',
      'rx="8" stroke="#291c35" stroke-width="3"',
    ) +
    path('M-57 22H-15L-20 39L-38 43L-56 38Z', '#c86743') +
    dot(-37, 40, 4, ochre) +
    many(3, (k) => dot(17, 4 + k * 16, 3, ochre))
  const ear =
    path('M-58 -26Q-78 -111 -62 -108Q-27 -93 -13 -47Z', '#291e37') +
    path('M-54 -38Q-65 -80 -61 -90Q-40 -73 -23 -50Z', '#f48544') +
    path('M-52 -45L-56 -78L-36 -55Z', '#773443')
  const face = g(
    'head',
    g('', ear, 50, -3, 0.85) +
      path(
        'M-58 -46C-21 -94 39 -65 49 -29L54 -13L89 -4C68 36 20 41 -11 39L-50 30L-41 24L-76 11L-62 3L-78 -12L-59 -14Z',
        'url(#rust)',
        'stroke="#3c2438" stroke-width="3"',
      ) +
      g('ear', ear, -2, -3) +
      path(
        'M-72 3L-40 6L-48 -6Q-10 -1 10 18Q33 -4 58 -10L86 -3Q57 47 -12 35L-49 28L-37 24Z',
        cream,
      ) +
      path('M70 -10Q93 -16 89 -4L80 6L72 3Z', ink) +
      line(
        i === 19 || i === 0 ? 'M73 10Q59 20 48 12' : 'M73 10Q59 13 48 15',
        plum,
        2.2,
      ) +
      g('', eye(t), 22, -19) +
      line('M4 -42Q18 -52 33 -46', plum, 5) +
      many(3, (k) => line(`M${-26 + k * 7} 1l4 -5`, '#ffa850', 2.5)) +
      dot(-48, -26, 5, ochre),
    1,
    -62,
  )
  const gust = (f: number) =>
    sin((start + f) * 0.119) + 0.48 * sin((start + f) * 0.247)
  const cloth = (k: number): string => {
    const id = 'scarf' + k
    t.rot(id, (f) => (k ? 2 : 4) + (k === 0 ? 6 : 10) * gust(f - k * 5), 2)
    return g(
      id,
      path(
        'M4 -10Q-21 -14 -47 -8L-48 10Q-19 7 6 12Z',
        k % 2 ? '#ffae23' : '#ffbe38',
      ) +
        line('M0 5L-45 4', '#d25b1f', 2) +
        (k < 2
          ? cloth(k + 1)
          : path('M-40 -8L-81 -4L-62 3L-78 14L-40 10Z', ochre) +
            line('M-53 -4V9', cream, 4)),
      k ? -41 : -26,
      k ? 0 : -28,
    )
  }
  const body = g(
    'body',
    tail +
      coat +
      cloth(0) +
      face +
      path('M-44 -42Q-11 -21 32 -36L32 -14Q-14 4 -50 -23Z', '#ffb626') +
      line('M-41 -28Q-12 -13 27 -24', '#ffde72', 4) +
      dot(-37, -20, 8, coral),
  )
  const shoulder = (f: number): Point => [r.x(f) - 4, r.ground - 118 + r.bob(f)]
  const arm = limb(t, 'reach', shoulder, r.hand, 46, '#464b82', 25, 1, 1)
  t.xy('paw', r.hand, 1)
  t.rot('paw', (f) =>
    i === 8 ? 37 * ramp(f, r.transfer + 4, r.transfer + 24) : -13,
  )
  const paw = g(
    'paw',
    path('M-19 -10L-2 -16Q13 -16 14 -4Q20 6 10 11L-14 15Z', ink) +
      line('M-15 -10L-15 12', '#f7a137', 5) +
      line('M3 -8L10 -5', '#84434a', 4),
  )
  t.xy('shadow', (f) => [r.x(f), r.ground])
  return g('shadow', oval(0, 0, 66, 6, ink, op(0.51))) + legs + body + arm + paw
}
export function owl(t: Timing, r: Rig) {
  const { i, start } = t
  if (i < 6 || i === 11 || i === 18) return ''
  t.xy('vesper', r.claw, 1)
  const wing = (side: number) => {
    const id = side < 0 ? 'port' : 'starboard'
    t.rot(
      id,
      (f) =>
        side * (-10 + 35 * sin((start + f) / 8) + 8 * sin((start + f) / 4)),
      2,
    )
    t.rot(id + 'Tip', (f) => side * (14 * sin((start + f - 4) / 8)), 2)
    return g(
      id,
      g(
        '',
        path(
          'M-4 -14Q40 -53 89 -35L81 17Q52 35 0 17Z',
          '#d6eced',
          'stroke="#344462" stroke-width="2"',
        ) +
          g(
            id + 'Tip',
            many(6, (j) =>
              path(
                `M-11 ${-33 + j * 8}Q47 ${-25 + j * 12} ${91 - j * 10} ${-67 + j * 21}Q57 ${j * 12} -10 ${-11 + j * 8}Z`,
                j % 2 ? '#d9e9ed' : '#8db5ca',
                'stroke="#334162" stroke-width="1.3"',
              ),
            ),
            74,
            0,
          ) +
          many(4, (k) =>
            path(`M${4 + k * 15} -8q12 32 23 2q-5 46 -23 -2Z`, '#759db6'),
          ),
        0,
        0,
        1,
        side < 0 ? '' : '',
      ),
      side * 22,
      -65,
    )
  }
  const left = wing(-1).replace(
    'translate(0 0) scale(1)',
    'translate(0 0) scale(-1 1)',
  )
  t.rot('owlHead', (f) => -7 + 9 * sin((start + f) / 29))
  const head = g(
    'owlHead',
    path(
      'M-47 -35L-20 -23Q0 -30 20 -23L47 -35L42 -8Q52 36 0 39Q-52 36 -42 -8Z',
      '#e4f4f0',
      'stroke="#2b4055" stroke-width="3"',
    ) +
      many(2, (k) =>
        g(
          '',
          dot(0, 0, 22, ink) +
            dot(0, 0, 18, '#ffae34') +
            dot(i === 19 ? -5 : 0, 2, 12, ink) +
            dot(5, -4, 4, cream) +
            line('M-14 -16Q0 -28 15 -16', cream, 5),
          k ? 20 : -20,
          5,
        ),
      ) +
      path('M-8 11L0 27L8 11L0 7Z', '#ff7138'),
    0,
    -95,
  )
  return g(
    'vesper',
    g(
      '',
      left +
        wing(1) +
        oval(0, -51, 37, 42, '#bad6da') +
        many(3, (j) =>
          line(`M-21 ${-61 + j * 12}l9 7l12 -8l12 8l9 -7`, '#6b93a3', 4),
        ) +
        path('M-40 -76Q0 -55 39 -74L35 -56Q0 -43 -40 -60Z', turq) +
        dot(0, -58, 8, ochre) +
        head,
      45,
      0,
    ) +
      path('M55 -49L28 -47L14 -8L34 -12Z', '#9dbdc7') +
      line('M32 -23L24 -14L0 0L-10 -3', ink, 11) +
      line('M32 -23L24 -14L0 0L-10 -3', ochre, 6) +
      line('M1 -8L9 -2L6 6', ochre, 5),
  )
}
export function lamp(t: Timing, r: Rig) {
  const { i, start } = t
  if (i === 1 || i === 11 || i >= 18) return ''
  const newGlass = t.revised && i >= 14 && i <= 15,
    shape = t.revised
  const body = shape
    ? path('M-22 28Q-34 53 0 74Q34 53 22 28Z', ink)
    : rect(-23, 25, 46, 49, ink, 'rx="7"')
  const color = newGlass ? '#70fff2' : '#ffc542'
  t.xy('lantern', r.ring, 1)
  t.rot('lantern', (f) =>
    i === 8
      ? 4 * sin(f / 13)
      : i === 17
        ? 7 * sin(f / 15) * (1 - ramp(f, 32, 78))
        : 10 * sin((start + f) / 11),
  )
  t.opacity('halo', (f) => 0.84 + 0.12 * sin((start + f) / 3), 2)
  t.track('fire', 'scaleY', (f) => 0.92 + 0.18 * sin((start + f) / 3), 2)
  return g(
    'lantern',
    g('halo', dot(0, 44, 97, 'url(#glow)')) +
      line('M-14 22Q-14 0 0 0Q14 0 14 22', ink, 5) +
      line('M-14 22Q-14 0 0 0Q14 0 14 22', ochre, 2) +
      body +
      path(
        shape ? 'M-17 29Q-26 52 0 68Q26 52 17 29Z' : 'M-16 29H16V66H-16Z',
        color,
        'id="glass"',
      ) +
      path('M-29 28L-10 15H10L29 28Z', ink) +
      line('M-25 27H25', ochre, 2) +
      g('fire', path('M0 3Q-16 -1 -3 -15L0 -25Q17 -3 0 3Z', '#ffffd8'), 0, 59) +
      line('M-20 71H20', ochre, 3) +
      line('M0 71v8', ink, 2) +
      dot(0, 78, 4, coral),
  )
}
