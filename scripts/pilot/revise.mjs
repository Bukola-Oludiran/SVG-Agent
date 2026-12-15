import { readFileSync as read, writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { parseFilm, totalFrames } from '../../src/film/core.ts'
import assert from 'node:assert/strict'
const [edit, request, commitment] = process.argv.slice(2)
const hash = (data) => createHash('sha256').update(data).digest('hex')
const source = read(join(edit, 'first.json'))
const original = parseFilm(JSON.parse(source))
const raw = read(request)
assert.equal(hash(raw), read(commitment, 'utf8').trim())
const { at, strength, direction } = JSON.parse(raw)
assert.equal(at, 182)
assert.equal(strength, 1.12)
assert.equal(
  direction,
  'Emphasize the pause. Drift closer to the speaker and hold the final look.',
)
const final = structuredClone(original)
const shot = final.shots.find((s) => s.id === 's' + at)
const previous = shot.camera
shot.camera = [
  previous[0],
  {
    frame: 31,
    x: 531,
    y: 330,
    scale: previous[0].scale * strength,
    ease: 'hold',
  },
]
const revised = parseFilm(final)
assert.equal(totalFrames(revised), 7200)
const delta = original.shots.filter(
  (s, i) => JSON.stringify(s) !== JSON.stringify(revised.shots[i]),
)
assert.deepEqual(
  delta.map((s) => s.id),
  [shot.id],
)
const revision = JSON.stringify(revised)
const receipt = {
  direction,
  id: shot.id,
  from: shot.motionStartFrame,
  toExclusive: shot.motionStartFrame + shot.durationFrames,
  base: hash(source),
  revision: hash(revision),
  before: previous,
  after: shot.camera,
}
save(join(edit, 'revised.json'), revision, { flag: 'wx' })
save(join(edit, 'change.json'), JSON.stringify(receipt, null, 2), {
  flag: 'wx',
})
console.log(receipt)
