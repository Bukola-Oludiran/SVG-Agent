import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import {
  weightPlan,
  runLift,
  inspectLift,
  type LiftFrame,
} from '../../src/characters/weight'
import { dockScene } from './dock'
import { weightFilm } from './weight-film'
import { meridian } from './meridian.mts'

const local = (n: string) => fileURLToPath(new URL(n, import.meta.url))
const recipe = local('../../examples/performance/weight/shift.json')
const json = (data: unknown) => JSON.stringify(data, null, 2) + '\n'
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
function renderMeridian(out: string) {
  const art = local('../../examples/illustration/phase-6/')
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    join(art, 'portrait/draw.mjs'),
    'phase6',
    join(out, 'original'),
    '2',
  ])
  execFileSync(process.execPath, [
    join(art, 'grip/assemble.mjs'),
    join(out, 'original.svg'),
    out,
  ])
  const draw = meridian(readFileSync(join(out, 'art.svg'), 'utf8'))
  const movie = join(out, 'frames')
  mkdirSync(movie)
  for (let i = 0; i < 96; i++) {
    const views = [false, true].map((guide) =>
      new Resvg(draw(i, guide), {
        fitTo: { mode: 'width', value: 800 },
      }).render(),
    )
    for (const [j, v] of views.entries())
      writeFileSync(join(movie, j + '-' + i + '.png'), v.asPng())
  }
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-framerate',
    '24',
    '-i',
    join(movie, '0-%d.png'),
    '-framerate',
    '24',
    '-i',
    join(movie, '1-%d.png'),
    '-filter_complex',
    'hstack',
    '-c:v',
    'libx264',
    '-crf',
    '14',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    join(out, 'meridian.mp4'),
  ])
}
export function weightCommand(mode: string, args: string[]) {
  const [first, second] = args
  const out = mode === 'weight-build' ? second : first
  if (!out || args.length !== (mode === 'weight-build' ? 2 : 1))
    throw Error(
      'Use weight-demo OUT | weight-build shift.json OUT | weight-meridian OUT',
    )
  if (mode === 'weight-meridian') {
    mkdirSync(out)
    return renderMeridian(out)
  }
  const plan = weightPlan.parse(
    JSON.parse(readFileSync(mode === 'weight-build' ? first! : recipe, 'utf8')),
  )
  const runs = [
    runLift(plan, 0),
    runLift(plan, 1),
    runLift(plan, 0, true),
    runLift(plan, 1, true),
  ]
  for (const run of runs)
    if (!run.report.passed)
      throw Error('Invalid direction ' + json(run.report.issues[0]))
  const code = buildSync({
    entryPoints: [local('weight-review.ts')],
    bundle: true,
    platform: 'browser',
    write: false,
    minify: true,
  }).outputFiles[0]!.text
  const html = readFileSync(local('weight-review.html'), 'utf8')
    .replace('PLAN_INPUT', () => json(plan))
    .replace('REVIEW_SCRIPT', () => code.replace(/<\/script/gi, '<\\/script'))
  mkdirSync(out)
  writeFileSync(join(out, 'shift.json'), json(plan))
  writeFileSync(join(out, 'review.html'), html)
  const controls = [
    [
      'slide',
      48,
      (p: LiftFrame) => {
        p.actors[0]!.feet[1]!.sole[0] += 7
      },
    ],
    [
      'rigid-box',
      70,
      (p: LiftFrame) => {
        p.parcel.width += 9
      },
    ],
    [
      'wrist',
      plan.pass,
      (p: LiftFrame) => {
        p.actors[1]!.hand.wrist += 11
      },
    ],
  ] as const
  const probes = controls.map(([code, frame, inject]) => {
    const copy = structuredClone(runs[0]!.poses)
    inject(copy[frame]!)
    const result = inspectLift(plan, copy)
    if (!result.issues.some((x) => x.frame === frame && x.code === code))
      throw Error('Missed ' + code)
    return { code, frame, issues: result.issues }
  })
  const takes = runs.map(({ poses, report }, i) => {
    const name = ['A', 'B', 'A-reverse', 'B-reverse'][i]!,
      data = JSON.stringify(weightFilm(poses))
    writeFileSync(join(out, name + '.film.json'), data)
    for (const { frame } of report.contours)
      writeFileSync(
        join(out, name + '-' + frame + '.svg'),
        dockScene(poses[frame]!, true),
      )
    return { name, sha256: digest(data), ...report }
  })
  writeFileSync(
    join(out, 'report.json'),
    json({
      source: digest(json(plan)),
      node: process.version,
      range: [0, 144],
      fps: 24,
      shot: 'exchange',
      exposures: 'dock-{frame}',
      takes,
      probes,
    }),
  )
}
