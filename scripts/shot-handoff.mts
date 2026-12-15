import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { inspectSvg } from '../src/project/artwork'
import { compileMotion, parseProject } from '../src/motion/core'
import { parseFilm, type FilmProject } from '../src/film/core'
import { fingerprint } from '../src/film/continuity/schema'
import { compileExposures, exposureBook } from '../src/characters/exposures'

const id = z.string().min(1)
const frame = z.number().int().nonnegative()
const color = z.string().regex(/^#[a-f0-9]{6}$/i)
const shot = z
  .object({
    width: frame.positive(),
    height: frame.positive(),
    fps: frame.min(1).max(120),
    frames: frame.min(1).max(14400),
    title: id,
    background: color,
  })
  .strict()
const revision = z
  .object({
    paint: z
      .array(
        z
          .object({ id, attribute: z.enum(['fill', 'stroke', 'stop-color']), from: color, to: color })
          .strict(),
      )
      .default([]),
    shift: z
      .object({ tracks: z.array(id).min(1), start: frame, end: frame, frames: z.number().int() })
      .strict()
      .optional(),
  })
  .strict()
export function buildShot(art: string, motion: unknown, settings: unknown, sheet?: unknown) {
  const s = shot.parse(settings)
  const { root, byId } = inspectSvg(art)
  if (
    root.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number).join(' ') !==
    '0 0 ' + s.width + ' ' + s.height
  )
    throw Error('Match viewBox and shot dimensions')
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: art },
    asset: { kind: 'svg', source: art, anchors: {} },
    motion,
  })
  base.motion.previewDuration = s.frames / s.fps
  let project = base
  if (sheet !== undefined) {
    const book = exposureBook(base, sheet)
    if (book.sheet.frames !== s.frames || book.sheet.fps !== s.fps)
      throw Error('Match exposure and shot clocks')
    project = compileExposures(book).project
  }
  for (const { target } of [...compileMotion(project.motion).tracks, ...project.motion.presets]) {
    if (!byId.has(target)) throw Error('Missing artwork target ' + target)
  }
  return parseFilm({
    version: 1,
    id: 'study',
    title: s.title,
    width: s.width,
    height: s.height,
    fps: s.fps,
    background: s.background,
    projects: { study: project },
    shots: [
      {
        id: 'main',
        project: 'study',
        durationFrames: s.frames,
        camera: [{ frame: 0, x: s.width / 2, y: s.height / 2, scale: 1 }],
      },
    ],
  })
}
export function reviseShot(input: unknown, expected: string, changes: unknown) {
  const film = parseFilm(input)
  if (fingerprint(film) !== expected) throw Error('Stale shot revision')
  const s = film.shots[0]!,
    p = film.projects[s.project]!
  if (
    film.shots.length !== 1 ||
    p.asset.kind !== 'svg' ||
    p.source.kind !== 'svg' ||
    p.source.text !== p.asset.source ||
    s.motionStartFrame ||
    s.performance
  )
    throw Error('Expected one native SVG study with a local clock')
  const edit = revision.parse(changes)
  const seen = new Set<string>()
  const before = compileMotion(structuredClone(p.motion))
  if (edit.paint.length) {
    const tree = inspectSvg(p.asset.source)
    for (const change of edit.paint) {
      const { id, attribute, from, to } = change,
        el = tree.byId.get(id),
        key = JSON.stringify([id, attribute])
      if (
        !el ||
        el.getAttribute(attribute) !== from ||
        seen.has(key) ||
        from.toLowerCase() === to.toLowerCase()
      )
        throw Error('Stale or repeated paint target ' + id)
      if (attribute === 'stop-color') {
        const owner = el.parentNode as typeof el
        if (el.localName !== 'stop' || tree.references.get(owner.getAttribute('id') ?? '') !== 1)
          throw Error('Use a private gradient for ' + id)
      }
      seen.add(key)
      el.setAttribute(attribute, to)
    }
    p.source.text = p.asset.source = tree.serialize()
  }
  const changed = new Set<string>()
  const moves: { track: string; from: number; to: number }[] = []
  if (edit.shift) {
    const { start, end, frames, tracks } = edit.shift
    if (!frames || start >= end || end > s.durationFrames + 1 || new Set(tracks).size !== tracks.length)
      throw Error('Invalid timing range')
    for (const id of tracks) {
      const found = p.motion.tracks.filter((t) => t.id === id)
      const t = found[0]
      if (
        !t ||
        found.length !== 1 ||
        t.repeat ||
        t.delay ||
        t.timeEase ||
        t.steps ||
        p.motion.steps ||
        t.property === 'visible'
      )
        throw Error('Expected a simple local track ' + id)
      const count = moves.length
      let last = -1
      for (const key of t.keys) {
        const f = key.time * film.fps,
          source = Math.round(f)
        if (Math.abs(f - source) > 1e-6) throw Error('Use frame-aligned keys on ' + id)
        if (source >= start && source < end) {
          const to = source + frames
          if (to < 0 || to > s.durationFrames) throw Error('Timing leaves shot on ' + id)
          key.time = to / film.fps
          moves.push({ track: id, from: source, to })
        }
        if (key.time <= last) throw Error('Timing collision on ' + id)
        last = key.time
      }
      if (count === moves.length) throw Error('No keys selected on ' + id)
      changed.add(JSON.stringify([t.target, t.property]))
    }
  }
  if (!seen.size && !moves.length) throw Error('Empty revision')
  const candidate = parseFilm(film)
  const after = compileMotion(candidate.projects[s.project]!.motion)
  const timingFrames: number[] = []
  for (let f = 0; f < s.durationFrames; f++) {
    const samples = [before, after].map((clock) => clock.sample(f / film.fps))
    const protectedValues = samples.map((row) =>
      row.filter((v) => !changed.has(JSON.stringify([v.target, v.property]))),
    )
    if (fingerprint(protectedValues[0]) !== fingerprint(protectedValues[1]))
      throw Error('Dependent channel changed at frame ' + f)
    if (fingerprint(samples[0]) !== fingerprint(samples[1])) timingFrames.push(f)
  }
  if (moves.length && !timingFrames.length) throw Error('No sampled timing change')
  return { film: candidate, edit, moves, timingFrames }
}
function save(out: string, film: FilmProject, details: object) {
  const project = film.projects[film.shots[0]!.project]!
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  const record = { version: 1, revision: fingerprint(film), ...details }
  mkdirSync(out)
  writeFileSync(join(out, 'art.svg'), project.asset.source, { flag: 'wx' })
  for (const [name, data] of Object.entries({ motion: project.motion, project, film, record }))
    writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2), { flag: 'wx' })
  console.log(JSON.stringify(record))
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, dir, file, last] = process.argv.slice(2)
  const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
  if (mode === 'build' && dir && file && !last) {
    const sheet = join(dir, 'exposures.json')
    const film = buildShot(
      readFileSync(join(dir, 'art.svg'), 'utf8'),
      read(join(dir, 'motion.json')),
      read(join(dir, 'shot.json')),
      existsSync(sheet) ? read(sheet) : undefined,
    )
    save(file, film, {})
  } else if (mode === 'revise' && dir && file && last) {
    const parent = read(join(dir, 'record.json')).revision
    const { film, ...record } = reviseShot(read(join(dir, 'film.json')), parent, read(file))
    save(last, film, { parent, ...record })
  } else throw Error('Use build SOURCE NEW_DIRECTORY or revise ORIGINAL EDIT.json NEW_DIRECTORY')
}
