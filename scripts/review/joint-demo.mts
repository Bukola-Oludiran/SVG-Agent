import { readFileSync } from 'node:fs'
import { faceDemo } from './face-demo.mts'
import { applyFaces } from '../../src/characters/face-coverage'
import {
  artwork,
  replaceArt,
  fixtures,
  switchTakes,
  keyTrack,
  control,
} from '../performance/switch.mts'
import { lockedSource } from '../performance/takes.mts'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { reachRig } from '../../src/motion/reach-path'
import { buildTake } from './reach-session'
const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, fixtures), 'utf8'))

function bindNeck(svg: string) {
  return svg
    .replace(
      /<path d="M-107 136Q.*?(?=<path d="M-306 590)/,
      '<g id="neck">$&</g>',
    )
    .replace(
      /<path d="M-306 590.*?(?=<g id="veeHead")/,
      '<g id="collar">$&</g>',
    )
    .replace('<path d="M-174 -85Q', '<path id="jaw-line" d="M-174 -85Q')
    .replace('<path d="M-306 590', '<path id="torso-fill" d="M-306 590')
}
// Add stable part names to the M84 drawing. Keep the old layer order for A.
function bindArm(svg: string) {
  return svg
    .replace(
      /<path d="M694 811[^>]*><\/path><path d="M703 830[^>]*><\/path>/,
      '<g id="cuff">$&</g>',
    )
    .replace('<path d="M529 1010', '<path id="upper-fill" d="M529 1010')
    .replace('<path d="M562 872', '<path id="lower-fill" d="M562 872')
    .replace(
      '<ellipse cx="532" cy="941"',
      '<ellipse id="elbow" cx="532" cy="941"',
    )
    .replace('<path d="M963 833', '<path id="palm-fill" d="M963 833')
    .replace('<path d="M838 832', '<path id="folds" d="M838 832')
    .replace('<path d="M774 789', '<path id="thumb" d="M774 789')
    .replace(
      '<ellipse cx="976" cy="812"',
      '<ellipse id="knuckle" cx="976" cy="812"',
    )
    .replace('<path d="M990 793', '<path id="index-fill" d="M990 793')
    .replace('<path d="M965 853', '<path id="crease" d="M965 853')
}
function reverseCostume(svg: string) {
  const cuff =
    '<path d="M700 814L709 810L752 906L742 911Z" fill="#ffc565"/><path d="M719 806L761 900M725 803L767 897" stroke="#113648" fill="none" stroke-width="3"/><path d="M746 822L754 832L766 832L758 841L762 854L750 847L740 854L742 841L733 834L744 833Z" fill="#13455a"/>'
  const start = svg.indexOf('<g id="living"'),
    end = svg.indexOf('<g id="reflection"')
  if (start < 0 || end < start) throw Error('Expected the original cockpit')
  const scene = svg
    .slice(start, end)
    .replaceAll('#da472e', '#137b81')
    .replaceAll('#ef5638', '#19979a')
    .replaceAll('#ac3140', '#114659')
    .replaceAll('#b6c3cd', '#fbdfa2')
    .replace(/<path d="M703 830[^>]*><\/path>/, cuff)
    // Keep the lettering on the panel readable after mirroring the shot.
    .replace(
      /<g id="legend".*?<\/g>/,
      '<g transform="translate(1918 0) scale(-1 1)">$&</g>',
    )
  return (
    svg.slice(0, start) +
    '<g transform="translate(1920 0) scale(-1 1)">' +
    scene +
    '</g>' +
    svg.slice(end)
  )
}
export function armControl(folder?: string, opposite = false) {
  const source = folder
    ? lockedSource('skip', folder).extract('Switch')
    : control()
  const { rest } = switchTakes(source)
  let svg = bindArm(artwork(rest))
  if (folder)
    svg = bindNeck(svg)
      .replace(/<path d="M16 19Q30[^>]*><\/path>/, '<g id="nose-ink">$&</g>')
      .replace(
        /<path d="M-13 12Q-36[^>]*><\/path>/,
        '<g id="oz-nose-ink">$&</g>',
      )
  if (opposite) {
    svg = reverseCostume(svg)
    for (const target of ['living', 'reach']) {
      rest.motion.tracks.push(
        keyTrack(target, 'x', [
          [0, 0],
          [459, 0],
          [467, -7],
          [478, -12],
          [485, -3],
        ]),
        keyTrack(
          target,
          'rotation',
          [
            [0, 0],
            [459, 0],
            [469, 2],
            [479, 3],
            [485, 1],
          ],
          [1456, 812],
        ),
      )
    }
    source.shots[0]!.camera = [
      { frame: 0, x: 1092, y: 744, scale: 1.36 },
      { frame: 26, x: 1100, y: 793, scale: 1.68 },
    ]
  }
  replaceArt(rest, svg)
  source.projects.bridge = rest
  const rig = reachRig.parse(read('switch/rig.json'))
  // In the wide view the old crop's pivot sat on the chest. Solve from
  // the shoulder cap before baking either drawing, keeping the same wrist goals.
  const { shoulder, ...job } = read('joints.json').arm
  rig.chain.root = shoulder
  const take = buildTake(source, rig, read('switch/arcs.json'))
  if (!folder) delete job.arm.seatParent
  if (folder) {
    const faces = read('faces.json')
    for (const p of faces.patches) p.shots = ['Switch']
    const revised = applyFaces(take.film, faces).film
    take.film.projects.bridge = revised.projects[revised.shots[0]!.project]!
  }
  if (opposite) job.arm.cloth = '#137b81'
  job.arm.reach = rig
  return { film: take.film, job }
}

export function jointDemo(folder: string) {
  const { source, recipe } = faceDemo(folder)
  const faces = applyFaces(source, recipe).film
  const film: FilmProject = {
    ...faces,
    projects: {},
    shots: [],
    id: 'joint-study',
    title: 'Vee · Head and hand',
  }
  const jobs = []
  for (const id of ['Reason', 'Paywall', 'Small turn']) {
    const shot = structuredClone(
      faces.shots.find((s) => s.id === (id === 'Small turn' ? 'Paywall' : id))!,
    )
    const p = structuredClone(faces.projects[shot.project]!)
    replaceArt(p, bindNeck(artwork(p)))
    if (id === 'Small turn') {
      for (const t of p.motion.tracks.filter((t) => t.target === 'veeHead')) {
        if (
          t.property === 'rotation' ||
          t.property === 'x' ||
          t.property === 'y'
        ) {
          const gain = { x: 0.53, y: 0.72, rotation: 0.66 }[t.property]
          for (const key of t.keys) key.value *= gain
        }
      }
    }
    const name = 'cast-' + film.shots.length
    film.projects[name] = p
    film.shots.push({ ...shot, id, project: name })
    jobs.push({ ...read('joints.json').neck, shot: id })
  }
  for (const opposite of [false, true]) {
    const { film: arm, job } = armControl(folder, opposite)
    const id = opposite ? 'Other arm' : 'Switch',
      key = opposite ? 'jade' : 'flight'
    film.projects[key] = arm.projects.bridge!
    film.shots.push({ ...arm.shots[0]!, id, project: key })
    const neck = read('joints.json').neck
    jobs.push({
      ...job,
      shot: id,
      neck: neck.neck,
      strips: [...neck.strips, ...job.strips],
    })
  }
  return { source: parseFilm(film), plan: { version: 1, jobs } }
}
