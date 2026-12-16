// Post-review diagnostic for the mechanical runner. The leg telescopes,
// so preserve both end points and let the length change during the swing.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { sampleKeys } from '../../src/motion/core'
import { keyTrack } from './switch.mts'
import { createHash } from 'node:crypto'
import type { Point } from '../../src/motion/spaces'

function value(film: FilmProject, id: string, f: number) {
  return sampleKeys(
    film.projects.shot!.motion.tracks.find((t) => t.id === id)!.keys,
    f / 24,
  )
}

export function planted(film: FilmProject) {
  const copy = structuredClone(film)
  const motion = copy.projects.shot!.motion
  const pivot = motion.tracks.find((t) => t.id === 'leg0-scaleY')!.pivot
  if (pivot?.kind !== 'point' || pivot.space !== 'document')
    throw Error('Expected a mechanical runner')
  const x = (f: number) => value(film, 'runner-x', f)
  const y = (f: number) => value(film, 'runner-y', f)
  const ground = 223
  for (const n of [0, 1]) {
    const origin: Point = [pivot.x + (n ? 16 : -16), pivot.y]
    const dx: number[][] = [],
      dy: number[][] = [],
      angle: number[][] = [],
      scale: number[][] = []
    let anchor = x(0)
    for (let f = 0; f < 48; f++) {
      const start = 4 * Math.floor(f / 4)
      let foot = anchor,
        lift = 0
      if (start < 32 && start % 8 === 4 * n) {
        const t = (f - start) / 4
        const target = x(start >= 24 ? 32 : start + 6)
        const span = Math.abs(target - anchor)
        foot = anchor + (target - anchor) * (0.5 - 0.5 * Math.cos(t * Math.PI))
        lift = Math.min(span / 3, 13) * Math.sin(t * Math.PI)
        if (t === 0.75) anchor = target
      }
      const u = foot - x(f),
        v = ground - origin[1] - 9 + y(f) - lift
      dx.push([f, u])
      dy.push([f, lift - y(f)])
      angle.push([f, (-Math.atan2(u, v) * 180) / Math.PI])
      scale.push([f, Math.hypot(u, v) / 60])
    }
    const leg = 'leg' + n,
      foot = 'foot' + n
    motion.tracks = motion.tracks.filter(
      (t) => t.target !== leg && t.target !== foot,
    )
    motion.tracks.push(
      keyTrack(foot, 'x', dx),
      keyTrack(foot, 'y', dy),
      keyTrack(leg, 'scaleY', scale, origin),
      keyTrack(leg, 'rotation', angle, origin),
    )
  }
  return parseFilm(copy)
}
export function inspectFeet(film: FilmProject) {
  const root = (f: number) => value(film, 'runner-x', f)
  return [0, 1].map((n) => {
    const down = (i: number) =>
      Math.abs(value(film, 'runner-y', i) + value(film, 'foot' + n + '-y', i)) <
      0.01
    const x = (i: number) => root(i) + value(film, 'foot' + n + '-x', i)
    const intervals: number[] = []
    for (let f = 1; f < 48; f++)
      if (down(f - 1) && down(f)) intervals.push(Math.abs(x(f) - x(f - 1)))
    return {
      foot: n,
      intervals: intervals.length,
      sliding: intervals.filter((x) => x > 0.5).length,
      peak: Math.max(0, ...intervals),
    }
  })
}
function audit(root: string, out: string) {
  const evidence = JSON.parse(readFileSync(join(root, 'evidence.json'), 'utf8'))
  const results = []
  mkdirSync(out)
  for (const id of Object.keys(evidence.rows)) {
    const run = evidence.rows[id]
    const data = readFileSync(
      join(root, run.session, 'render', 'walk.film.json'),
    )
    if (
      createHash('sha256').update(data).digest('hex') !==
      run.result.find((r: { id: string }) => r.id === 'walk').film
    )
      throw Error('Walk film changed')
    const film = parseFilm(JSON.parse(data.toString())),
      fixed = planted(film)
    results.push({ id, before: inspectFeet(film), after: inspectFeet(fixed) })
    writeFileSync(join(out, id + '.film.json'), JSON.stringify(fixed))
  }
  writeFileSync(join(out, 'feet.json'), JSON.stringify(results, null, 2))
}
if (process.argv[1]?.endsWith('motion-slide.mts'))
  audit(process.argv[2]!, process.argv[3]!)
