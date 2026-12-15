import type { V3 } from '../../src/film/projection'
import type { StageSet } from '../../src/spatial/set'

// Coordinates in the depot's world space. Front is -Z, floor is Y=466.
export function terminal(): StageSet {
  type Layer = StageSet['layers'][number]
  const layers: Layer[] = []
  const ink = '#201c39',
    ice = '#79ffef',
    blue = '#198897',
    mango = '#ffad48',
    gold = '#ffdf80'
  let layer: Layer
  function start(id: string, hull?: V3[]) {
    layer = { id, hull, surfaces: [] }
    layers.push(layer)
  }
  function face(
    points: V3[],
    fill: string,
    weight = 0,
    opacity = 1,
    effect = false,
    cull = false,
  ) {
    layer.surfaces.push({
      id: layer.id + '-' + layer.surfaces.length,
      points,
      fill,
      ink: weight ? ink : undefined,
      weight: weight || undefined,
      opacity,
      effect,
      cull,
    })
  }
  // Each solid uses two matching octagons. Painted side planes face outward.
  function block(
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    b: number,
    palette: string[],
  ) {
    const ring = (v: number): V3[] => [
      [x + b, v, z],
      [x + w - b, v, z],
      [x + w, v, z + b],
      [x + w, v, z + d - b],
      [x + w - b, v, z + d],
      [x + b, v, z + d],
      [x, v, z + d - b],
      [x, v, z + b],
    ]
    const top = ring(y),
      bottom = ring(y + h)
    start(id, top.concat(bottom))
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      face(
        [top[i]!, top[j]!, bottom[j]!, bottom[i]!],
        palette[i % 2 ? 2 : i === 0 ? 1 : 3]!,
        2.5,
        1,
        false,
        true,
      )
    }
    face(top.slice().reverse(), palette[0]!, 2.5, 1, false, true)
    face(bottom, ink, 2, 1, false, true)
  }
  function front(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    c: string,
    b = 0,
    weight = 0,
    alpha = 1,
    fx = false,
  ) {
    if (!b)
      return face(
        [
          [x, y, z],
          [x + w, y, z],
          [x + w, y + h, z],
          [x, y + h, z],
        ],
        c,
        weight,
        alpha,
        fx,
        true,
      )
    face(
      [
        [x + b, y, z],
        [x + w - b, y, z],
        [x + w, y + b, z],
        [x + w, y + h - b, z],
        [x + w - b, y + h, z],
        [x + b, y + h, z],
        [x, y + h - b, z],
        [x, y + b, z],
      ],
      c,
      weight,
      alpha,
      fx,
      true,
    )
  }
  const dark = ['#536992', '#31365d', '#444e75', '#222442']
  const paint = ['#f9c15a', '#f77b44', '#d9493c', '#993855']
  start('desk-shadow')
  face(
    [
      [540, 466, 565],
      [1090, 466, 565],
      [1100, 466, 861],
      [564, 466, 861],
      [514, 466, 745],
    ],
    ink,
    0,
    0.32,
  )
  block('desk-base', 593, 459, 637, 500, 9, 158, 17, dark)
  block('desk', 581, 371, 623, 540, 89, 185, 24, dark)
  front(597, 436, 623, 430, 24, ink)
  front(615, 444, 623, 260, 4, blue)
  front(621, 444, 623, 69, 4, ice, 1, 0, 1, true)
  for (let i = 0; i < 5; i++) front(713 + i * 13, 444, 623, 8, 4, mango)
  front(612, 388, 623, 388, 41, '#23213e', 7, 2)
  for (let i = 0; i < 14; i++)
    front(626 + i * 12, 396, 623, 6, 23, '#434b70', 2)
  block('worktop', 551, 345, 594, 592, 32, 230, 26, paint)
  front(575, 351, 594, 440, 4, gold)
  front(602, 360, 594, 206, 11, ink, 4)
  for (let i = 0; i < 6; i++)
    front(611 + i * 31, 363, 594, 22, 4, i < 3 ? ice : blue, 1, 0, 1, true)
  const pad = (
    x: number,
    z: number,
    w: number,
    d: number,
    b: number,
    c: string,
    t = 0,
    alpha = 1,
    fx = false,
  ) => {
    face(
      [
        [x + b, 345, z],
        [x + w - b, 345, z],
        [x + w, 345, z + b],
        [x + w, 345, z + d - b],
        [x + w - b, 345, z + d],
        [x + b, 345, z + d],
        [x, 345, z + d - b],
        [x, 345, z + b],
      ],
      c,
      t,
      alpha,
      fx,
    )
  }
  pad(565, 609, 244, 196, 24, '#854356', 3)
  pad(574, 618, 226, 178, 21, '#26506a', 2)
  pad(581, 625, 212, 164, 18, ice, 0, 1, true)
  pad(587, 631, 200, 152, 16, '#177a88')
  // Luminous winged envelope inlaid under the glass.
  const mark = (p: number[][], c: string, t = 0) =>
    face(
      p.map(([x, z]) => [x!, 345, z!] as V3),
      c,
      t,
      1,
      true,
    )
  for (let i = 0; i < 3; i++) {
    pad(604 + i * 7, 725 - i * 18, 34 - i * 7, 9, 3, ice)
    pad(734, 725 - i * 18, 34 - i * 7, 9, 3, ice)
  }
  pad(650, 669, 76, 80, 6, ice, 3, 1, true)
  mark(
    [
      [650, 744],
      [688, 698],
      [726, 744],
      [726, 749],
      [650, 749],
    ],
    '#42c5c3',
    2,
  )
  for (let i = 0; i < 6; i++) pad(831 + i * 24, 635, 12, 133, 4, '#c15b3f')
  face(
    [
      [591, 345, 625],
      [609, 345, 625],
      [700, 345, 789],
      [682, 345, 789],
    ],
    '#eafffe',
    0,
    0.22,
    true,
  )
  // A raised parcel reader and five status lamps at the far end.
  block('reader', 787, 291, 647, 237, 53, 122, 10, dark)
  front(805, 301, 647, 127, 30, ink, 4)
  for (let i = 0; i < 5; i++)
    front(812 + i * 22, 310, 647, 14, 11, i < 2 ? ice : mango, 2, 0, 1, true)
  block('reader-cap', 781, 280, 639, 250, 14, 135, 14, [
    '#71d9ce',
    blue,
    '#237084',
    '#144563',
  ])
  block('gate', 119, -40, 568, 58, 540, 100, 9, dark)
  front(137, -20, 568, 20, 491, ink)
  front(143, -20, 568, 7, 452, ice, 0, 0, 1, true)
  for (const y of [68, 308, 425]) {
    block('brace-' + y, 106, y, 555, 84, 29, 129, 10, paint)
    front(122, y + 7, 555, 52, 15, ink, 3)
    for (let i = 0; i < 3; i++)
      front(130 + i * 12, y + 11, 555, 7, 7, i ? blue : ice)
  }
  return { version: 1, id: 'terminal', layers }
}
