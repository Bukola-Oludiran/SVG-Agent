// Northwind. A fixed camera holds the wrist and the pennant halyard in view.
import { M, L, Z, type Point } from '../../../src/illustration/art'
export type Study = 'sleeve' | 'pennant'
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')
const polar = (i: number, n: number, r: number): Point => [
  Math.sin((2 * Math.PI * i) / n) * r,
  Math.cos((2 * Math.PI * i) / n) * r,
]
export function embroidery(study: Study) {
  const cloth = study === 'sleeve' ? '#273868' : '#087178'
  const deep = study === 'sleeve' ? '#121d45' : '#073958'
  const gold = '#ffbc50',
    cream = '#fff0ac',
    hot = '#fb6137'
  const parts: { id: string; color: string; ring: Point[] }[] = []
  function mark(id: string, color: string, ring: Point[]) {
    parts.push({ id, color, ring })
  }
  function band(name: string, v: number, w: number, color: string) {
    mark(name, color, [
      [0, v],
      [1, v],
      [1, v + w],
      [0, v + w],
    ])
  }
  mark('ground', cloth, [
    [0, -1],
    [1, -1],
    [1, 1],
    [0, 1],
  ])
  band('shade', -0.999, 0.41, deep)
  band('welt', 0.805, 0.195, deep)
  band('edge', 0.942, 0.058, hot)
  band('seam', 0.675, 0.027, gold)
  band('under', -0.83, 0.044, gold)
  band('braid', -0.73, 0.017, cream)
  band('sunlit', 0.91, 0.014, cream)
  for (let i = 0; i < 20; i++) {
    const x = i / 20
    mark('zig-' + i, gold, [
      [x, -0.846],
      [x + 0.025, -0.956],
      [x + 0.05, -0.846],
      [x + 0.025, -0.908],
    ])
  }
  const cx = study === 'sleeve' ? 0.522 : 0.49
  const aspect = study === 'sleeve' ? 0.206 : 0.157
  function local(p: Point): Point {
    return [cx + aspect * p[0], p[1] - 0.024]
  }
  function disc(id: string, r: number, c: string, n = 60) {
    mark(
      id,
      c,
      Array.from({ length: n }, (_, i) => local(polar(i, n, r))),
    )
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.32 - i * 0.24,
        x = 0.68 - i * 0.057
      mark(
        'wing-' + sign + '-' + i,
        i === 0 ? gold : '#f68239',
        [
          [x, y],
          [1.82 - i * 0.24, y + 0.18],
          [1.48 - i * 0.21, y - 0.066],
          [x + 0.03, y - 0.163],
        ].map(([a, b]) => local([sign * a!, b!])),
      )
    }
    for (let i = 0; i < 2; i++) {
      const x = sign * (1.23 + i * 0.37),
        y = -0.32 - 0.1 * i
      mark(
        'spark-' + sign + '-' + i,
        cream,
        Array.from({ length: 8 }, (_, j) => {
          const [a, b] = polar(j, 8, j % 2 ? 0.029 : 0.115)
          return local([x + a, y + b])
        }),
      )
    }
  }
  disc('outer', 0.796, deep)
  disc('brass', 0.735, gold)
  disc('dial', 0.69, deep)
  disc('inset', 0.536, hot)
  disc('core', 0.467, deep)
  for (let i = 0; i < 16; i++) {
    mark(
      'tick-' + i,
      cream,
      [polar(i, 16, 0.661), polar(i + 0.18, 16, 0.59), polar(i, 16, 0.558), polar(i - 0.18, 16, 0.59)].map(
        local,
      ),
    )
  }
  mark(
    'north-star',
    cream,
    Array.from({ length: 16 }, (_, i) => local(polar(i, 16, i % 2 ? 0.214 : i % 4 ? 0.44 : 0.85))),
  )
  for (let i = 0; i < 4; i++)
    mark('facet-' + i, gold, [local([0, 0]), local(polar(i, 4, 0.85)), local(polar(i * 4 + 1, 16, 0.214))])
  disc('pivot', 0.164, deep, 24)
  disc('gem', 0.105, '#64e7ce', 12)
  for (const x of [0, 0.907]) {
    const width = x === 0 ? 0.04 : 0.093
    mark('binding-' + x, deep, [
      [x, -1],
      [x + width, -1],
      [x + width, 1],
      [x, 1],
    ])
    for (const offset of [0.01, 0.03]) {
      const a = x + offset
      mark('stitch-' + a, gold, [
        [a, -1],
        [a + 0.007, -1],
        [a + 0.007, 1],
        [a, 1],
      ])
    }
  }
  // Give the contour follower the same sampled borders as the patch binder.
  return parts.map(({ ring, ...part }) => {
    const points = ring.flatMap(([x, y], i) => {
      const [u, v] = ring[(i + 1) % ring.length]!
      const count = Math.max(1, Math.ceil(Math.hypot(36 * (u - x), 6 * (v - y))))
      return Array.from({ length: count }, (_, j): Point => [
        x + ((u - x) * j) / count,
        y + ((v - y) * j) / count,
      ])
    })
    return { ...part, ring: points, commands: [M(...points[0]!), ...points.slice(1).map((p) => L(...p)), Z] }
  })
}
export const path = (d: string, c: string, s = 'none', w = 0) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + s + '" stroke-width="' + w + '" stroke-linejoin="round"/>'
export function scenery(study: Study, time: number) {
  const sleeve = study === 'sleeve',
    pole = sleeve ? 1590 : 292
  const navy = '#101831'
  const stars = repeat(48, (i) => {
    const x = ((i * 619 + 27 + 505 * time) % 2020) - 50,
      y = ((i * 389 + 32) % 994) + Math.round(22 * Math.sin((time * Math.PI) / 2 + i))
    return (
      '<path d="M' +
      x +
      ' ' +
      y +
      'l' +
      ((i % 4) * 3 + 3) +
      ' -2" stroke="#fff9cf" stroke-width="' +
      ((i % 3) + 1) +
      '" opacity=".7"/>'
    )
  })
  const defs =
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#515186"/><stop offset=".4" stop-color="#fa8a73"/><stop offset=".68" stop-color="#ffda84"/><stop offset="1" stop-color="#cd5556"/></linearGradient><linearGradient id="brass"><stop stop-color="#652736"/><stop offset=".3" stop-color="#e57231"/><stop offset=".54" stop-color="#ffde73"/><stop offset=".67" stop-color="#fa9933"/><stop offset="1" stop-color="#8c3434"/></linearGradient></defs>'
  const bg =
    defs +
    '<rect width="1920" height="1080" fill="url(#sky)"/>' +
    '<circle cx="1465" cy="359" r="268" fill="#ffe47e" opacity=".21"/><circle cx="1465" cy="359" r="212" fill="#fff3ae"/>' +
    path(
      'M0 226L280 211L338 184L795 176L754 191L1015 199L0 273M1187 323L1493 310L1532 291L1920 270V330Z',
      '#ffd097',
    ) +
    path(
      'M0 491L178 335L304 473L501 299L546 371L601 379L867 655L1133 472L1202 496L1426 385L1563 533L1706 476L1920 631V1080H0Z',
      '#c95861',
    ) +
    path(
      'M0 768L351 428L523 624L591 593L931 844L1063 700L1151 721L1379 536L1487 661L1801 366L1920 462V1080H0Z',
      '#713c64',
    ) +
    path(
      'M1379 536L1335 630L1372 605L1425 654L1465 635ZM1801 366L1631 617L1734 536L1778 550L1815 487L1910 511Z',
      '#f49066',
    ) +
    path('M0 640L192 739L303 704L571 903L720 803L973 945L1390 702L1533 842L1920 520V1080H0Z', '#37305a') +
    path('M0 801Q371 961 716 977L1014 1041L1312 908L1550 920L1920 700V1080H0Z', navy) +
    repeat(64, (i) => {
      const x = i * 32,
        y = 850 + Math.round(210 * Math.sin(x / 615)) - (i % 5) * 17
      return path('M' + x + ' ' + y + 'l-28 85h13l-30 63h20l-38 92h117l-35 -92h17l-27 -63h14Z', navy)
    }) +
    '<g transform="translate(' +
    pole +
    ' 0)">' +
    path('M-36 ' + (sleeve ? -10 : 132) + 'h72V1090h-72Z', 'url(#brass)', navy, 10) +
    (sleeve
      ? ''
      : path('M0 15L56 94L0 175L-56 94Z', '#ffca57', navy, 9) +
        path('M0 40L25 95L0 135L-24 94Z', '#ec5934')) +
    repeat(4, (i) => path('M-51 ' + (173 + i * 243) + 'h102v39h-102Z', 'url(#brass)', navy, 7)) +
    '</g>'
  const glove =
    path(
      'M1234 350Q1338 353 1389 299Q1490 212 1554 253L1686 304L1679 697Q1626 802 1494 798L1193 754Z',
      '#33254a',
      navy,
      16,
    ) +
    repeat(
      4,
      (i) =>
        '<g transform="translate(' +
        (1610 + Math.round(20 * Math.sin(i))) +
        ' ' +
        (294 + i * 112) +
        ') rotate(' +
        (6 - i * 4) +
        ')">' +
        path(
          'M-92 9Q13 -26 88 -7Q142 0 140 40L129 76Q125 104 78 103L-100 97Q-137 92 -139 56Q-139 25 -92 9Z',
          '#523651',
          navy,
          13,
        ) +
        path('M-95 15Q28 -14 114 8L128 34L92 25L-119 46Z', '#b85b50') +
        path('M-34 12L-29 92M57 0L63 93', 'none', '#281f3a', 8) +
        path('M-29 12L-24 77M62 8L68 72', 'none', '#f79c51', 4) +
        '</g>',
    ) +
    path(
      'M1330 423Q1389 294 1575 294Q1637 318 1597 378Q1551 406 1514 419Q1491 534 1385 581',
      '#754252',
      navy,
      16,
    ) +
    path('M1356 409Q1411 314 1572 307Q1480 341 1450 389Z', '#df7450') +
    path('M1487 320Q1537 347 1533 403', 'none', navy, 9) +
    path('M1175 323L1333 326Q1406 494 1324 789L1163 791Z', '#182441', navy, 16) +
    path('M1282 332Q1346 501 1273 787L1310 785Q1387 479 1323 335Z', 'url(#brass)') +
    '<circle cx="1277" cy="566" r="41" fill="#ffbe47" stroke="' +
    navy +
    '" stroke-width="10"/><circle cx="1277" cy="566" r="22" fill="#32c9be"/>'
  return { bg: bg + (sleeve ? glove : ''), fg: stars }
}
