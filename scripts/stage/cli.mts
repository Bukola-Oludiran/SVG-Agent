import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { parseFilm, totalFrames, type FilmProject } from '../../src/film/core'
import { fingerprint } from '../../src/film/continuity/schema'
import {
  stageReport,
  validateStaging,
  verifyDecision,
  type StagingPlan,
  type Reading,
  type ShotFrame,
} from '../../src/film/staging'
import { driver } from './capture.mts'
import { faults, night, signPreview, type Proof } from './trials.mts'

const here = (s: string) => fileURLToPath(new URL(s, import.meta.url))
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const save = (path: string, v: unknown) =>
  writeFileSync(path, typeof v === 'string' ? v : JSON.stringify(v), {
    flag: 'wx',
  })
function archive(folder: string, file: string, member: string, digest: string) {
  const b = execFileSync('unzip', ['-p', join(folder, file), member], {
    maxBuffer: 90 * 1024 * 1024,
  })
  if (createHash('sha256').update(b).digest('hex') !== digest)
    throw Error('Wrong archive member ' + member)
  const data = JSON.parse(b.toString('utf8'))
  delete data.audio
  return parseFilm(data)
}
export type Review = {
  plan: StagingPlan
  revision: string
  width: number
  length: number
  fps: number
  rows: Reading[]
  frames: ShotFrame[]
  proofs: Proof[]
}
export function html(page: 'index' | 'screen', data: unknown) {
  const script = buildSync({
    entryPoints: [here(page + '.ts')],
    platform: 'browser',
    bundle: true,
    write: false,
    minify: true,
  }).outputFiles[0]!.text
  return readFileSync(here(page + '.html'), 'utf8')
    .replace('STAGE_SCRIPT', () => script.replace(/<\/script/gi, '<\\/script'))
    .replace('STAGE_DATA', () =>
      JSON.stringify(data).replaceAll('<', '\\u003c'),
    )
}
export function publish(
  out: string,
  film: FilmProject,
  plan: StagingPlan,
  rows: Reading[],
  frames: ShotFrame[],
  proofs: Proof[],
  movie?: string,
) {
  const source = fingerprint(film),
    length = totalFrames(film)
  const metrics = rows.map(({ crop, mask, ...values }) => values)
  const result = stageReport(plan, rows, film.width)
  const revision = fingerprint([source, plan, metrics, length, result.findings])
  save(join(out, 'report.json'), {
    revision,
    source,
    plan,
    length,
    metrics,
    ...result,
  })
  save(
    join(out, 'index.html'),
    html('index', {
      plan,
      revision,
      width: film.width,
      length,
      fps: film.fps,
      rows,
      frames,
      proofs,
    }),
  )
  if (movie)
    save(
      join(out, 'screen.html'),
      html('screen', {
        revision,
        length,
        fps: film.fps,
        question: plan.question,
        movie,
      }),
    )
}
export function screening(
  path: string,
  film: FilmProject,
  destination: string,
) {
  const data = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=nb_frames,duration',
        '-of',
        'json',
        path,
      ],
      { encoding: 'utf8' },
    ),
  )
  const stream = data.streams[0]
  if (
    Number(stream.nb_frames) !== totalFrames(film) ||
    Math.abs(Number(stream.duration) * film.fps - totalFrames(film)) > 0.5
  )
    throw Error('Different screening clock')
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    path,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0',
    '-vf',
    'scale=960:-2',
    '-c:v',
    'libx264',
    '-crf',
    '19',
    '-preset',
    'veryfast',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    '-n',
    destination,
  ])
  return readFileSync(destination).toString('base64')
}
export async function stageCommand(mode: string, args: string[]) {
  const [a, b, c] = args
  if (!a || !b || args.length !== (mode === 'stage-demo' ? 2 : 3))
    throw Error(
      'Use stage-demo OUT ARCHIVES | stage-build FILM PLAN OUT | stage-accept REPORT DECISIONS NEW',
    )
  if (mode === 'stage-accept') {
    const report = json(a)
    if (
      report.revision !==
      fingerprint([
        report.source,
        report.plan,
        report.metrics,
        report.length,
        report.findings,
      ])
    )
      throw Error('Changed evidence')
    const d = verifyDecision(
      json(b),
      report.revision,
      report.findings,
      report.length,
    )
    save(c!, { ...d, findings: report.findings })
    return
  }
  const demo = mode === 'stage-demo',
    out = demo ? a : c!
  const film = demo
    ? archive(
        b,
        'Waterfront-Property-Studio.zip',
        'Waterfront-Property/film.json',
        'b01ab059a5980ca51ab3fe2da64df702307f7d2c5914c46229fe88ba52d48513',
      )
    : parseFilm(json(a))
  const plan = validateStaging(
    film,
    json(demo ? here('../../examples/performance/phase-7/staging.json') : b),
  )
  const bell = demo
    ? archive(
        b,
        'The-Wandering-Bell-II-Production.zip',
        'The-Wandering-Bell-II-Production/film.project.json',
        '42ec23f2508fd8bb1f12f86b92390f8641a96261441e82857859b51616713346',
      )
    : undefined
  mkdirSync(out)
  const movie = join(b, 'Waterfront-Property.mp4')
  const reel =
    demo && existsSync(movie)
      ? screening(movie, film, join(out, 'screening.mp4'))
      : undefined
  save(join(out, 'film.json'), film)
  save(join(out, 'plan.json'), plan)
  const d = await driver()
  try {
    const { rows, frames } = await d.capture(film, plan)
    const proofs: Proof[] = []
    if (bell) {
      proofs.push(...(await faults(d, film, plan)))
      const sign = await signPreview(d, film, plan)
      proofs.push(...sign.cases)
      save(join(out, 'sign-held.film.json'), sign.film)
      const { cases, ...weather } = await night(d, bell)
      proofs.push(...cases)
      save(join(out, 'weather.json'), weather)
    }
    publish(out, film, plan, rows, frames, proofs, reel)
    console.log(
      JSON.stringify({
        out,
        frames: frames.length,
        readings: rows.length,
        browser: d.version,
      }),
    )
  } finally {
    await d.close()
  }
}
