import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { build } from 'esbuild'
import { adaptClip, collectionSchema, type Entry, type Library } from './motion'
import { learnAction, retargetAction } from '../../src/characters/actions'
import { importReference } from '../../src/characters/reference'
import { importData } from '../../src/project/schema'
import { restore, repaired, gaps } from './repair'
import { actionSchema } from '../../src/motion/ik'

const [source, destination, corrections] = process.argv.slice(2)
if (!source || !destination)
  throw Error(
    'Usage: npm run kit:library -- extracted.json NEW_FOLDER [EDITS.json]',
  )
const read = (path: string) => readFileSync(path, 'utf8')
const json = (path: string) => JSON.parse(read(path))
const entries = collectionSchema.parse(json(source)).map(adaptClip)
const out = resolve(destination)
mkdirSync(out)
const write = (name: string, value: unknown) =>
  writeFileSync(
    join(out, name),
    typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    { flag: 'wx' },
  )
for (const d of ['references', 'recipes', 'study']) mkdirSync(join(out, d))
function rig(name: 'fox' | 'robot') {
  const profile = json('examples/repertoire/' + name + '.json')
  const rest = importData(
    read(
      name === 'robot'
        ? 'examples/pickup/cafe.svg'
        : 'examples/repertoire/fox.svg',
    ),
  )
  if (!('motion' in rest)) throw Error('Expected a rest project')
  write(name + '.rest.project.json', rest)
  write(name + '.character.json', profile)
  return { rest, profile }
}
const rigs = { robot: rig('robot'), fox: rig('fox') }
const data: Library = { entries, rigs }
if (corrections) data.corrections = json(corrections)
const edits = corrections ? restore(data, data.corrections) : new Map()
const adjusted = entries.map((e) => ({
  ...e,
  recipe: repaired(e, edits.get(e.recipe.id) ?? []),
}))
const rows = adjusted.map((e) => {
  const { reference, ...meta } = e.clip
  write('references/' + reference.id + '.json', reference)
  write('recipes/' + reference.id + '.json', e.recipe)
  const solves = (['robot', 'fox'] as const).map((name) => {
    const { rest, profile } = rigs[name]
    const raw = importReference(rest, profile, reference, { smoothing: 3 })
    const mapped = retargetAction(rest, profile, e.recipe)
    return {
      name,
      rawFreeReachFailures: raw.report.failures.length,
      adaptedFailures: mapped.report.failures.length,
      maxError: mapped.report.maxError,
    }
  })
  return {
    id: reference.id,
    ...meta,
    frames: reference.samples.length,
    assumedFps: reference.fps,
    coverage: e.coverage,
    longestGap: e.longestGap,
    reviewNeeded: e.reviewNeeded,
    occlusions: e.occlusions,
    editable: gaps(e),
    pins: edits.get(e.recipe.id) ?? [],
    solves,
  }
})
write('index.json', rows)

// Match the clock and labeled contact window of two non-calibration cases.
// The baseline only uses the original authored pickup, never the KIT wrist.
function studyCase(entry: Entry, name: 'robot' | 'fox', id: string) {
  const { reference, active } = entry.clip
  const { rest, profile } = rigs[name]
  const final = retargetAction(rest, profile, entry.recipe)
  const original = actionSchema.parse(json('examples/pickup/action.json'))
  const last = reference.samples.length - 1
  const { start, end } = active
  const baseline = actionSchema.parse({
    ...original,
    fps: reference.fps,
    grip: { ...original.grip, start, end },
    keys: [
      { frame: 0, point: original.keys[0]!.point, ease: 'sine.inOut' },
      ...original.keys
        .filter((k) => k.frame >= 46 && k.frame <= 121)
        .map((k) => ({
          ...k,
          frame: Math.round(start + ((k.frame - 46) * (end - 1 - start)) / 75),
        })),
      { frame: end, point: original.grip!.handle, ease: 'sine.inOut' },
      { frame: last, point: original.keys.at(-1)!.point },
    ],
  })
  const keyed = retargetAction(
    rest,
    profile,
    learnAction(baseline, rigs.robot.profile, reference),
  )
  const file = (suffix: string, value: unknown) =>
    write('study/' + id + suffix + '.json', value)
  file('.rest.project', rest)
  file('.character', profile)
  file('.keyed.action', keyed.action)
  file('.action', final.action)
  file('-take', reference)
  file('-settings', { smoothing: 3, grip: active })
  return { id, reference: id + '-take', settings: id + '-settings' }
}
const a = adjusted.find((e) => e.recipe.id === 'drink-s5-t2')
const b = adjusted.find((e) => e.recipe.id === 'drink-s6-t8')
if (a && b)
  write('study/study.json', {
    version: 1,
    study: 'kit-toast-' + a.recipe.fps,
    independent: true,
    minReviewers: 3,
    cases: [studyCase(a, 'robot', 'case01'), studyCase(b, 'fox', 'case02')],
  })
const bundle = await build({
  entryPoints: ['scripts/kit/gallery.ts'],
  platform: 'browser',
  format: 'iife',
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  legalComments: 'eof',
})
write(
  'index.html',
  read('scripts/kit/gallery.html').replace(
    '<!--LIBRARY-->',
    () =>
      '<script type="application/json" id="library">' +
      JSON.stringify(data).replaceAll('<', '\\u003c') +
      '</script><script>' +
      bundle.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  ),
)
write('GUIDE.md', read('docs/KIT.md'))
console.log(
  JSON.stringify({
    clips: rows.length,
    flagged: rows.filter((r) => r.reviewNeeded).length,
    adapted: rows.length * 2,
    study: Boolean(a && b),
  }),
)
