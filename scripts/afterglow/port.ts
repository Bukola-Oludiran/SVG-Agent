// Cut paper, broken pools of reflected colour and the light of the equinox.
const n = (x: number) => Math.round(x * 10) / 10
export function randomSeries(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export const repeat = (count: number, fn: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => fn(i)).join('')
export const group = (x: number, y: number, body: string, scale = 1, rot = 0) =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${scale})">${body}</g>`
export const line = (c: string, d: string, w = 1, o = 1) =>
  `<path stroke="${c}" fill="none" stroke-linecap="round" d="${d}" stroke-width="${w}" opacity="${o}"/>`
export const fill = (c: string, d: string, o = 1) =>
  `<path fill="${c}" d="${d}" opacity="${o}"/>`
export const rect = (
  c: string,
  x: number,
  y: number,
  w: number,
  h: number,
  o = 1,
) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${c}" opacity="${o}"/>`
export const dot = (c: string, x: number, y: number, r: number, o = 1) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" opacity="${o}"/>`
const stops = (colors: string[]) =>
  colors
    .map(
      (color, i) =>
        `<stop offset="${n((100 * i) / (colors.length - 1))}%" stop-color="${color}"/>`,
    )
    .join('')
export const wash = (id: string, ...colors: string[]) =>
  `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">${stops(colors)}</linearGradient>`
export const glow = (id: string, c: string, mid: string) =>
  `<radialGradient id="${id}"><stop stop-color="${c}"/><stop offset=".45" stop-color="${mid}" stop-opacity=".55"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>`
export const flame = (x: number, y: number, scale: number, c = '#fffac5') =>
  group(
    x,
    y,
    fill(c, 'M0 -7Q.3 -.4 4 0Q.3 .5 0 7Q-.3 .5 -4 0Q-.3 -.4 0 -7'),
    scale,
  )
export const dyes = [
  wash(
    'dusk',
    '#100f31',
    '#25205b',
    '#453180',
    '#874780',
    '#d8607c',
    '#ff9370',
    '#ffce80',
    '#fff4ad',
  ),
  wash('daystar', '#fff9d2', '#ffec9f', '#ffc172'),
  glow('aura', '#ffed8e', '#ff9252'),
  wash('tide', '#ef897f', '#a04b75', '#5a3d75', '#393466', '#212449'),
  glow('warmth', '#fff596', '#ff883d'),
  wash('tiled', '#d3664f', '#874053', '#4b2949'),
  wash('wood', '#352045', '#703048', '#452344', '#251b38'),
  wash('afterDark', '#130e38', '#192158', '#443070', '#8c4682', '#ef7c72'),
  wash('nightSea', '#a55582', '#332a6a', '#241846'),
  wash('amber', '#d84c3a', '#ff9443', '#ffe285', '#ffa93f'),
  wash('slate', '#64517a', '#493054', '#281d3e'),
].join('')

