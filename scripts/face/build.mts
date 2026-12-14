import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseProject } from '../../src/motion/core'
import {
  bakeFace,
  inspectFaceRig,
  parseFaceTake,
} from '../../src/characters/face'
import { example, readings } from './demo.mts'
import { comparison } from './comparison.mts'
import { review } from './review.mts'

const [cmd, ...args] = process.argv.slice(2)
const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'))

function destination(dir: string) {
  if (existsSync(dir)) throw Error('Choose a new output folder')
  mkdirSync(dir, { recursive: true })
  return (name: string, content: unknown) =>
    writeFileSync(
      join(dir, name),
      typeof content === 'string'
        ? content
        : JSON.stringify(content, null, 2) + '\n',
      { flag: 'wx' },
    )
}
function saveResult(
  save: ReturnType<typeof destination>,
  name: string,
  bake: ReturnType<typeof bakeFace>,
) {
  save(name + '.project.json', bake.project)
  save(name + '.motion.json', bake.project.motion)
  save(name + '.report.json', {
    ...bake.report,
    samples: Array.from({ length: bake.report.frames }, (_, i) =>
      bake.sample(i),
    ),
  })
}

async function demo(out: string) {
  const { source, base, rig, sheet, takes, turn, line } = example()
  if (source.asset.kind !== 'svg') throw Error('Expected SVG')
  const baked = takes.map((t) => bakeFace(base, rig, t))
  const film = comparison(
    line,
    baked.map((b) => b.project),
    turn.fps,
    turn.frames,
  )
  const save = destination(out)
  save('mira.svg', source.asset.source)
  save('mira.model.json', sheet)
  save('mira.turn.json', turn)
  save('mira.face-rig.json', rig)
  save('source.project.json', source)
  save('turn.project.json', base)
  for (const [i, name] of readings.entries()) {
    save(name + '.take.json', takes[i])
    saveResult(save, name, baked[i]!)
  }
  save('film.json', film)
  await review(out)
}

async function main() {
  if (cmd === 'demo' && args.length === 1) await demo(args[0]!)
  else if (cmd === 'inspect' && args.length === 2) {
    const { rig } = inspectFaceRig(parseProject(read(args[0]!)), read(args[1]!))
    return {
      model: rig.model,
      costume: rig.costume,
      artHash: rig.artHash,
      views: rig.views.map((v) => ({
        name: v.name,
        eyes: v.eyes.map((e) => e.side),
        mouth: v.mouth?.drawings.map((d) => d.name) ?? [],
        limits: v.limits,
      })),
    }
  } else if (cmd === 'bake' && args.length === 4) {
    const take = parseFaceTake(read(args[2]!))
    const baked = bakeFace(parseProject(read(args[0]!)), read(args[1]!), take)
    const save = destination(args[3]!)
    save('face.take.json', take)
    saveResult(save, 'face', baked)
  } else
    throw Error(
      'Use demo OUT | inspect TURN_PROJECT FACE_RIG | bake TURN_PROJECT FACE_RIG TAKE OUT',
    )
  return { output: args.at(-1) }
}

try {
  console.log(JSON.stringify({ ok: true, ...(await main()) }))
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: String(err) }))
  process.exitCode = 1
}
