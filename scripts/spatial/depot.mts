// Preserve the original depot drawings. Each plane fills the M49 composition
// at a 900-unit focal length. Distances control how much it moves on a dolly.
import { stationArt as art } from '../body/depot.mts'
import { project, type Lens, type V3 } from '../../src/film/projection'

export type DepotLayer = {
  target: string
  svg: string
  point: V3
  scale: number
  kind: 'plane' | 'floor' | 'chair'
  end?: V3
}

const { layer, rect, line, poly, fade, repeat, at, arc, m, q } = art
const wall = 1278
const groundY = 466
const reference: Lens = {
  position: [483, 209, 0],
  principal: [483, 209],
  focal: 900,
  yaw: 0,
  pitch: 0,
  roll: 0,
  near: 1,
}

function piece(
  target: string,
  kind: DepotLayer['kind'],
  point: V3,
  content: string,
  scale = 1,
  end?: V3,
): DepotLayer {
  const svg = `<g id="${target}" data-motion-units="document" transform="translate(${point[0]} ${point[1]})">${content}</g>`
  return { target, kind, point, scale, svg, ...(end ? { end } : {}) }
}

function plane(id: string, z: number, xml: string, defs = '') {
  return piece(
    id,
    'plane',
    [483, 209, z],
    layer(at(-483, -209, xml), defs),
    z / 900,
  )
}

// The view can reach past both edges of the original 960-pixel artwork.
// Extend the wall behind the pylons, retaining the grille and lights.
function surround() {
  const wing =
    rect(-202, -135, 283, 524, '#242348') +
    rect(-106, -92, 86, 412, '#304069', 9, 4, '#1c2247') +
    repeat(7, (i) => rect(-97, 9 + 37 * i, 68, 9, '#1c2247', 4)) +
    rect(-33, 22, 4, 232, '#5ebbc4', 2)
  return (
    rect(-210, -135, 1380, 137, '#1c2247') +
    repeat(10, (i) => rect(-90 + i * 124, -41, 109, 28, '#34426a', 4)) +
    rect(-206, 371, 1376, 19, '#1c2247') +
    wing +
    '<Group translate="960 0" scale="-1 1">' +
    wing +
    '</Group>'
  )
}

// Project both ends of every seam independently. Local x=0 and x=1000
// match the two anchors. Local y measures the width of each mark.
function mark(
  id: string,
  x: number,
  z: number,
  u: number,
  v: number,
  ink: string,
) {
  return piece(id, 'floor', [x, groundY, z], layer(ink), 1, [u, groundY, v])
}

function tiles() {
  const result: DepotLayer[] = []
  for (let i = -5; i <= 5; i++) {
    const x = 483 + 149 * i
    result.push(
      mark(
        'tile-axis-' + (i + 5),
        x,
        wall,
        x,
        445,
        fade(0.2, line('0 0,1000 0', '#263861', 1.55)) +
          fade(0.14, line('0 2,1000 2', '#afcfe6', 1)),
      ),
    )
  }
  for (const z of [1190, 1050, 910, 770, 630]) {
    result.push(
      mark(
        'tile-row-' + z,
        -440,
        z,
        1400,
        z,
        fade(0.2, line('0 0,1000 0', '#25355f', 1.45)) +
          fade(0.14, line('0 2,1000 2', '#b8dde4', 1)),
      ),
    )
  }
  return result
}

// A recessed landing ring. A few short arcs keep the deck marking attached
// to the floor. Each has two projected anchors and a bend fitted at rest.
function ring() {
  const point = (t: number): V3 => [
    487 + 432 * Math.sin(t),
    groundY,
    975 + 191 * Math.cos(t),
  ]
  return Array.from({ length: 12 }, (_, i) => {
    const angle = ((i + 0.5) * Math.PI) / 6
    const a = point(angle - 0.25),
      b = point(angle + 0.25)
    const {
      point: [x, y],
      scale: s,
    } = project(reference, a)
    const {
      point: [u, v],
      scale: t,
    } = project(reference, b)
    const {
      point: [cx, cy],
    } = project(reference, point(angle))
    const length = Math.hypot(u - x, v - y)
    const rise = ((cy - y) * (u - x) - (cx - x) * (v - y)) / length
    const bend = (4 * rise) / (s + t)
    const along = ((cx - x) * (u - x) + (cy - y) * (v - y)) / (length * length)
    const curve = m(0, 0) + q(2000 * along - 500, bend, 1000, 0)
    const gold = i === 5 || i === 6
    return mark(
      'deck-ring-' + i,
      a[0],
      a[2],
      b[0],
      b[2],
      fade(0.53, arc(curve, '#2f446d', gold ? 7 : 5)) +
        arc(curve, gold ? '#ffc562' : '#b2d5e2', gold ? 3.7 : 2.25),
    )
  })
}

export function depot(): DepotLayer[] {
  const { distant, towers, rail, near } = art.cityRows()
  const sky =
    rect(-256, -220, 1472, 262, '#292654') +
    rect(-256, 361, 1472, 154, '#ffc991') +
    art.starscape(256)
  const floor =
    rect(-216, 386, 1392, 226, 'url(set-floor)') +
    fade(0.13, poly('321 389,630 389,997 624,-50 624', '#f6b8ce')) +
    repeat(8, (i) =>
      fade(
        0.23,
        poly(
          `${30 + i * 123} 390,${74 + i * 123} 390,${35 + i * 137} 420,${-18 + i * 137} 420`,
          '#6dffde',
        ),
      ),
    )
  const crest = repeat(5, (i) =>
    at(
      23 * (i - 2),
      0,
      poly('-7 0,0 -3,7 0,0 3', i === 2 ? '#ffdf98' : '#a9ccdb'),
    ),
  )
  return [
    plane('bay-sky', 50000, sky, art.defs.sky),
    plane('bay-planet', 28500, art.aurelia(), art.defs.planet + art.defs.mask),
    plane('bay-clouds', 9500, art.clouds()),
    plane('bay-shuttle', 6800, art.shuttle()),
    plane('bay-horizon', 5250, distant),
    plane('bay-towers', 3700, towers),
    plane('bay-rail', 2740, rail),
    plane('bay-roofs', 2090, near),
    plane('bay-deck', wall, floor, art.defs.deck),
    plane('bay-window', wall, surround() + art.glare() + art.frame()),
    ...tiles(),
    ...ring(),
    piece('deck-crest', 'floor', [487, groundY, 825], layer(crest)),
    piece(
      'depot-chair',
      'chair',
      [180, groundY, 900],
      layer(at(-180, -groundY, art.stool())),
    ),
  ]
}
