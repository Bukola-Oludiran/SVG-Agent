import type { DrawnView } from '../../src/characters/breakdowns'
import { surface, surfaceMap, frame } from '../../src/illustration/surface'
import type { MouthCue } from '../../src/film/voice'
export type P = [number, number]
const ink = '#251934',
  hair = '#2e1c3a',
  skin = '#bc5c48',
  lit = '#f28a59',
  shadow = '#85394a',
  gold = '#ffc355',
  cream = '#fff1bc',
  navy = '#18304b',
  aqua = '#37b4ac',
  teal = '#127587'
const nums = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const path = (d: string, fill: string, w = 0, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${w ? stroke : 'none'}" stroke-width="${w}"/>`
const line = (d: string, col = ink, w = 4) => path(d, 'none', w, col)
const circle = (x: number, y: number, r: number, c: string, w = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`
const box = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
export const g = (body: string, t = '', id = '') =>
  `<g${id ? ' id="' + id + '"' : ''}${t ? ' transform="' + t + '"' : ''}>${body}</g>`
const at = (x: number, y: number, angle = 0) =>
  `translate(${x} ${y}) rotate(${angle})`
const star = (x: number, y: number, r: number) =>
  g(
    path('M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1', cream),
    at(x, y) + ' scale(' + r + ')',
  )
export const defs = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#66529d"/><stop offset=".35" stop-color="#f47979"/><stop offset=".68" stop-color="#ffce75"/><stop offset="1" stop-color="#ed815a"/></linearGradient>
<linearGradient id="brass"><stop stop-color="#9b4845"/><stop offset=".28" stop-color="#ffb449"/><stop offset=".7" stop-color="#ffe692"/><stop offset="1" stop-color="#dc6639"/></linearGradient></defs>`
export function station() {
  const towers = nums(70, (i) => {
    const x = -530 + i * 34,
      y = 323 + 49 * Math.sin(i * 0.89) + 28 * Math.cos(58 * i)
    return (
      box(x, y, 32, 270, '#a55572') +
      box(x + 2, y, 4, 120, '#ed896e') +
      line('M' + (x + 24) + ' ' + y + 'v-20', '#a55572', 2) +
      nums(4, (j) =>
        box(
          x + 9 + (j % 2) * 10,
          y + 9 + 16 * Math.floor(j / 2),
          6,
          9,
          j % 2 ? gold : '#de8680',
        ),
      )
    )
  })
  return (
    box(-50, -60, 1400, 860, 'url(#sky)') +
    circle(943, 216, 138, '#ffa977') +
    circle(943, 216, 118, '#ffe994') +
    circle(943, 216, 105, '#fff5bf') +
    path(
      'M104 194Q132 148 190 163Q232 92 327 131L579 151L326 166Z M674 228Q745 206 783 218Q822 181 864 224L1099 236L700 239Z M900 125L1123 101Q1183 54 1210 100H1370V126Z',
      '#ffd997',
    ) +
    line('M59 218L364 186M887 147L1243 130M639 253H826', '#ffbf8a', 4) +
    g(towers, '', 'skyline') +
    g(
      path('M-540 540L804 372L1720 416V800H-540Z', '#764468') +
        nums(12, (i) => {
          const x = i * 184 - 520,
            y = 344 + 66 * Math.sin(i * 45)
          return (
            box(x, y, 121, 460, '#5e395c', 5) +
            box(x + 95, y, 26, 430, '#84415b') +
            box(x + 6, y - 13, 70, 15, '#5e395c') +
            nums(9, (j) =>
              box(
                x + 9 + (j % 3) * 28,
                y + 16 + 28 * Math.floor(j / 3),
                16,
                11,
                j % 4 ? '#af5863' : gold,
              ),
            )
          )
        }) +
        line('M-530 484L1740 428', '#482b51', 18) +
        line('M-530 472L1740 416', '#ff9f64', 4),
      '',
      'roofs',
    ) +
    line('M0 29Q755 230 1360 39M-20 60Q640 227 1340 50', '#713355', 4) +
    g(
      path('M-50 0H1330V56H845Q305 56 238 99L163 606H-50Z', navy, 8) +
        path('M-30 14H1320V32H361Q114 29 79 161L8 773H-30Z', ink) +
        line('M1310 60H440Q245 58 240 102L181 495', '#e48055', 8) +
        line('M1208 48L1319 579', ink, 65) +
        line('M1181 56L1297 594', '#ca5b4d', 8) +
        path(
          'M1134 66L829 521L928 525L1174 134Z M995 64L852 277L969 67Z',
          '#fff6cd',
        ).replace('fill=', 'opacity=".19" fill=') +
        nums(6, (i) => circle(277 + i * 165, 44, 6, '#79506a', 2)) +
        box(46, 168, 96, 223, ink, 38) +
        box(56, 179, 76, 196, '#49314f', 30) +
        nums(
          3,
          (i) =>
            circle(94, 215 + 61 * i, 24, ink) +
            circle(
              94,
              215 + 61 * i,
              17,
              ['#d53950', '#ffc35b', '#54ecd3'][i]!,
            ) +
            circle(90, 209 + 61 * i, 5, cream),
        ) +
        path(
          'M-40 826L46 396Q58 333 164 341L334 378Q377 392 406 760Z',
          '#542747',
          10,
        ) +
        path('M-3 831L68 405Q84 370 156 373L296 413L358 730Z', '#943c55', 5) +
        nums(5, (i) =>
          line('M' + (102 + 46 * i) + ' 402l-78 372', '#6f2f51', 9),
        ) +
        path('M700 723L774 558L1284 476L1355 789Z', navy, 8) +
        line('M770 562L1310 483', gold, 6) +
        g(
          circle(0, 0, 83, ink) +
            circle(0, 0, 74, 'url(#brass)') +
            circle(0, 0, 65, cream, 4) +
            nums(13, (i) =>
              g(
                line('M0 -44V-56', i > 9 ? '#d93e42' : ink, 5),
                'rotate(' + (i * 20 - 120) + ')',
              ),
            ) +
            g(line('M-13 0H55', '#e04a46', 7), '', 'needle') +
            circle(0, 0, 10, ink),
          at(1172, 560),
        ) +
        path('M781 762L802 682Q904 638 1030 677L1079 774Z', '#36506b', 8) +
        line('M828 689Q927 661 1014 686', ink, 13),
    )
  )
}

// Contact side is on the right. Every view names the actual eye centres,
// visible widths, bridge, mouth centre and ear. Profile has no far socket.
type Face = DrawnView & { eyes: P[]; nose: number; lip: number; ear: number }
function view(
  yaw: number,
  eyes: P[],
  nose: number,
  lip: number,
  ear: number,
  lower = 0,
): Face {
  const edge = yaw > 64 ? 133 : 128
  const pts: P[] = [
    [-129, -36],
    [-98, -114],
    [6, -144],
    [111, -100],
    [edge, -31],
    [edge - 5, 53],
    [86, 111 + lower],
    [lip * 0.49, 136 + lower],
    [-78, 105],
    [-126, 44],
  ]
  const nodes = pts.map(([x, y], i) => {
    const a = pts[(i + 9) % 10]!,
      b = pts[(i + 1) % 10]!
    const dx = (b[0] - a[0]) * 0.156,
      dy = (b[1] - a[1]) * 0.156
    return {
      id: 'n' + i,
      role: 'jaw',
      p: [x, y] as P,
      i: [x - dx, y - dy] as P,
      o: [x + dx, y + dy] as P,
    }
  })
  return { yaw, eyes, nose, lip, ear, nodes, topology: 'face' + yaw }
}
export const faces: Record<string, Face> = {
  cab: view(
    -38,
    [
      [-82, 31],
      [16, 45],
    ],
    -44,
    -33,
    104,
  ),
  draw: view(
    -38,
    [
      [-82, 31],
      [16, 45],
    ],
    -44,
    -33,
    104,
    6,
  ),
  glance: view(
    -15,
    [
      [-65, 39],
      [39, 43],
    ],
    -14,
    -11,
    119,
  ),
  front: view(
    0,
    [
      [-55, 42],
      [55, 42],
    ],
    0,
    0,
    -124,
  ),
  pass: view(
    26,
    [
      [-30, 46],
      [77, 35],
    ],
    33,
    29,
    -110,
  ),
  bank: view(
    49,
    [
      [2, 45],
      [95, 24],
    ],
    63,
    53,
    -96,
  ),
  edge: view(
    63,
    [
      [33, 43],
      [109, 12],
    ],
    91,
    68,
    -83,
  ),
  rail: view(80, [[63, 42]], 120, 80, -74),
}
function eye(
  x: number,
  w: number,
  look: number,
  blink: boolean,
  wide: boolean,
  uid: string,
) {
  const top = wide ? 49 : 36,
    bottom = wide ? 43 : 31
  const rim = `M-42 0 C-32 -${top} 21 -${top} 42 -5 C37 ${bottom} -24 ${bottom} -42 0Z`
  const brow = path(
    wide
      ? 'M-41 -46Q-15 -79 34 -56Q-4 -62 -41 -39Z'
      : 'M-40 -39Q-17 -54 32 -38L37 -30Q-4 -41 -40 -33Z',
    hair,
    2,
  )
  const iris = g(
    circle(0, 0, 21, ink) +
      circle(0, 1, 17, '#86404a') +
      circle(1, -2, 12, ink) +
      circle(-6, -10, 6, '#fff9de') +
      circle(8, 7, 2.8, gold),
    at(look, wide ? 0 : -1),
    uid + 'Iris',
  )
  const inside = `<defs><clipPath id="${uid}Cut"><path d="${rim}"/></clipPath></defs><g clip-path="url(#${uid}Cut)">${iris}</g>`
  return g(
    brow +
      (blink
        ? line('M-40 6Q-12 24 39 6', ink, 8)
        : path(rim, '#fff5d8', 4) +
          inside +
          path(
            `M-49 -12L-38 -9Q-10 -${top + 14} 35 -14L48 -18L41 -3Q13 -${top + 3} -42 4Z`,
            ink,
          )) +
      line('M-29 29Q-13 37 7 36', shadow, 3),
    at(x, -5) + ' scale(' + w / 42 + ' 1)',
    uid + 'Eye',
  )
}
function lip(shape: MouthCue['shape'], mood: boolean) {
  const black = '#531e39'
  if (shape === 'rest' || shape === 'seal')
    return line(
      shape === 'seal'
        ? 'M-27 0H27'
        : mood
          ? 'M-30 4Q-1 -9 25 2'
          : 'M-34 -6Q-8 15 29 -3',
      ink,
      6,
    )
  if (shape === 'round')
    return (
      path(
        'M-16 0Q-15 -19 2 -17Q20 -17 17 5Q13 22 -4 20Q-18 18 -16 0',
        black,
        4,
      ) + line('M-7 10Q0 6 8 10', '#f17778', 5)
    )
  return shape === 'teeth'
    ? path('M-34 -6Q-4 -12 32 -4L24 9Q-8 14 -32 6Z', cream, 4)
    : path('M-39 -10Q-6 -20 37 -8Q27 28 -3 23Q-31 21 -39 -10Z', black, 4) +
        path('M-33 -9Q-4 -16 32 -6L26 0Q-10 4 -29 -2Z', '#fff3ce') +
        path('M-19 15Q-2 1 17 15Q1 28 -19 15', '#f37978')
}
export function head(
  id: string,
  name: string,
  d: string,
  shape: MouthCue['shape'],
  look: number,
  blink: boolean,
  wide: boolean,
  inkLines: P[][],
  lag: number,
) {
  const { nose: n, lip: m, eyes, ear } = faces[name]!
  const curls = nums(14, (i) => {
    const a = (i * Math.PI) / 7,
      x = 127 * Math.cos(a),
      y = 124 * Math.sin(a)
    return circle(x, y, 39 + 6 * Math.sin(5 * i), hair)
  })
  const puff = g(
    circle(0, 0, 69, hair, 5) +
      nums(10, (i) =>
        circle(Math.cos(0.628 * i) * 57, Math.sin(0.628 * i) * 57, 28, hair),
      ) +
      line('M-57 -36Q-40 -71 -17 -52Q5 -81 42 -58', '#66304d', 11),
    at(-91 - n * 0.42 + lag, -123 + lag * 0.52),
  )
  const back = puff + g(curls + circle(0, 0, 141, hair), at(-n * 0.18, -19))
  const front =
    path(
      'M-143 -17Q-179 -178 -4 -171Q129 -170 145 -49Q119 -88 76 -77Q10 -64 -50 -89Q-34 -70 1 -61Q-87 -57 -117 -25L-117 26Z',
      hair,
    ) +
    path(
      'M-150 -79Q-64 -204 113 -118L134 -91Q-43 -166 -145 -47Z',
      '#f34848',
      5,
    ) +
    line('M-139 -79Q-61 -177 111 -110', gold, 6) +
    path(
      'M-127 -111Q-92 -169 -31 -159Q-77 -154 -127 -111M10 -159Q67 -163 98 -125Z',
      '#75405a',
    )
  const cup = (x: number, size: number) =>
    g(
      circle(0, 0, 48, ink) +
        circle(0, 0, 41, 'url(#brass)') +
        circle(0, 0, 32, navy, 4) +
        circle(0, 0, 23, teal) +
        star(0, 0, 19) +
        circle(-2, 72, 11, gold, 4) +
        line('M-2 44V64', gold, 5),
      at(x, 26) + ' scale(' + size + ' 1)',
    )
  const earphone =
    cup(ear, Math.abs(n) < 18 ? 0.65 : 1) +
    (Math.abs(n) < 70
      ? cup(ear < 0 ? 135 : -135, Math.abs(n) < 18 ? 0.65 : 0.35)
      : '')
  const sign = n < 0 ? -1 : 1
  const nose = g(
    path('M-4 -11Q3 13 24 22Q22 37 -6 35', lit, 4, shadow) +
      path('M-6 25Q5 34 16 30Q10 42 -6 33', shadow) +
      line('M13 20l6 3', '#ffce85', 4),
    at(n, 5) + ' scale(' + sign + ' 1)',
    id + 'Nose',
  )
  const cheek = g(
    path('M-36 1Q-10 -22 29 -1Q18 22 -36 1', '#dd6250') +
      nums(5, (i) => circle(i * 11 - 24, 6 * Math.cos(2 * i), 2.6, '#813449')),
    at(eyes[n < 0 ? 1 : 0]![0] - sign * 11, 46),
    id + 'Cheek',
  )
  return (
    back +
    path(d, skin, 6) +
    path('M-99 57Q-55 109 57 113Q-7 146 -77 93Z', '#9c4145') +
    line('M117 -46Q135 12 111 68', '#ffb866', 6) +
    front +
    cheek +
    eyes.map(([x, w], i) => eye(x, w, look, blink, wide, id + i)).join('') +
    nose +
    g(
      lip(shape, wide),
      at(m, 78) + ' scale(' + (n > 100 ? 0.66 : n > 50 ? 0.83 : 1) + ' 1)',
      id + 'Mouth',
    ) +
    earphone +
    inkLines.map((pts) => line('M' + pts.join('L'), ink, 5)).join('')
  )
}

export function cabBody(
  id: string,
  hx: number,
  hy: number,
  sx: number,
  sy: number,
) {
  const dx = hx - sx
  return g(
    path(
      'M-200 401L-184 139Q-182 47 -84 17L29 6Q127 38 145 138L177 395Z',
      teal,
      8,
    ) +
      path('M-186 151L-132 57Q-86 164 -40 161L-40 399H-203Z', navy) +
      line('M72 83L104 369', navy, 9) +
      line('M62 92L94 374', gold, 6) +
      path('M-121 40L-63 -14L90 6L104 45L29 133Z', '#de4047', 6) +
      path('M-93 36Q11 67 75 36L19 82Z', '#912642') +
      path(
        `M-51 29L${dx - 47} ${hy - sy + 56}L${dx + 53} ${hy - sy + 56}L50 27Q5 66 -51 29Z`,
        shadow,
        6,
      ) +
      path('M-94 12Q-15 64 89 11L92 50Q9 93 -106 45Z', '#fe6645', 6) +
      line('M-82 27Q-6 69 73 29', gold, 5) +
      line('M-160 108L-71 155M-165 129L-78 176', '#38b1aa', 8),
    at(sx, sy),
    id + 'Coat',
  )
}
export function sleeve(
  id: string,
  sx: number,
  sy: number,
  elbow: P,
  wrist: P,
  flex: number,
  fold: boolean,
) {
  const [ex, ey] = elbow,
    [wx, wy] = wrist
  const roll = (Math.atan2(wy - ey, wx - ex) * 180) / Math.PI
  const spec = surface.parse({
    type: 'Surface',
    axis: [sx / 200, sy / 200, ex / 200, ey / 200],
    radii: [0.35, 0.385 + flex * 0.025, 0.33, 0.27],
    offsets: [0, 0.03 * flex, 0],
  })
  const map = surfaceMap(spec, frame(spec))
  const uv = (t: number, u: number): P =>
    map.point(t, u).map((v) => v * 200) as P
  const edge = (a: number, b: number, u: number) =>
    Array.from({ length: 9 }, (_, i) => uv(a + ((b - a) * i) / 8, u))
  const patch = (a: number, b: number, u: number, v: number) =>
    'M' + [...edge(a, b, u), ...edge(b, a, v)].join('L') + 'Z'
  const band = (a: number, b: number) =>
    'M' + [uv(a, -0.98), uv(a, 0.98), uv(b, 0.98), uv(b, -0.98)].join('L') + 'Z'
  const shell =
    path(patch(0, 1, -1, 1), aqua, 7) + path(patch(0, 1, 0.16, 0.985), teal)
  const stripe =
    path(band(0.36, 0.54), gold) +
    path(band(0.39, 0.425), cream) +
    path(band(0.58, 0.625), navy)
  const tuck =
    path(patch(0.265, 0.72, -1, 1), teal) +
    line('M' + uv(0.28, -0.97) + 'L' + uv(0.68, 0.55), navy, 6)
  const fore = g(
    path(
      `M-35 -39Q-17 -65 51 -54L${Math.hypot(wx - ex, wy - ey)} -31V34Q34 78 -32 49Q-71 33 -35 -39Z`,
      teal,
      7,
    ) +
      path(
        `M-22 -39Q5 -57 47 -48L${Math.hypot(wx - ex, wy - ey)} -26V-5L13 -14Z`,
        aqua,
      ) +
      line('M-11 -37L19 -4L26 -29', navy, 5),
    at(ex, ey, roll),
  )
  const cuff = g(
    path('M-54 -46L13 -39V41L-54 48Z', navy, 6) +
      box(-33, -40, 13, 82, gold) +
      circle(-5, 12, 7, gold, 2),
    at(wx, wy, roll),
  )
  return {
    stripe: uv(0.48, -0.32),
    svg: g(
      circle(sx, sy, 70, aqua, 7) +
        shell +
        g(stripe, '', id + 'Stripe') +
        (fold ? g(tuck, '', id + 'Fold') : '') +
        line('M' + edge(0, 1, -1).join('L'), navy, 5) +
        line('M' + edge(0, 1, 1).join('L'), ink, 6) +
        fore +
        cuff,
      '',
      id + 'Sleeve',
    ),
  }
}
export function handle(id: string, angle: number) {
  const rad = (angle * Math.PI) / 180
  const grip: P = [938 + 291 * Math.sin(rad), 684 - 291 * Math.cos(rad)]
  const wrist: P = [grip[0] - 56, grip[1] + 31]
  const shaft = g(
    box(-19, -298, 38, 310, ink, 14) +
      box(-13, -293, 26, 302, 'url(#brass)', 10) +
      box(-26, -227, 52, 20, ink, 6) +
      box(-20, -224, 40, 9, gold, 3),
    at(938, 684, angle),
    id + 'Rod',
  )
  const glove = path(
    'M-76 17Q-65 -16 -29 -35L15 -38Q47 -33 35 13L-5 47L-60 58Z',
    shadow,
    5,
  )
  const knob =
    circle(0, 0, 43, ink) +
    circle(0, -2, 36, 'url(#brass)') +
    line('M-25 -13Q-18 -32 4 -28', cream, 6)
  const fingers =
    path(
      'M-54 1Q-50 -32 -20 -39Q2 -50 27 -38Q45 -31 41 -17Q54 -11 46 4Q52 19 39 26Q36 40 10 40L-15 31Q-39 27 -54 1Z',
      lit,
      5,
    ) +
    path('M-41 16Q-12 26 1 13L33 27Q19 42 -19 29Z', skin) +
    line('M8 -21Q24 -27 41 -17M5 -5Q26 -3 46 4M2 11L39 26', shadow, 4) +
    path(
      'M-67 16Q-55 -14 -39 -27Q-24 -44 12 -40Q26 -28 11 -18L-7 -12Q5 1 -9 15Q-19 23 -37 24',
      skin,
      5,
    ) +
    line('M-28 -28L-10 -33', lit, 7)
  return {
    grip,
    wrist,
    back: g(glove, at(...grip)) + shaft + g(knob, at(...grip)),
    front:
      g(fingers, at(...grip), id + 'Grip') +
      circle(938, 684, 43, ink) +
      circle(938, 684, 30, 'url(#brass)') +
      circle(938, 684, 13, navy),
  }
}
export function smear(x: number, y: number, k: number) {
  return g(
    path('M119 -76L256 -42L119 -31L196 -10L98 -6Z', hair) +
      path('M121 51L222 40L111 73Z', skin) +
      line('M169 -69l103 29M163 32l94 -8', cream, 5),
    at(x, y) + ' scale(' + k + ' 1)',
  )
}
export function finish(svg: string) {
  return svg.replace(/-?\d+\.\d{3,}/g, (n) =>
    String(Number(Number(n).toFixed(2))),
  )
}
