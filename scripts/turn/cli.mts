import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bakeTurn } from '../../src/characters/turn'
import { parseProject } from '../../src/motion/core'
const read = (s: string) => JSON.parse(readFileSync(s, 'utf8')) as unknown
export async function command(args: string[]) {
  const [mode, a, b, c] = args
  const demo = mode === 'demo' && a && (args.length === 2 || args.length === 3)
  const inspect = mode === 'inspect' && a && b && args.length === 3
  if (
    !demo &&
    !inspect &&
    !(mode === 'bake' && a && b && c && args.length === 4)
  )
    throw Error(
      'film turn demo NEW_DIR [TURN] | turn inspect BASE TURN | turn bake BASE TURN NEW_DIR',
    )
  const out = demo ? a! : c!
  if (!inspect && existsSync(out)) throw Error('Choose a new output directory')
  const scene = demo
    ? (await import('./demo.mts')).speakingTurn(b ? read(b) : undefined)
    : undefined
  const base = scene?.spatial.project ?? parseProject(read(a!))
  const result = scene ?? bakeTurn(base, read(b!))
  const { project, report } = result
  if (!inspect) {
    const save = (name: string, obj: unknown, pretty = false) =>
      writeFileSync(
        join(out, name + '.json'),
        JSON.stringify(obj, null, pretty ? 2 : 0) + '\n',
        { flag: 'wx' },
      )
    mkdirSync(out, { recursive: true })
    save('turn', 'turn' in result ? result.turn : result.plan, true)
    save('base', base)
    save('project', project)
    save('motion', project.motion)
    save('report', report)
    if (scene) {
      save('film', scene.film)
      save('stage', scene.stage, true)
      save('body', scene.plan, true)
      save('rig', scene.rig, true)
      save('art', scene.base)
      save('voices', scene.voices)
      await (await import('./editor.mts')).editor(out, scene)
    }
  }
  console.log(
    JSON.stringify({
      revision: report.revision,
      frames: report.samples.length,
      switches: report.switches,
    }),
  )
}
