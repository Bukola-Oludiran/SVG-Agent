import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { basename, join } from 'node:path'
import { parseFilm, totalFrames, type FilmProject } from '../../src/film/core'
import { mixSound } from '../../src/film/audio'
import {
  compileMotion,
  emptyMotion,
  sampleKeys,
  type StudioProject,
} from '../../src/motion/core'
import { analyzePrinciples } from '../../src/motion/principles'
import { example } from '../body/demo.mts'
import { bakeBody, inspectBody } from '../../src/characters/body'
import {
  artwork,
  channel,
  fixtures,
  group,
  keyTrack,
  replaceArt,
} from './switch.mts'
import { digest } from './capture.mts'
import type { Point } from '../../src/motion/spaces'
import type inventoryType from '../../examples/performance/phase-7/inventory.json'
export const inventory: typeof inventoryType = JSON.parse(
  readFileSync(new URL('inventory.json', fixtures), 'utf8'),
)
export type Source = keyof typeof inventory.sources
export function lockedSource(key: Source, folder: string) {
  const spec = inventory.sources[key]
  const get = (file: string, hash: string) => {
    const direct = basename(folder) === file.split('/')[0]
    const extracted = join(
      folder,
      direct ? file.slice(file.indexOf('/') + 1) : file,
    )
    const b = existsSync(extracted)
      ? readFileSync(extracted)
      : execFileSync('unzip', ['-p', join(folder, spec.archive), file], {
          maxBuffer: 120 * 1024 * 1024,
        })
    if (digest(b) !== hash)
      throw Error('Archive member digest mismatch: ' + file)
    return JSON.parse(b.toString('utf8'))
  }
  const film = parseFilm(get(spec.film, spec.filmSha256))
  if (
    film.fps !== 24 ||
    film.width !== 1920 ||
    film.height !== 1080 ||
    totalFrames(film) !== spec.frames
  )
    throw Error('Unexpected clock')
  const sound = get(spec.withAudio, spec.audioProjectSha256)
  if (
    !sound.audio ||
    sound.fps !== 24 ||
    JSON.stringify(sound.shots) !== JSON.stringify(film.shots)
  )
    throw Error('Sound clock mismatch')
  const { left, right, report } = mixSound(film, sound.audio)
  if (
    report.clipped ||
    report.sampleRate !== 48000 ||
    report.samples !== spec.frames * 2000
  )
    throw Error('Audio length, level or rate changed')
  const pcm = Buffer.alloc(report.samples * 4)
  for (let i = 0; i < report.samples; i++) {
    pcm.writeInt16LE(Math.round(left[i]! * 32768), 4 * i)
    pcm.writeInt16LE(Math.round(right[i]! * 32768), 4 * i + 2)
  }
  const extract = (id: string) => {
    const c = inventory.cases.find((c) => c.source === key && c.shot === id)!
    const s = film.shots.find((s) => s.id === id)!
    const p = film.projects[c.project]!
    if (
      s.project !== c.project ||
      s.motionStartFrame !== c.start ||
      s.durationFrames !== c.endExclusive - c.start ||
      film.shots
        .slice(0, film.shots.indexOf(s))
        .reduce((n, v) => n + v.durationFrames, 0) !== c.start
    )
      throw Error('Shot mismatch ' + id)
    for (const t of c.observedTrackTargets)
      if (!p.motion.tracks.some((v) => v.target === t))
        throw Error('Missing track ' + t)
    return structuredClone({
      ...film,
      shots: [s],
      projects: { [s.project]: p },
    })
  }
  return { extract, pcm, report }
}
export function sole(f: FilmProject) {
  return f.projects[f.shots[0]!.project]!
}
export function offset(f: FilmProject) {
  return f.shots[0]!.motionStartFrame ?? 0
}
export function holds(p: StudioProject) {
  const t = channel(p, 'otherChin', 'rotation')
  const n = (frame: number) => sampleKeys(t.keys, frame / 24)
  const still = Array.from({ length: 32 }, (_, i) => n(694 + i)).every(
    (v) => v === n(694),
  )
  return {
    actor: 'listener',
    target: 'otherChin',
    hold: [694, 726],
    release: [729, 737],
    still,
    released: n(736) - n(729) > 30,
    raw: analyzePrinciples(p.motion).holds,
  }
}
export function change(film: FilmProject) {
  const f = structuredClone(film),
    p = sole(f),
    id = f.shots[0]!.id
  const move = (name: string, keys: number[][]) => {
    for (const [i, property] of (['x', 'y'] as const).entries())
      channel(p, name, property).keys = keyTrack(
        name,
        property,
        keys.map((k) => [k[0]!, k[1 + i]!]),
      ).keys
  }
  switch (id) {
    case 'Tap':
      for (const prop of ['rotation', 'scaleY'] as const) {
        const k = channel(p, 'raeright', prop).keys.find(
          (k) => k.time === 369 / 24,
        )!
        k.time = 371 / 24
        k.ease = 'hold'
      }
      break
    case 'Reason':
      move('veeNod', [
        [207, 0, 0],
        [215, 0, 0],
        [221, 4, 10],
        [234, 4, 10],
        [244, 0, 0],
      ])
      move('ozNod', [
        [207, 0, 0],
        [239, 0, 0],
        [247, -6, 3],
      ])
      move('ozpupils', [
        [207, 4, 19],
        [237, 4, 19],
        [240, -26, -3],
      ])
      break
    case 'Paywall':
      move('veeNod', [
        [415, 0, 0],
        [425, 0, 0],
        [433, -9, 9],
        [442, -9, 9],
        [449, 3, -8],
      ])
      move('ozNod', [
        [415, 0, 0],
        [449, 0, 0],
        [454, -6, 5],
      ])
      move('veepupils', [
        [415, 3, 4],
        [440, 3, 4],
        [444, 25, -26],
      ])
      break
    case 'Timeout':
      channel(p, 'otherChin', 'rotation').keys.splice(2)
      break
    case 'Oga':
      channel(p, 'hail', 'rotation').keys[1]!.value = -27
      break
    case 'CareerChange':
      for (const name of ['realtor', 'hawker', 'cap', 'specs'])
        channel(p, name, 'visible').keys[1]!.time = 360 / 24
      break
    case 'Silence':
      for (const prop of ['x', 'y'] as const)
        channel(p, 'jlooks', prop).keys.at(-1)!.time = 958 / 24
      break
    case 'Ask':
      // Only the needle's recovery changes. Leave the hand and surface binding alone.
      channel(p, 'needle', 'rotation').keys.find(
        (k) => k.time === 332 / 24,
      )!.value = 274
      break
    case 'Signal':
      delete f.shots[0]!.particles
      break
    default:
      throw Error('Unknown trial ' + id)
  }
  return parseFilm(f)
}

