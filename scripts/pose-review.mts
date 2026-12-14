import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { parseProject } from '../src/motion/core'
import { inspectInterval, bakeInterval } from '../src/characters/inbetweens'

const [out, replay] = process.argv.slice(2)
if (!out)
  throw Error('Usage: scripts/pose-review.mts <new.html> [replay-order.json]')
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const order = replay ? read(replay) : [randomInt(2), randomInt(2)]
if (
  !Array.isArray(order) ||
  order.length !== 2 ||
  order.some((i) => i !== 0 && i !== 1)
)
  throw Error('Expected two A/B indices')
const studies = ['reach', 'walk'].map((name, i) => {
  const root = 'examples/poses/' + name
  const input = parseProject(read(root + '.project.json')),
    plan = read(root + '.poses.json')
  if (input.asset.kind !== 'svg') throw Error('Expected SVG')
  const result = bakeInterval(input, plan)
  const variants = [
    result.project.motion,
    inspectInterval(input, plan, { straight: true, cache: result.cache })
      .project.motion,
  ]
  if (order[i]) variants.reverse()
  return {
    name,
    art: input.asset.source,
    variants,
    repaired: order[i],
    corrected: result.report.corrected.length,
  }
})
const code = (
  await build({
    entryPoints: ['scripts/poses/review.ts'],
    bundle: true,
    write: false,
    minify: true,
  })
).outputFiles[0]!.text
const template = readFileSync('scripts/poses/review.html', 'utf8')
const html = template
  .replace(
    '<script id="data" type="application/json"></script>',
    () =>
      '<script id="data" type="application/json">' +
      JSON.stringify(studies).replaceAll('<', '\\u003c') +
      '</script>',
  )
  .replace(
    '<script src="review.js"></script>',
    () => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
writeFileSync(out, html, { flag: 'wx' })
