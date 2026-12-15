import { readFileSync } from 'node:fs'
import { parseFilm, type FilmProject } from '../../src/film/core'
import {
  emptyMotion,
  parseProject,
  sampleKeys,
  type PropertyTrack,
  type StudioProject,
} from '../../src/motion/core'
import { inspectReach, bakeReach } from '../../src/motion/ik'
import type { Point } from '../../src/motion/spaces'

export const fixtures = new URL(
  '../../examples/performance/phase-7/',
  import.meta.url,
)
const read = (s: string) =>
  readFileSync(new URL('switch/' + s, fixtures), 'utf8')
export function control() {
  const source = read('rest.svg')
  const { shot, tracks } = JSON.parse(read('tracks.json'))
  const bridge = parseProject({
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: { ...emptyMotion(), previewDuration: 21, tracks },
  })
  return parseFilm({
    version: 1,
    id: 'switch',
    title: 'Three presses',
    width: 1920,
    height: 1080,
    background: '#273555',
    fps: 24,
    projects: { bridge },
    shots: [shot],
  })
}
export const group = (id: string, b: string) =>
  `<g id="${id}" data-motion-units="document">${b}</g>`
export function artwork(p: StudioProject) {
  if (p.asset.kind !== 'svg') throw Error('Expected SVG')
  return p.asset.source
}
export function replaceArt(p: StudioProject, s: string) {
  p.source = { kind: 'svg', text: s }
  if (p.asset.kind !== 'svg') throw Error('Expected SVG')
  p.asset.source = s
}

export const root: Point = [464, 812],
  joint: Point = [527, 936],
  wrist: Point = [770, 835],
  knuckle: Point = [974, 808]
// At t=.72 on the quadratic fingertip edge. The independent contact mark
// is on the button face, not its topmost outline.
export const pad: Point = [994.3376, 881.0032],
  mark: Point = [994.3376, 882.0032]