export const arms = Array.from({ length: 8 }, (_, j) => {
  const side = j < 4 ? -1 : 1,
    i = j % 4,
    name = 'arm' + (side < 0 ? 'L' : 'R') + i
  const a = ((38 * i - 35) * Math.PI) / 180
  const at = (u: number, v: number): Point => [
    960 + 245 * side + side * (u * Math.cos(a) - v * Math.sin(a)),
    360 + 146 * i + u * Math.sin(a) + v * Math.cos(a),
  ]
  return { name, side, at, delay: [0, 8, 15, 4, 11, 2, 18, 6][j]! }
})
export function reveal(film: FilmProject, jointed: boolean) {
  const f = structuredClone(film),
    p = sole(f)
  let svg = artwork(p)
  for (const { name, delay, at } of arms) {
    const track = channel(p, name, 'rotation')
    const y = (n: number) => sampleKeys(track.keys, n / 24)
    const vals: number[][] = []
    for (let i = 87; i < 207; i++)
      vals.push([i, y(i <= 104 ? i : 104 + Math.max(0, i - 104 - delay))])
    track.keys = keyTrack(name, 'rotation', vals).keys
    if (!jointed) continue
    // Overlap two clipped copies of the same arm at the hinge.
    const old = svg.match(
      new RegExp(
        '<g id="' + name + '".*?>(<g transform="[^"]+">)(.*?)</g></g>',
      ),
    )!
    const [whole, transform, draw] = old
    const half = (id: string) =>
      transform + '<g clip-path="url(#' + name + id + ')">' + draw + '</g></g>'
    const defs =
      '<clipPath id="' +
      name +
      'Root"><rect x="-150" y="-350" width="498" height="700"/></clipPath><clipPath id="' +
      name +
      'End"><rect x="329" y="-350" width="500" height="700"/></clipPath>'
    svg = svg
      .replace('</defs>', defs + '</defs>')
      .replace(
        whole,
        group(name, half('Root') + group(name + 'Tip', half('End'))),
      )
    const drive = keyTrack('driver', 'rotation', vals)
    const baked = compileMotion({
      ...emptyMotion(),
      previewDuration: 9,
      tracks: [drive],
      presets: [
        {
          id: 'drag',
          verb: 'follow',
          mode: 'lag',
          target: 'end',
          period: 1,
          source: [{ target: 'driver', property: 'rotation' }],
          frequency: 0.52,
          damping: 0.64,
        },
      ],
    }).tracks.find((t) => t.target === 'end')!
    const angles = vals.map(([i, value]) => [
      i!,
      i! <= 104
        ? 0
        : (sampleKeys(baked.keys, i! / 24) - value!) *
          Math.min(1, (i! - 104) / 8) *
          1.85,
    ])
    p.motion.tracks.push(
      keyTrack(name + 'Tip', 'rotation', angles, at(338, -26)),
    )
  }
  replaceArt(p, svg)
  return parseFilm(f)
}

export function parcel(kind: 'control' | 'heavy' | 'miss') {
  const { base, plan, rig } = example()
  if (kind !== 'control') {
    // Lower the parcel through the rise and walk, then let the receiver yield.
    for (const k of plan.props[0]!.keys) {
      const delta: Record<number, number> = {
        19: 12,
        26: 21,
        33: 26,
        43: 15,
        48: 16,
        55: 19,
        65: 27,
        76: 20,
        86: 29,
        96: 20,
        105: 26,
        113: 9,
        153: 7,
        160: 9,
        176: 14,
        185: 6,
        193: 12,
        202: 6,
      }
      k.point[1] += delta[k.frame] ?? 0
    }
    for (const k of plan.actors[0]!.root)
      if (k.frame >= 19 && k.frame <= 113) {
        k.angle -= 6
        k.head += 6
        k.point[1] += 4
      }
    for (const k of plan.actors[1]!.root)
      if (k.frame >= 157 && k.frame <= 193) {
        k.point[1] += 8
        k.angle += 6
        k.head -= 5
      }
  }
  if (kind === 'miss')
    plan.props[0]!.keys.find((k) => k.frame === 153)!.point[1] += 160
  const { report } = inspectBody(base, rig, plan)
  if (kind === 'miss' || !report.ok) return { report, plan }
  const { project } = bakeBody(base, rig, plan)
  const film = parseFilm({
    version: 1,
    id: 'weight',
    title: 'The Handoff',
    width: 960,
    height: 540,
    fps: 24,
    background: '#ffffff',
    projects: { body: project },
    shots: [
      {
        id: 'Parcel',
        project: 'body',
        durationFrames: 216,
        camera: [{ frame: 0, x: 480, y: 270, scale: 1 }],
      },
    ],
  })
  return { film, plan, report }
}
