// Ember, a lookout at the polar relay. All coordinates use the 1280 × 720 camera.
import { eyeDrawings } from '../../../src/characters/eye-drawings'
const ink = '#171632',
  cream = '#fff0b5'
const path = (d: string, c: string, s = 'none', w = 0) =>
  `<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const line = (d: string, c: string, w: number) => path(d, 'none', c, w)
const group = (id: string, art: string, show = true) => `<g id="${id}" opacity="${show ? 1 : 0}">${art}</g>`
const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
const at = (x: number, y: number, art: string, angle = 0, scale = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`
const dot = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const star = (x: number, y: number, r: number, c: string) =>
  at(x, y, path('M0 -14Q1 -1 10 0Q1 1 0 14Q-1 1 -10 0Q-1 -1 0 -14', c), 0, r)
const defs =
  `<defs>` +
  [
    ['sky', '#142350', '#447fa2', '#ffa471'],
    ['fur', '#ffc966', '#f67a32', '#d33c32'],
    ['collar', '#fb6550', '#cf2741', '#731c43'],
    ['brass', '#fffba8', '#feb443', '#a74127'],
    ['jaw', '#fff9d0', '#ffe3a0', '#e59265'],
    ['iris', '#0b3157', '#16b09e', '#acffe7'],
  ]
    .map(
      ([id, a, b, c]) =>
        `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`,
    )
    .join('') +
  '</defs>'
const background =
  `<rect width="1280" height="720" fill="url(#sky)"/>` +
  dot(1020, 226, 190, '#609ab2') +
  dot(1020, 226, 166, '#fbe1a3') +
  dot(1020, 226, 149, '#fff3ca') +
  many(96, (i) => dot((i * 347 + 31) % 1280, (i * i * 43 + 35) % 390, 0.6 + (i % 4) * 0.4, '#c0edec')) +
  group(
    'starlight',
    [
      [218, 125],
      [105, 312],
      [803, 91],
      [1235, 180],
      [896, 267],
      [326, 312],
    ]
      .map(([x, y]) => star(x!, y!, 1, cream))
      .join(''),
  ) +
  path('M0 296L300 255L317 281L666 289L0 347M878 258L1125 250L1156 237L1280 231L1280 278Z', '#96c3c4') +
  path('M0 441L155 301L243 370L482 262L890 444L1065 367L1126 392L1232 306L1280 341V720H0Z', '#547295') +
  path('M0 443L155 301L72 405L129 375L82 450ZM1098 420L1232 306L1191 385L1240 359L1221 409Z', '#bbdecc') +
  path('M0 533L181 401L369 555L597 412L805 516L966 375L1126 534L1280 403V720H0Z', '#2d416e') +
  path('M0 625Q345 412 672 580T1280 474V720H0Z', '#13234a') +
  many(59, (i) => {
    const x = i * 23,
      y = 547 + ((i * 37) % 65) + Math.round(44 * Math.sin(i * 0.31))
    return at(x, y, path('M0 -99L-18 -39L-9 -43L-35 7L-22 3L-43 70H43L22 3L35 7L9 -43L18 -39Z', '#12224a'))
  }) +
  path('M0 631L1280 605V657L0 689Z', '#0e1533') +
  line('M0 637L1280 611', '#54809c', 5) +
  at(
    1082,
    416,
    path('M-28 0L-56 267H56L28 0Z', '#12234b') +
      path('M-15 10L-22 154L1 144L5 15Z', '#476387') +
      path('M-36 -4H36V-71H-36Z', '#ffbc47', ink, 9) +
      path('M-56 -71L0 -109L56 -71Z', ink) +
      line('M0 -98V-135', ink, 7) +
      line('M0 -66V-7', cream, 18) +
      line('M-48 -4H48', ink, 14),
  )
