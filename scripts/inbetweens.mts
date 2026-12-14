import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseProject } from '../src/motion/core'
import { inspectInterval } from '../src/characters/inbetweens'
import { intervalSchema } from '../src/characters/interval'

const [art, source, out, ...args] = process.argv.slice(2)
if (!art || !source || !out || ![0, 2].includes(args.length))
  throw Error(
    'Usage: scripts/inbetweens.mts <project.json> <poses.json> <new folder> [first last]',
  )
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const input = parseProject(read(art)),
  plan = intervalSchema.parse(read(source))
const range: [number, number] = args.length
  ? [Number(args[0]), Number(args[1])]
  : [0, plan.keys.at(-1)!.frame]
const result = inspectInterval(input, plan, { range })
const straight = inspectInterval(input, plan, {
  straight: true,
  range,
  cache: result.cache,
})
const { failures, maxError, corrected } = result.report
const blocked =
  failures.some((f) => f.frame >= range[0] && f.frame <= range[1]) ||
  maxError > 1
mkdirSync(out)
function write(name: string, data: unknown) {
  writeFileSync(join(out!, name + '.json'), JSON.stringify(data) + '\n', {
    flag: 'wx',
  })
}
write('original.project', input)
write('motion.poses', plan)
write('straight.project', straight.project)
write('report', {
  ...result.report,
  correctedFrames: corrected.length,
  straightError: straight.report.maxError,
  blocked,
})
write(blocked ? 'preview.project' : 'baked.project', result.project)
console.log(
  JSON.stringify({
    blocked,
    correctedFrames: corrected.length,
    maxError,
    misses: failures.length,
  }),
)
if (blocked) process.exitCode = 2
