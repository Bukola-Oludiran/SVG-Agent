import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { parseProject } from '../../src/motion/core'
import { bakeActing, compareActing } from '../../src/characters/expressive'
const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'))
const schema = z
  .object({
    base: z.unknown(),
    rig: z.unknown(),
    plan: z.unknown(),
    stage: z.unknown(),
    recipe: z.unknown(),
  })
  .strict()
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
      'film acting demo NEW_DIR [EDIT] | acting inspect SOURCE EDIT | acting bake SOURCE EDIT NEW_DIR',
    )
  const out = demo ? a! : c!
  if (!inspect && existsSync(out)) throw Error('Choose a new output directory')
  const scene = demo ? await import('./demo.mts') : undefined
  const original = scene?.catchSource()
  const { base, rig, plan, stage, recipe } = original ?? schema.parse(read(a!))
  const bake = (edit: unknown) =>
    bakeActing(parseProject(base), rig, plan, stage, recipe, edit)
  const reference = bake({ strength: 0 }),
    result = bake(b ? read(b) : scene?.exaggerated)
  const { report, project, edit } = result
  const checks = compareActing(reference.report, report)
  if (!inspect) {
    mkdirSync(out, { recursive: true })
    const save = (name: string, data: unknown, pretty = false) =>
      writeFileSync(
        join(out, name + '.json'),
        JSON.stringify(data, null, pretty ? 2 : 0) + '\n',
        { flag: 'wx' },
      )
    save('source', { base, rig, plan, stage, recipe })
    save('edit', edit, true)
    save('reference.report', reference.report, true)
    save('report', report, true)
    save('project', project)
    save('motion', project.motion)
    if (original) {
      const { filmFor } = await import('./score.mts')
      const film = filmFor(project)
      save('film', film)
      save('restrained.film', filmFor(reference.project))
      await (await import('./editor.mts')).editor(out, original, edit, film)
    }
  }
  console.log(
    JSON.stringify({
      ...checks,
      revision: report.revision,
      grips: report.grips,
      plants: report.plants,
      edit,
    }),
  )
}