const coat =
  path('M163 734Q174 538 440 498L725 499Q957 536 1003 743', 'url(#sky)', ink, 13) +
  path('M261 733Q284 601 376 557L765 533Q887 572 896 740Z', '#1e2852', ink, 11) +
  path('M266 723L308 640L338 614L377 720ZM768 732L821 615L875 658L897 737Z', '#347f91') +
  path(
    'M318 530Q296 441 427 441H755Q915 453 842 574Q809 677 529 682Q329 666 318 530Z',
    'url(#collar)',
    ink,
    12,
  ) +
  path('M337 498Q567 571 825 471Q870 608 516 615Q419 589 355 571Z', '#9b233d') +
  path('M355 574Q583 630 790 553Q613 674 355 574Z', '#ff8350') +
  line('M333 533Q336 607 479 645M750 637Q825 603 836 541', '#ffc269', 7) +
  at(
    606,
    650,
    dot(0, 0, 57, ink) +
      dot(0, 0, 47, 'url(#brass)') +
      dot(0, 0, 35, '#102049') +
      path('M0 -31L10 -9L28 0L10 8L0 29L-10 8L-28 0L-10 -9Z', cream) +
      dot(0, 0, 8, '#1ad3b3'),
    18,
  )

function ear(x: number, y: number, angle: number, scale: number) {
  return at(
    x,
    y,
    path('M-93 88Q-113 -3 -68 -169Q49 -127 102 52Z', 'url(#fur)', ink, 11) +
      path('M-101 20Q-97 -64 -68 -163Q-9 -145 31 -92L-18 -103L-31 -75L-64 -99Z', ink) +
      path('M-74 20Q-73 -88 -52 -108Q32 -45 39 47Z', '#792640') +
      path('M-61 32L-59 -35L-42 -10L-18 -59L12 33Z', '#e75b42') +
      line('M-92 -50L-75 -115', '#ffc958', 6),
    angle,
    scale,
  )
}
// The muzzle, chin and ears move by different amounts in the five turn drawings.
export const poses = [
  { nose: 585, tip: 790, near: 467, far: 699, ear: 0 },
  { nose: 650, tip: 807, near: 510, far: 737, ear: 16 },
  { nose: 717, tip: 831, near: 571, far: 769, ear: 37 },
  { nose: 794, tip: 864, near: 624, far: 786, ear: 65 },
  { nose: 852, tip: 904, near: 665, far: 786, ear: 88 },
]
const names = ['front', 'lead', 'three-quarter', 'passing', 'profile']
export const headIds = names.map((n) => 'head-' + n),
  hairIds = names.map((n) => 'hair-' + n)