function stars(r: () => number) {
  let gold = '',
    white = ''
  for (let i = 0; i < 840; i++) {
    const x = n(-450 + r() * 2200),
      y = n(-374 + r() * 405),
      w = n(0.4 + r() * 1.65)
    const t = `M${x} ${y}l${w} 0l${n(-w / 2)} ${w}Z`
    if (i % 3) white += t
    else gold += t
  }
  return (
    fill('#fbeddc', white, 0.68) +
    fill('#ffc485', gold, 0.7) +
    repeat(49, () =>
      flame(r() * 1760 - 230, r() * 260 - 300, n(0.25 + r() * 0.7)),
    )
  )
}
function wisps(r: () => number) {
  let out = ''
  for (let i = 0; i < 43; i++) {
    const x = r() * 2190 - 490,
      y = r() * 240 - 169
    const c = y < -62 ? '#d1699d' : '#ffbe86'
    out += group(
      x,
      y,
      line(c, 'M-30 -2 Q38 -7 108 -4', 0.55, 0.48) +
        fill(
          y < -62 ? '#905091' : '#f37e87',
          'M-96 0L-17 -3Q21 -6 28 -10Q31 -7 40 -8Q52 -10 59 -12L49 -9Q72 -12 135 -12L74 -7L156 -6L117 -4L68 -5L82 -2Z',
          0.56,
        ) +
        fill(
          c,
          'M-101 0L43 -3L30 -2L93 -2L45 0L63 2L12 1Z M76 1L119 -1L100 1Z M-20 4L64 3L13 5Z',
          0.62,
        ),
      n(0.33 + r() * 0.93),
      -3 + r() * 4,
    )
  }
  return out
}
function farPort(r: () => number) {
  let d = 'M-480 171'
  for (let x = -480; x < 1820;) {
    const w = n(7 + 19 * r()),
      y = n(126 + 20 * r() + 11 * Math.sin(x * 0.031))
    d += `L${n(x)} ${y}l${w * 0.5} -5l${w * 0.5} 4`
    x += w
  }
  const shore = fill('#d2777d', d + 'V170Z', 0.57)
  const peaks = repeat(20, (i) =>
    group(
      i * 100 - 330,
      130 + r() * 18,
      fill(
        '#cf6b78',
        'M-8 14V-20L-13 -21L-8 -24Q-10 -35 -1 -41L0 -63L1 -41Q10 -35 8 -24L13 -21L8 -20V14Z',
      ) + fill('#ffbe83', 'M-5 -15Q-3 -20 -1 -15V-6H-5Z'),
      n(0.38 + r() * 0.83),
    ),
  )
  const ships = repeat(17, (i) =>
    group(
      -345 + 118 * i,
      164 + r() * 24,
      fill(
        '#884579',
        'M-21 0L23 -2L16 4H-14Z M-1 -5V-44Q-7 -16 -18 -7Z M1 -32L17 -6H1Z',
        0.85,
      ) + line('#ffbf7b', 'M0 0V-48M-14 6H18M-19 9H8', 1.4, 0.75),
      n(0.5 + r() * 0.33),
    ),
  )
  return shore + peaks + ships
}
function lagoon(r: () => number) {
  let glare = '',
    dark = ''
  for (let i = 0; i < 810; i++) {
    const y = r() * 200 + 149,
      x = r() * 2120 - 360
    dark += `M${n(x)} ${n(y)}l${n(r() * 35)} -.7l${n(-r() * 14)} ${n(0.2 + r() * 2)}Z`
  }
  for (let i = 0; i < 235; i++) {
    const y = r() * 243 + 148,
      x = 292 + (r() + r() - 1) * (80 + (y - 140) * 0.66)
    glare += `M${n(x)} ${n(y)}l${n(4 + r() * 31)} -.7l${n(-r() * 21)} ${n(1 + r() * 2.8)}Z`
  }
  return (
    rect('url(#tide)', -500, 145, 2350, 290) +
    rect('#ffd88c', -500, 146, 2300, 2) +
    fill('#ffba82', dark, 0.5) +
    fill('#ffdf85', glare, 0.57)
  )
}
function birds(r: () => number) {
  return repeat(28, (i) =>
    group(
      135 * (i % 7) + r() * 70 - 129,
      -86 + r() * 102,
      fill(
        '#7c405d',
        'M-13 -4Q-3 -4 0 -1Q5 -6 16 -7L7 -4Q4 -4 0 1Q-3 -2 -13 -4Z',
      ),
      n(0.25 + 0.42 * r()),
      r() * 26 - 13,
    ),
  )
}
export function horizon() {
  const r = randomSeries(641)
  return `<g id="far">
 ${rect('#100f31', -500, -720, 2400, 360)}
 ${rect('url(#dusk)', -500, -360, 2400, 516)}
 ${stars(r)}
 ${wisps(r)}
 ${dot('url(#aura)', 293, 29, 268, 0.93)}
 ${dot('url(#daystar)', 293, 29, 92)}
 ${fill('#fffbc4', 'M138 46L309 42L257 46L296 47L161 49Z M309 67L465 64L401 68Z M96 83L277 78H426L211 84Z', 0.76)}
 ${fill('#f5917d', 'M-480 99L-407 126L-310 100L-160 119L31 94L91 105Q181 124 253 139L404 118Q462 93 573 110L721 91L785 118L843 122L939 94L1032 115L1141 97L1242 72L1409 93L1479 86H1680V155H-480Z', 0.58)}
 ${lagoon(r)}${farPort(r)}${birds(r)}
 </g>`
}