export const lows = [468, 473, 481]
export const contacts = [467, 468, 469, 472, 473, 474, 478, 479, 480, 481, 482]
export function channel(
  p: StudioProject,
  name: string,
  property: PropertyTrack['property'],
) {
  const t = p.motion.tracks.find(
    (t) => t.target === name && t.property === property,
  )
  if (!t) throw Error('Missing ' + name + '.' + property)
  return t
}
export function keyTrack(
  target: string,
  property: PropertyTrack['property'],
  values: number[][],
  point?: Point,
): PropertyTrack {
  return {
    id: target + '-' + property,
    target,
    property,
    keys: values.map(([f, v]) => ({
      time: f! / 24,
      value: v!,
      ease: 'sine.inOut',
    })),
    ...(point
      ? {
          pivot: { kind: 'point', space: 'document', x: point[0], y: point[1] },
        }
      : {}),
  }
}
function split(svg: string) {
  const rest = read('rest.svg').match(/<g id="reach".*?<\/g>/)![0]
  if (!svg.includes(rest))
    throw Error('Source arm changed. Check drawing and pivots.')
  const paths = rest.match(/<path .*?<\/path>/g)!
  // Retain the exact outer Beziers. No stroke across the elbow or finger hinge.
  const patch = (d: string, c: string, w: number) =>
    `<path d="${d}" fill="${c}" stroke="#101333" stroke-width="${w}"/>`
  const upper = patch(
    'M529 1010Q454 1023 412 892L426 782Q447 744 506 784L562 872',
    '#da472e',
    8,
  )
  // A fan of overlapping cloth wedges keeps the outside seam continuous.
  // They coincide in the rest drawing and open only as the elbow bends.
  const wedges = Array.from({ length: 12 }, (_, i) =>
    group(
      'fold' + i,
      '<path d="M520 939L521 1009L529 1010L535 1007L531 939Z" fill="#da472e"/><path d="M521 1009L529 1010" fill="none" stroke="#101333" stroke-width="8"/>',
    ),
  ).join('')
  const overlap = '<ellipse cx="532" cy="941" rx="38" ry="47" fill="#da472e"/>'
  const fore = patch('M562 872L770 793L803 868L529 1010', '#da472e', 8)
  const palm = patch(
    'M963 833L940 823L952 848Q957 875 921 871Q916 893 887 877Q872 901 848 885L807 871L791 877L766 790Q829 745 876 752Q952 750 990 793',
    '#c77650',
    6,
  )
  const finger =
    patch('M990 793L1013 859Q1013 884 977 882L963 833', '#c77650', 6) +
    paths[4]!.replace(/M838.*?M965/, 'M965')
  const bridge = '<ellipse cx="976" cy="812" rx="12" ry="13" fill="#c77650"/>'
  const hand = group(
    'palm',
    palm +
      paths[4]!.replace('M965 853L1008 847', '') +
      paths[5] +
      bridge +
      group('finger', finger),
  )
  return svg.replace(
    rest,
    group(
      'reach',
      group(
        'sleeve',
        wedges +
          upper +
          overlap +
          group('forearm', fore + paths[1] + paths[2] + hand),
      ),
    ),
  )
}
function turn(p: Point, o: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180,
    x = p[0] - o[0],
    y = p[1] - o[1]
  return [
    o[0] + x * Math.cos(a) - y * Math.sin(a),
    o[1] + x * Math.sin(a) + y * Math.cos(a),
  ]
}
// x, y are independent fingertip goals. Only declared contact frames
// follow the animated prop. The wrist leads and the index straightens.
const chart = [
  [459, 703, 1166, 34, 6],
  [460, 730, 1101, 29, 3],
  [461, 781, 1008, 21, 0],
  [462, 846, 913, 12, -2],
  [463, 907, 826, 2, -4],
  [464, 959, 785, -9, -5],
  [465, 985, 796, -8, -4],
  [466, 994, 844, -4, -2],
  [467, 0, 0, 0, 0],
  [468, 0, 0, 2, 2],
  [469, 0, 0, 1, 1],
  [470, 994, 871, 0, -2],
  [471, 994, 858, -2, -3],
  [472, 0, 0, 0, 0],
  [473, 0, 0, 2, 2],
  [474, 0, 0, 1, 1],
  [475, 995, 855, -2, -2],
  [476, 996, 835, -4, -4],
  [477, 995, 854, -3, -2],
  [478, 0, 0, -2, -1],
  [479, 0, 0, -1, 0],
  [480, 0, 0, 0, 0],
  [481, 0, 0, 2, 2],
  [482, 0, 0, 2, 1],
  [483, 994, 885, 1, 0],
  [484, 993, 875, 0, -1],
  [485, 989, 865, -1, -1],
] as const
export function switchTakes(a: FilmProject) {
  const b = structuredClone(a),
    base = b.projects.bridge!
  replaceArt(base, split(artwork(base)))
  const rest = structuredClone(base)
  rest.motion.tracks = rest.motion.tracks.filter((t) => t.target !== 'reach')
  const surface = channel(rest, 'skipSwitch', 'y')
  const keys = chart.map(([frame, x, y, angle, curl]) => {
    const tip = turn(turn(pad, knuckle, curl), wrist, angle)
    const contact = contacts.includes(frame)
    const point: Point = [
      wrist[0] + (contact ? mark[0] : x) - tip[0],
      wrist[1] +
        (contact ? mark[1] - sampleKeys(surface.keys, frame / 24) : y) -
        tip[1],
    ]
    return { frame, point }
  })
  const action = {
    id: 'press',
    upper: 'sleeve',
    lower: 'forearm',
    fps: 24,
    chain: { root, joint, tip: wrist, bend: -1 },
    keys: [{ frame: 0, point: keys[0]!.point }, ...keys],
    tolerance: 0.01,
  }
  const check = inspectReach(rest, action)
  if (!check.report.canBake)
    throw Error(JSON.stringify(check.report.failures.slice(0, 3)))
  const { project, report } = bakeReach(rest, action)
  const angles = ['sleeve', 'forearm'].map((id) =>
    channel(project, id, 'rotation'),
  )
  project.motion.tracks.push(
    keyTrack(
      'palm',
      'rotation',
      chart.map(([f, , , angle]) => [
        f,
        angle - angles.reduce((n, t) => n + sampleKeys(t.keys, f / 24), 0),
      ]),
      wrist,
    ),
    keyTrack(
      'finger',
      'rotation',
      chart.map(([f, , , , curl]) => [f, curl]),
      knuckle,
    ),
  )
  for (let i = 0; i < 12; i++) {
    const fold = keyTrack('fold' + i, 'rotation', [], joint)
    fold.keys = angles[1]!.keys.map((k) => ({
      ...k,
      value: (k.value * (i + 1)) / 12,
    }))
    project.motion.tracks.push(fold)
  }
  const c = structuredClone(b)
  c.projects.bridge = project
  return { a, b: parseFilm(b), c: parseFilm(c), action, rest, report, chart }
}
