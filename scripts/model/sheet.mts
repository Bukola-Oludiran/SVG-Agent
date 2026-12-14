import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'
import {
  bakeTurn,
  inspectModelSheet,
  MissingDrawings,
  parseTurnPlan,
  type ModelSheet,
  type TurnPlan,
} from '../../src/characters/model-sheet'
import {
  emptyMotion,
  parseProject,
  type StudioProject,
} from '../../src/motion/core'

const [command, ...args] = process.argv.slice(2)
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
function load(file: string) {
  if (!file.toLowerCase().endsWith('.svg')) return parseProject(json(file))
  const source = readFileSync(file, 'utf8')
  return parseProject({
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: emptyMotion(),
  })
}
function write(
  dir: string,
  base: StudioProject,
  sheet: ModelSheet,
  plan: TurnPlan,
) {
  if (existsSync(dir)) throw Error('Choose a new output folder')
  if (base.asset.kind !== 'svg') throw Error('Expected an SVG actor')
  const turn = bakeTurn(base, sheet, plan)
  const save = (file: string, item: unknown) =>
    writeFileSync(
      join(dir, file),
      typeof item === 'string' ? item : JSON.stringify(item, null, 2) + '\n',
    )
  mkdirSync(dir, { recursive: true })
  save(sheet.id + '.svg', base.asset.source)
  save(sheet.id + '.model.json', sheet)
  save(sheet.id + '.turn.json', plan)
  save('base.json', base)
  save('turn.json', turn.project)
  save('motion.json', turn.project.motion)
  save('report.json', turn.report)
  save(
    'poses.json',
    Array.from({ length: plan.frames }, (_, f) => turn.sample(f)),
  )
  return save
}

async function demo(dir: string) {
  const { courier } = await import('./demo.mts')
  const { base, sheet, plan, film } = courier()
  const { xmlToDocument } = await import('../../src/ir/xml')
  const { compileToSvg } = await import('../../src/compile/resolve')
  const { svg, warnings } = compileToSvg(
    xmlToDocument(
      readFileSync(
        new URL('../../examples/model/stamp.xml', import.meta.url),
        'utf8',
      ),
    ),
  )
  if (warnings.length) throw Error(warnings.join(', '))
  const js = await build({
    entryPoints: [new URL('./review.ts', import.meta.url).pathname],
    bundle: true,
    minify: true,
    write: false,
    target: 'es2022',
    platform: 'browser',
  })
  const html = readFileSync(new URL('./review.html', import.meta.url), 'utf8')
    .replace('__STAMP__', () => svg)
    .replace('__DATA__', () =>
      JSON.stringify({ base, sheet, plan }).replace(/</g, '\\u003c'),
    )
    .replace('__SCRIPT__', () =>
      js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script'),
    )
  const save = write(dir, base, sheet, plan)
  save('film.json', film)
  save('index.html', html)
}
try {
  if (command === 'demo' && args.length === 1) await demo(args[0]!)
  else if (command === 'inspect' && args.length === 2) {
    const { sheet, missing, artHash } = inspectModelSheet(
      load(args[0]!),
      json(args[1]!),
    )
    console.log(JSON.stringify({ ok: true, artHash, missing, sheet }))
  } else if (command === 'bake' && args.length === 4) {
    const project = load(args[0]!)
    const { sheet } = inspectModelSheet(project, json(args[1]!))
    write(args[3]!, project, sheet, parseTurnPlan(json(args[2]!)))
  } else
    throw Error(
      'Use demo OUT | inspect SVG_OR_PROJECT MODEL | bake SVG_OR_PROJECT MODEL PLAN OUT',
    )
  if (command !== 'inspect')
    console.log(JSON.stringify({ ok: true, output: args.at(-1) }))
} catch (error) {
  console.error(
    JSON.stringify({
      ok: false,
      error: String(error),
      ...(error instanceof MissingDrawings ? { requests: error.requests } : {}),
    }),
  )
  process.exitCode = 1
}