const roof = ['#995175', '#9a4c6b', '#b65b65', '#d86a63', '#764567']
const brick = ['#914568', '#8a496f', '#753861', '#b2526b', '#d26f6d', '#945074']
const face = ['#ef946d', '#ffc580', '#d67c65', '#e58967', '#ca716d', '#f4a575']
function houses(r: () => number, x: number, y: number, w: number) {
  let parts = ''
  while (x < w) {
    const choice = Math.floor(r() * 6),
      a = n(26 + r() * 53),
      b = n(15 + r() * 21)
    const c = roof[Math.floor(r() * 5)]!
    const tiles =
      fill(c, `M-6 4L12 -32H${a + 3}L${a + 7} 4Z`) +
      fill('#653861', `M${a} 0L${a + 2} -32L${a + b + 7} 7L${a + 2} 4Z`) +
      fill('#ffd089', `M-5 3L12 -32L${a + 4} -32L19 -29Z`)
    const level = y + r() * 57 + Math.sin(x * 0.031) * 17
    parts += group(
      x,
      level,
      rect(face[choice]!, 0, 0, a, 520) +
        rect(brick[choice]!, a, 0, b, 520) +
        tiles +
        rect('#643760', -2, 2, a + b + 7, 5, 0.8) +
        repeat(4, (j) =>
          group(
            0,
            17 + 44 * j,
            repeat(Math.max(1, Math.floor(a / 21)), (i) =>
              group(
                i * 21 + 6,
                0,
                fill(
                  r() < 0.45 ? '#ffd893' : '#774066',
                  'M0 23V6Q5 -3 11 6V23Z',
                ) +
                  line('#e48172', 'M5 4V23M0 12H11', 1) +
                  rect('#954f70', -2, 22, 16, 3),
              ),
            ) + rect('#58365b', a + 4, 3, 7, 21),
          ),
        ) +
        (r() > 0.54
          ? rect('#94496b', 18, -44, 9, 15) + rect('#663c61', 16, -44, 14, 4)
          : ''),
    )
    x += a + b
  }
  return parts
}
function tower(x: number, y: number, scale: number) {
  const beam = fill('#61335a', 'M-25 180V20H25V180ZM-31 26H30L29 36H-32Z')
  const stone = fill('#dc735f', 'M-25 180V24H12V180Z M-33 26H12V31H-33Z')
  const opening =
    fill('#68365e', 'M-22 16V-12Q-7 -45 9 -12V16H15V-15H20V21H-22Z') +
    fill('#f4a675', 'M-19 12V-11Q-6 -39 6 -11V12Z') +
    dot('#ffe697', -7, -4, 8)
  const tiles =
    fill('#733459', 'M-30 -25Q-25 -56 -14 -60L0 -84L21 -54L31 -25Z') +
    fill('#af5161', 'M-30 -25Q-26 -56 -14 -60L0 -85Q-9 -41 -8 -24Z') +
    fill(
      '#ffcc7e',
      'M-32 -24C-27 -53 -22 -52 0 -87Q-14 -48 -12 -48Q-21 -47 -32 -24',
    ) +
    fill('#fca66a', 'M-36 -19L35 -22L28 -28H-27Z M-33 22L-22 17H25L34 24Z') +
    line('#773554', 'M0 -83V-119', 2.3) +
    dot('#ffdb7e', 0, -93, 5) +
    fill(
      '#e1524c',
      'M0 -114Q-17 -118 -29 -111Q-32 -110 -42 -112L-22 -105L-14 -109L0 -103Z',
    )
  return group(
    x,
    y,
    beam +
      stone +
      opening +
      tiles +
      repeat(3, (i) =>
        group(
          -17,
          44 + 39 * i,
          fill('#73395a', 'M0 27V6Q8 -6 16 6V27Z') +
            fill('#ffa262', 'M2 25V7Q8 -1 11 7V25Z') +
            rect('#5c305b', -5, 26, 25, 4),
        ),
      ) +
      line('#f6a767', 'M-25 32V173M-26 20V-19', 2),
    scale,
  )
}
export function sailboat(x: number, y: number, scale: number) {
  return group(
    x,
    y,
    fill('#853f61', 'M-72 0L72 -4L53 15H-49Z') +
      fill('#ffbf71', 'M-59 4L52 3L46 6Z') +
      fill(
        '#ffe39a',
        'M-13 -142Q-14 -70 -76 -13L-16 -11Z M-7 -116L37 -18L-9 -16Z',
      ) +
      fill(
        '#e77762',
        'M-13 -141Q-13 -68 -75 -13L-63 -13Q-20 -39 -13 -141M52 -96L87 -15L52 -11Z',
      ) +
      line('#9d4766', 'M-11 -150V0M48 -117V0M-98 -5L78 -8M-11 -126L48 -95', 2) +
      fill('#c24f5b', 'M-12 -146L-43 -134L-11 -137Z') +
      line('#e27a77', 'M-60 22L36 24M-44 30H83M1 36H47', 3),
    scale,
  )
}
export function village() {
  const r = randomSeries(10559)
  const skyline =
    tower(-95, 166, 0.87) +
    tower(324, 185, 0.92) +
    tower(111, 247, 0.7) +
    tower(868, 179, 1.1) +
    tower(983, 267, 0.72) +
    tower(1336, 190, 1.08) +
    tower(1540, 202, 0.92) +
    tower(1957, 154, 0.85) +
    tower(2227, 178, 1.31)
  return `<g id="mid"><g opacity=".88">
 ${skyline}
 ${houses(r, -560, 267, 355)}${houses(r, 754, 224, 1156)}${houses(r, 1179, 189, 1490)}
 ${houses(r, 1555, 206, 1769)}${houses(r, 1879, 173, 2400)}

 </g></g>`
}

