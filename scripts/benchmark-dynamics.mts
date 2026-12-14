import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { compileDynamics, dynamicsSchema } from '../src/motion/secondary'
import { emptyMotion, type StudioProject } from '../src/motion/core'
const recipe = dynamicsSchema.parse(
  JSON.parse(readFileSync('examples/dynamics/lake.dynamics.json', 'utf8')),
)
recipe.duration = 60
recipe.gusts.push({ start: 30, end: 34, force: [250, -200] })
const text =
  '<svg xmlns="http://www.w3.org/2000/svg">' +
  [...recipe.chains, ...recipe.water]
    .flatMap((c) =>
      c.targets.map((t) => '<g id="' + t + '" data-motion-units="document"/>'),
    )
    .join('') +
  '</svg>'
const input: StudioProject = {
  version: 1,
  source: { kind: 'svg', text },
  asset: { kind: 'svg', source: text },
  motion: { ...emptyMotion(), previewDuration: 60 },
}
const original = compileDynamics(input, recipe)
recipe.gusts.at(-1)!.force = [720, -480]
const local = compileDynamics(input, recipe, original.cache)
const full = compileDynamics(input, recipe)
assert.ok(
  JSON.stringify(local.project) === JSON.stringify(full.project),
  'Rebuild mismatch',
)
assert.deepEqual(local.report.intervals, [{ first: 3600, last: 7200 }])
console.log(
  JSON.stringify(
    { full: full.report, local: local.report, identical: true },
    null,
    2,
  ),
)
