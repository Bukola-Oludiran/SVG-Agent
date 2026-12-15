import { compileMotion } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import { transformPoint, svgTargetSpace } from '../../src/motion/spaces'
import { replaceArt, artwork } from './switch.mts'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

// Reproduce the two drawing studies separately before trying the combined take.
// These landmarks belong to the private Reason and Paywall projects in M86.
export function veeStudy(
  source: unknown,
  reachFilm: unknown,
  variant?: string,
) {
  const film = parseFilm(source)
  const arm = parseFilm(reachFilm)
  const shot = film.shots.find((v) => v.id === 'Switch')
  if (
    film.fps !== 24 ||
    arm.fps !== 24 ||
    !shot ||
    arm.shots.length !== 1 ||
    JSON.stringify(shot) !== JSON.stringify(arm.shots[0]) ||
    film.projects['bridge-reach'] ||
    !artwork(arm.projects[shot.project]!).includes('id="cuff-front"') ||
    !artwork(arm.projects[shot.project]!).includes('id="veeHead"')
  )
    throw Error('Use M86 take 1 and the full M87 Switch composition')
  const noseOnly = structuredClone(film)
  const neckOnly = structuredClone(film)
  for (const [id, start, n] of [
    ['Reason', 207, 53],
    ['Paywall', 415, 44],
  ] as const) {
    const s = film.shots.find((v) => v.id === id)
    if (
      !s ||
      s.motionStartFrame !== start ||
      s.durationFrames !== n ||
      film.shots.some((v) => v !== s && v.project === s.project)
    )
      throw Error('Expected private M86 project for ' + id)
    const p = film.projects[s.project]!
    if (p.asset.kind !== 'svg') throw Error('Expected SVG')
    // The default keeps all existing performance keys intact.
    if (variant === '--restrained') {
      for (const t of p.motion.tracks.filter((t) => t.target === 'veeHead')) {
        const gain = { rotation: 0.66, x: 0.53, y: 0.72 }
        if (
          t.property === 'rotation' ||
          t.property === 'x' ||
          t.property === 'y'
        ) {
          for (const key of t.keys) key.value *= gain[t.property]
        }
      }
    }
    const head = svgTargetSpace(p.asset, compileMotion(p.motion), 'veeNod')
    const source = artwork(p)
    const group = (d: string, c: string, stroke = 'none', w = 5) =>
      `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
    const edge = '#101333',
      skin = '#bd704e'
    // Paint a backing shape under the unchanged original stroke, nostril and hoop.
    const nose = group(
      'M1 19L16 19Q30 39 60 58Q74 75 44 79Q32 79 30 73L14 79L1 33Z',
      skin,
    )
    let neck = ''
    for (let k = 0; k < s.durationFrames; k++) {
      const f = s.motionStartFrame + k
      const m = head.at(f / film.fps)
      const xy = (x: number, y: number) => {
        const a = transformPoint(m, [x, y])
        return [a[0] - 524, a[1] - 463] as const
      }
      const [lx, ly] = xy(-109, 94),
        [rx, ry] = xy(72, 109),
        [cx, cy] = xy(-10, 216)
      const base = group(
        `M-115 258 Q-92 225 ${lx} ${ly} L${rx} ${ry} Q${rx - 14} 223 101 255 L10 326Z`,
        skin,
        edge,
        6,
      )
      const shadow = group(
        `M${lx + 5} ${ly + 4}L${rx - 6} ${ry + 4} Q${rx - 17} 199 67 230 Q${cx - 13} ${Math.min(cy + 73, 292)} -95 214Z`,
        '#9e4b39',
      )
      const part = 'vee-neck-' + f
      neck += `<g id="${part}" opacity="0">${base + shadow}</g>`
      p.motion.tracks.push({
        id: part,
        target: part,
        property: 'visible',
        keys: [
          { time: 0, value: 0 },
          { time: f / 24, value: 1 },
          { time: (f + 1) / 24, value: 0 },
        ],
      })
    }
    const rim = group('M5.8 11Q8 17 16 19', 'none', edge, 5)
    const attach = (art: string) =>
      art
        .replace('<g id="veepupils"', rim + '<g id="veepupils"')
        .replace('<path d="M16 19Q30', nose + '<path d="M16 19Q30')
    const newNeck = source.replace(
      /<path d="M-107 136Q.*?(?=<path d="M-306 590)/,
      neck,
    )
    const revised = attach(newNeck)
    if (
      !revised.includes(nose) ||
      !revised.includes(neck) ||
      !revised.includes(rim) ||
      attach(source).replace(nose, '').replace(rim, '') !== source
    )
      throw Error('Wrong drawing')
    replaceArt(noseOnly.projects[s.project]!, attach(source))
    neckOnly.projects[s.project] = structuredClone(p)
    replaceArt(neckOnly.projects[s.project]!, newNeck)
    replaceArt(p, revised)
  }
  film.projects['bridge-reach'] = arm.projects[shot.project]!
  shot.project = 'bridge-reach'
  return { 'nose-only': noseOnly, 'neck-only': neckOnly, combined: film }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [input, reach, out, variant] = process.argv.slice(2)
  if (!input || !reach || !out || (variant && variant !== '--restrained'))
    throw Error(
      'Usage: vee-study.mts take-1-film.json revised.json new-output-dir [--restrained]',
    )
  const load = (name: string) =>
    parseFilm(JSON.parse(readFileSync(name, 'utf8')))
  const takes = veeStudy(load(input), load(reach), variant)
  mkdirSync(out)
  for (const [id, take] of Object.entries(takes)) {
    writeFileSync(join(out, id + '.json'), JSON.stringify(parseFilm(take)))
  }
}