function balcony(x: number, y: number, tall: boolean) {
  const w = tall ? 86 : 78
  const windows = repeat(3, (i) =>
    group(
      5 + 28 * i,
      0,
      fill('#281c39', 'M0 69V15Q10 -8 20 15V69Z') +
        fill(i === 1 ? 'url(#amber)' : '#c25a53', 'M3 65V16Q10 0 17 16V65Z') +
        line('#693247', 'M10 10V65M3 23H17M3 41H17M3 49H17', 1.8),
    ),
  )
  return group(
    x,
    y,
    rect('#462347', -2, -5, w + 8, 90) +
      windows +
      rect('#2d1d3b', -4, 63, w + 13, 14) +
      line('#af5356', 'M-4 63H97M-4 73H97', 2) +
      repeat(11, (i) => rect('#281a35', -3 + i * 9, 43, 3, 20)) +
      rect('#371e38', -9, 42, w + 23, 4) +
      rect('#aa4a4f', -8, 42, w + 22, 1.3),
  )
}

function blocks(id: string, x: number, w: number) {
  const high = id === 'tower'
  const r = randomSeries(x)
  const wall =
    rect('url(#wood)', 0, 0, w, 520) + rect('#231931', w - 22, 23, 22, 460)
  const window = repeat(Math.floor(w / 133), (i) =>
    balcony(25 + 132 * i, 86, high),
  )
  const beam =
    rect('#211832', 0, 28, w, 19) +
    rect('#9b424b', 0, 47, w, 3) +
    rect('#3c1b34', 0, 52, w, 9)
  const brace = repeat(Math.floor((w - 23) / 64), (i) =>
    group(
      11 + i * 64,
      32,
      fill('#22192f', 'M0 0L8 46L17 10L32 5V0Z') +
        fill('#873848', 'M0 0L4 23L7 14L14 15L21 3Z') +
        dot('#dd8357', 6, 9, 2),
    ),
  )
  let tiles = '',
    seams = ''
  const columns = Math.floor(w / 23),
    tw = w / columns
  for (let j = 0; j < columns; j++) {
    const p = n(j * tw),
      a = n(tw)
    tiles += group(
      p,
      5,
      fill(
        ['#784357', '#ad4a4d', '#9a4856', '#c3564a'][Math.floor(r() * 4)]!,
        `M0 0H${a}V16Q${n(a / 2)} 36 0 16Z`,
      ) +
        fill('#ed985b', `M1 1H${n(a * 0.32)}L4 17L1 19Z`, 0.7) +
        line('#462445', `M0 2V17Q${n(a / 2)} 35 ${a} 17`, 1.6) +
        fill(
          '#421f41',
          `M3 19Q11 25 ${a - 1} 13Q17 30 3 19M11 2H${a - 1}V14L${a - 3} 4Z`,
          0.38,
        ) +
        (j % 3 ? '' : fill('#fca969', 'M3 5L9 4L6 6ZM6 9L8 8L7 11Z', 0.64)),
    )
    seams += `M${p} 0l-1 5h5Z`
  }
  return `<g id="roof-${id}">
 ${wall}${window}${beam}${brace}
 ${rect('#452448', 0, 3, w, 28)}${tiles}
 ${rect('#ffad65', 0, 0, w, 4)}${rect('#ffe08b', 0, 0, w, 1.7)}${fill('#784457', seams, 0.8)}
 ${repeat(Math.floor(w / 64), (i) =>
   group(
     i * 64 + 39,
     39,
     fill('#271833', 'M-7 1L-3 -5H7L11 1L6 6H-2Z') +
       fill('#d4754c', 'M-3 0L1 -3L6 0L2 3Z', 0.55),
   ),
 )}
 ${rect('#cd5f4f', 0, 50, 3, 380, 0.7)}${rect('#281530', w - 7, 58, 6, 390)}
 ${rect('#291936', 0, 171, w, 29)}
 ${repeat(Math.floor(w / 52), (i) => group(2 + i * 52, 174, fill('#833c4e', 'M0 10L10 0H42L48 10L42 20H10Z') + fill('#412341', 'M8 10L24 3L38 10L24 17Z') + dot('#e88f4b', 24, 10, 2)))}
 </g>`
}
export function roofArt(
  surfaces: { id: string; left: number; right: number }[],
) {
  return surfaces.map((s) => blocks(s.id, s.left, s.right - s.left)).join('')
}