function head(i: number) {
  const { nose: x, tip: r, ear: e } = poses[i]!
  const chin = 585 + Math.round(e * 1.16)
  const right =
    i < 3
      ? `Q${r + 13} 247 ${r + 31} 295L${r + 11} 290L${r + 60} 369L${r + 13} 365L${r + 40} 408`
      : `Q${r - 101} 286 ${r - 95} 328L${r - 8} 396L${r - 23} 436`
  const cheek = i < 3 ? r + 40 : r - 23
  return (
    ear(732 - e, 221, 38 - i * 2, 1 - i * 0.08) +
    ear(429 + e * 0.22, 216, -13 - i * 3, 1.02) +
    path(
      `M325 360Q343 155 550 154Q${r - 95} 134 ${r - 56} 228${right}Q${r - 22} 507 ${chin} 549Q391 522 311 438L343 434L283 383L326 381L296 333Z`,
      'url(#fur)',
      ink,
      12,
    ) +
    path(
      `M322 407Q378 358 ${x - 127} 403Q${x - 67} 434 ${x - (i >= 3 ? 48 : 0)} ${i >= 3 ? 382 : 352}Q${x + 27} 412 ${cheek - 16} 409Q${r - 25} 503 ${chin} 542Q388 507 326 445L361 439Z`,
      'url(#jaw)',
    ) +
    path(
      `M${x - 59} 397Q${x - 1} 362 ${x + 43} 396Q${x + 34} 431 ${x - 3} 434Q${x - 36} 429 ${x - 59} 397Z`,
      ink,
    ) +
    line(`M${x - 33} 397q15 -8 36 -4`, '#a66578', 7) +
    line(`M${x - 4} 431Q${x - 34} 475 ${x - 88} 451`, '#6d2d37', 7) +
    (i < 3 ? line(`M${x - 4} 431q23 31 ${62 - i * 17} 18`, '#6d2d37', 7) : '') +
    line(`M${x - 105} 422l6 1M${x - 88} 435l4 1M${x - 68} 417l7 1`, '#be6347', 6) +
    line('M386 402L280 379M397 417L292 449', '#702a39', 5) +
    (i < 2 ? line('M764 398L865 367M756 418L866 431', '#702a39', 5) : '') +
    at(
      325 + e * 0.76,
      318,
      dot(0, 0, 61, ink) +
        dot(0, 0, 51, 'url(#brass)') +
        dot(0, 0, 40, '#303b64') +
        path('M-27 -3L0 -25L27 -3L0 20Z', '#6fdacf') +
        path('M-20 6L0 22L20 6L0 33Z', cream),
      -12,
    )
  )
}
function fringe(i: number, lift = 0) {
  const a = poses[i]!.near - 465
  return at(
    a * 0.57,
    -lift * 0.72,
    path(
      'M371 275Q369 151 524 142L481 99L531 106L522 77Q648 102 700 192L738 255L666 218Q672 263 622 302L627 242Q565 196 520 227Q460 220 371 275Z',
      '#53203d',
      ink,
      10,
    ) +
      path(
        'M394 245Q430 162 566 151L512 117Q608 116 671 199Q605 157 573 186L604 202Q490 180 394 245Z',
        '#b83938',
      ) +
      path('M452 190Q539 152 596 165Q488 182 454 206Z', '#ff8941') +
      line('M630 201Q666 229 643 263', '#fb7040', 6),
    -lift / 4,
  )
}
function socket(id: string, x: number, mirror: number) {
  const targets = ['open', 'half', 'closed'].map((s) => id + '-' + s)
  const drawing = (index: number) => {
    const target = targets[index]!,
      inside = target + '-inside',
      pupil = target + '-pupil'
    const closed = 'M-70 3Q-3 42 73 6'
    const top = index === 0 ? 'M-70 -8Q-11 -66 72 -12' : 'M-70 0Q-6 -8 72 3'
    const outline = top + 'Q18 66 -70 ' + (index === 0 ? '-8' : '0') + 'Z'
    const tr = ` transform="translate(${x} 330) scale(${mirror} 1)"`
    if (index === 2)
      return group(
        target,
        `<path${tr} d="${closed}" stroke="${ink}" stroke-linecap="round" stroke-width="12" fill="none"/>`,
        false,
      )
    const clip = target + '-opening'
    return group(
      target,
      `<defs><clipPath id="${clip}"><path${tr} d="${outline}"/></clipPath></defs>` +
        `<g id="${inside}" clip-path="url(#${clip})">` +
        path(`M${x - 83} 258h166v144h-166Z`, '#fff8d8') +
        `<g id="${pupil}" data-motion-units="document">` +
        at(
          x,
          330,
          dot(0, 0, 42, 'url(#iris)') +
            dot(0, 0, 25, ink) +
            dot(12, -15, 10, '#ffffff') +
            dot(-17, 11, 4, '#7effed'),
        ) +
        '</g></g>' +
        `<path${tr} d="${outline}" stroke="${ink}" stroke-width="7" fill="none"/><path${tr} d="${top}" stroke="${ink}" stroke-linecap="round" stroke-width="13" fill="none"/>`,
      index === 0,
    )
  }
  const rig = eyeDrawings.parse({
    poses: targets.map((target, i) => ({
      target,
      closure: i / 2,
      ...(i === 2 ? {} : { pupil: target + '-pupil', interior: target + '-inside' }),
    })),
  })
  return {
    rig,
    targets,
    svg:
      `<g id="${id}-orbit" data-motion-units="document">` +
      at(x, 330, path('M-70 -46Q-39 -90 52 -53Q-30 -68 -70 -39Z', '#592038')) +
      `<g id="${id}">` +
      many(3, drawing) +
      '</g></g>',
  }
}
export const near = socket('near', 467, 1),
  far = socket('far', 699, -1)
const body = group(
  'head',
  many(5, (i) => group(headIds[i]!, head(i), !i)),
)
const hair = group(
  'fringe',
  many(5, (i) => group(hairIds[i]!, fringe(i), !i)) + group('hair-flick', fringe(4, 19), false),
)
const accent = group(
  'accent',
  group(
    'ping',
    path('M920 260L984 184L1007 219ZM931 285L1033 264L1028 305ZM910 242L930 163L963 170Z', '#ffdc54', ink, 6),
    false,
  ),
)
export const artwork =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">` +
  defs +
  background +
  coat +
  `<g id="skull" data-motion-units="document">` +
  body +
  near.svg +
  far.svg +
  hair +
  '</g>' +
  accent +
  '</svg>'

// Shared palette and set for the return to the relay.
export { defs, background, coat, path, line, at, dot, ear, fringe, group, many, ink, cream }
