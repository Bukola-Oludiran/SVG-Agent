import { boards } from './boards.mjs'
import { action, courier, owl, lamp } from './cast.mjs'
import { horizon, shore, tower, boats, weather } from './coast.mjs'
import {
  g,
  dot,
  path,
  rect,
  line,
  ink,
  ochre,
  cream,
  Timing,
  ramp,
} from './ink.mjs'
import { validateEntry, type Artwork } from '../../src/project/catalog'
import { compileDelivery, fingerprint } from '../../src/film/delivery/plan'

const cameras = [
  [480, 270, 1, 491, 262, 1.12],
  [480, 261, 1.12, 480, 231, 1.7],
  [292, 229, 2.7, 321, 269, 2.02],
  [353, 302, 1.42, 606, 304, 1.4],
  [200, 400, 2.62, 584, 407, 2.5],
  [417, 300, 1.45, 480, 270, 1],
  [514, 265, 1.07, 478, 244, 1.15],
  [458, 244, 1.22, 474, 253, 1.48],
  [463, 276, 2.68, 483, 251, 2.48],
  [468, 237, 1.5, 480, 270, 1],
  [480, 270, 1, 538, 241, 1.14],
  [323, 261, 2, 350, 221, 2.3],
  [480, 265, 1.17, 466, 244, 1.58],
  [380, 270, 1.29, 552, 261, 1.26],
  [480, 270, 1, 480, 270, 1],
  [371, 276, 1.3, 589, 253, 1.32],
  [437, 268, 1.23, 488, 271, 1.34],
  [546, 303, 2.78, 524, 255, 1.28],
  [506, 285, 1.28, 480, 270, 1],
  [389, 274, 1.85, 480, 270, 1],
]
function lens(i: number, n: number) {
  const [x, y, z, u, v, w] = cameras[i]!
  return [
    { frame: 0, x: x! * 2, y: y! * 2, scale: z! },
    { frame: n - 1, x: u! * 2, y: v! * 2, scale: w!, ease: 'sine.inOut' },
  ]
}
export function draw(i: number, revised: boolean) {
  const [id, a, b] = boards[i]!,
    n = (b - a) * 24,
    t = new Timing(i, n, a * 24, revised)
  const rig = action(t)
  const sky = horizon(t)
  const beacon = [0, 1, 2, 14, 15, 18, 19].includes(i) ? tower(t) : ''
  const ships = i >= 18 ? boats(t) : ''
  const stage = shore(t)
  const cup =
    i === 16 || i === 17
      ? path('M504 416L537 368L520 345H600L583 368L616 416Z', ink) +
        rect(513, 349, 94, 9, ochre) +
        rect(531, 365, 58, 6, '#dc5943') +
        line('M542 406L557 378H565L583 406', ochre, 6)
      : ''
  const characters = courier(t, rig) + lamp(t, rig) + owl(t, rig)
  const air = weather(t)
  let fx = ''
  if (i === 17) {
    t.opacity('ignite', (f) => ramp(f, 101, 144))
    fx = g(
      'ignite',
      dot(560, 329, 393, 'url(#glow)') +
        dot(560, 329, 84, 'url(#glow)') +
        dot(560, 329, 17, cream),
    )
  }
  if (i === 0 || i === 19) {
    t.opacity(
      'black',
      (f) => (i === 0 ? 1 - ramp(f, 0, 45) : ramp(f, n - 78, n - 3)),
      1,
    )
    fx += g('black', rect(0, 0, 960, 540, '#060c19'))
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">${sky}${beacon}${ships}${stage}${cup}${characters}${air}${fx}</svg>`
  const keys = t.tracks
  const art = validateEntry({
    id,
    kind: 'svg',
    version: revised && i < 18 && i !== 11 && i !== 1 ? 2 : 1,
    role: 'short film',
    style: 'illustrated',
    tags: ['the-last-wick'],
    controls: [],
    provenance: 'Original art made for The Last Wick',
    reuse: 'Included for this production and editable project',
    bounds: { x: 0, y: 0, width: 960, height: 540 },
    anchors: [],
    rig: [...new Set(keys.map((k) => k.target))],
    palette: svg.includes('id="glass"')
      ? [{ target: 'glass', slot: 'lantern' }]
      : [],
    source: svg,
  })
  if (art.kind !== 'svg') throw Error('Expected art')
  return {
    art,
    scene: {
      id,
      pin: { id, version: art.version, hash: fingerprint(art) },
      motion: { version: 1, previewDuration: n / 24, tracks: keys },
    },
    shot: { id, scene: id, durationFrames: n, camera: lens(i, n) },
  }
}
export function picture(revised: boolean, stems: unknown[] = []) {
  const assets = new Map<string, Artwork>()
  const parts = boards.map((_, i) => draw(i, revised))
  for (const { art, scene } of parts) assets.set(scene.pin.hash, art)
  const reels = [0, 3, 6, 10, 14, 17].map((first, i) => ({
    id: 'reel' + (i + 1),
    shots: parts.slice(first, [3, 6, 10, 14, 17, 20][i]).map((p) => p.shot),
  }))
  return compileDelivery(
    {
      version: 1,
      id: 'the-last-wick',
      title: 'The Last Wick',
      width: 1920,
      height: 1080,
      fps: 24,
      background: '#060c19',
      history: 0,
      chunkFrames: 120,
      scenes: parts.map((p) => p.scene),
      reels,
      stems,
    },
    assets,
  )
}
