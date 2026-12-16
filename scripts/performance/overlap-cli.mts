import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { buildSync } from 'esbuild'
import { assemble, compose } from './revelation'
import { station, stationPlan } from './station'
import { checkOverlap } from './overlap-check.mts'

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url))
const read = (file: string) => readFileSync(file, 'utf8')
const fixture = (file: string) =>
  read(here('../../examples/performance/phase-7/overlap/' + file))
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

export async function overlapCommand(mode: string, args: string[]) {
  const out = args.at(-1)
  if (!out || args.length !== (mode === 'overlap-demo' ? 1 : 2))
    throw Error('Use overlap-demo OUT | overlap-build timing.json OUT')
  const source = assemble(
    JSON.parse(fixture('shot.json')),
    fixture('revelation.svg'),
  )
  const recipe = JSON.parse(
    mode === 'overlap-demo' ? fixture('timing.json') : read(args[0]!),
  )
  const { films, plan } = compose(source, recipe)
  const gear = station(fixture('station.svg'))
  mkdirSync(out)
  const save = (name: string, value: unknown) => {
    const bytes =
      JSON.stringify(value, null, name.endsWith('.film') ? 0 : 2) + '\n'
    writeFileSync(join(out, name + '.json'), bytes)
    return hash(bytes)
  }
  const names = ['linked', 'offset', 'spring']
  const outputs = films.map((film, i) => ({
    take: names[i],
    sha256: save(names[i] + '.film', film),
  }))
  save('timing', plan)
  save('archive.film', source)
  save('station.film', gear)
  const script = buildSync({
    entryPoints: [here('overlap-view.ts')],
    bundle: true,
    platform: 'browser',
    write: false,
    minify: true,
  }).outputFiles[0]!.text
  const html = read(here('overlap.html'))
    .replace('SCENE_JSON', () =>
      JSON.stringify({ source, plan }).replaceAll('<', '\\u003c'),
    )
    .replace('PLAYER_JS', () => script.replace(/<\/script/gi, '<\\/script'))
  writeFileSync(join(out, 'review.html'), html)
  const { report, traces } = await checkOverlap(source, films, gear, plan)
  const start = source.shots[0]!.motionStartFrame
  save('traces', traces)
  save('attachments', {
    ...report,
    sourceDigest: hash(JSON.stringify({ source, plan, stationPlan, gear })),
    outputs,
    preRoll: [start - plan.preRoll, start],
    affected: [start + plan.release, start + plan.settle + 1],
    fps: plan.fps,
    node: process.version,
  })
  if (!report.passed)
    throw Error('Overlap checks failed. Inspect attachments.json')
  return report
}
