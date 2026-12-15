import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { inspectStage } from '../../src/spatial/compile'
import { fingerprint } from '../../src/film/continuity/schema'
import { json, reopen } from './workflow.mts'
import { setupScene, length } from './scene.mts'

const root = process.argv[2]
if (!root) throw Error('Pass a completed rehearsal directory')
const edition = (name: string) => reopen(join(root, name))
const first = edition('v1'),
  pickup = edition('v2'),
  pause = edition('v3'),
  restored = edition('v4')
assert.equal(restored.lock.film, pickup.lock.film)
assert(
  readFileSync(join(root, 'v2/film.json')).equals(
    readFileSync(join(root, 'v4/film.json')),
  ),
)
function compare(
  a: ReturnType<typeof edition>,
  b: ReturnType<typeof edition>,
  index: number,
  start: number,
  end: number,
) {
  assert.equal(b.recipe.history.parent, a.lock.film)
  assert.notEqual(a.lock.film, b.lock.film)
  const protectedContent = ({ film, recipe }: ReturnType<typeof edition>) => {
    const project = film.projects.stage!
    const { motion } = project
    const { audio } = film
    const take = recipe.timeline[index].take
    const hash = audio!.sources.find((s) => s.id === take)!.hash
    const tracks = motion.tracks.map((t) =>
      t.target.startsWith('box-lip-')
        ? {
            ...t,
            keys: t.keys.filter(
              (k) => k.time * 24 < start || k.time * 24 > end,
            ),
          }
        : t,
    )
    return fingerprint({
      ...film,
      projects: {
        ...film.projects,
        stage: { ...project, motion: { ...motion, tracks } },
      },
      audio: {
        ...audio,
        cues: audio!.cues.filter((c) => c.id !== take),
        clips: audio!.clips.filter((c) => c.id !== take),
        sources: audio!.sources.filter((s) => s.id !== take),
        media: audio!.media.filter((m) => m.hash !== hash),
      },
    })
  }
  assert.equal(
    protectedContent(a),
    protectedContent(b),
    'Change outside pickup window',
  )
  assert.notEqual(
    fingerprint(a.film.projects.stage!.motion),
    fingerprint(b.film.projects.stage!.motion),
  )
  assert.notEqual(fingerprint(a.film.audio), fingerprint(b.film.audio))
}
compare(first, pickup, 7, 384, 422)
compare(pickup, pause, 3, 194, 216)
const {
  setup: { base, rig, plan, stage },
} = setupScene()
const contact = (binding: { point: [number, number] }) => {
  rig.props[0]!.handles[0]!.point = binding.point
  const { report } = inspectStage(base, rig, plan, stage)
  return report
}
const before = contact(
  JSON.parse(
    readFileSync(
      new URL('../../examples/rehearsal/binding.json', import.meta.url),
      'utf8',
    ),
  ),
)
const after = contact(json(join(root, 'fixed.json')))
assert(!before.ok && after.ok && after.grips === length)
console.log(
  JSON.stringify(
    {
      before,
      after,
      pickup: pickup.lock.film,
      undo: restored.lock.film,
      protectedContent: 'unchanged',
    },
    null,
    2,
  ),
)
