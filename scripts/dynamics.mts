import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { compileDynamics } from '../src/motion/secondary'
import { emptyMotion, parseProject } from '../src/motion/core'
const [input, source, out] = process.argv.slice(2)
if (!input || !source || !out)
  throw Error(
    'Usage: scripts/dynamics.mts <art.svg|project.json> <recipe.json> <new folder>',
  )
const text = readFileSync(input, 'utf8'),
  recipe = JSON.parse(readFileSync(source, 'utf8'))
const project = input.endsWith('.svg')
  ? {
      version: 1,
      source: { kind: 'svg', text },
      asset: { kind: 'svg', source: text },
      motion: { ...emptyMotion(), previewDuration: recipe.duration },
    }
  : JSON.parse(text)
const bake = compileDynamics(parseProject(project), recipe)
mkdirSync(out)
for (const [name, data] of Object.entries({
  'baked.project': bake.project,
  'motion.dynamics': bake.recipe,
  motion: bake.project.motion,
  report: bake.report,
}))
  writeFileSync(join(out, name + '.json'), JSON.stringify(data) + '\n', {
    flag: 'wx',
  })
console.log(JSON.stringify(bake.report))
