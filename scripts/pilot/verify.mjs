import { readFileSync as read } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { parseFilm, evaluateFilm, totalFrames } from '../../src/film/core.ts'
import { compileMotion } from '../../src/motion/core.ts'
const [edit, sound, before, after] = process.argv.slice(2)
const load = (dir, file) => JSON.parse(read(join(dir, file)))
const frameSets = [before, after].map((dir) => load(dir, 'frames.json'))
const films = ['first', 'revised'].map((name, i) => {
  const bytes = read(join(edit, name + '.json'))
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    frameSets[i].film,
  )
  const film = parseFilm(JSON.parse(bytes))
  assert.equal(totalFrames(film), 7200)
  assert.equal(film.shots.length, 92)
  for (const project of Object.values(film.projects)) {
    const ids = Array.from(
      project.asset.source.matchAll(/ id="([^"]+)"/g),
      (m) => m[1],
    )
    assert.equal(ids.length, new Set(ids).size)
  }
  return film
})
const [old, film] = films
assert(
  read(join(edit, 'first.json')).equals(read(join(edit, 'restored.json'))),
  'Rollback failed',
)
assert.equal(frameSets[1].rendered, 1, 'Expected exactly one invalidated shot')

assert.deepEqual(old.projects, film.projects)
const compiled = Object.fromEntries(
  Object.entries(film.projects).map(([id, p]) => [id, compileMotion(p.motion)]),
)
const notes = load(edit, 'change.json')
const cues = load(sound, 'cues.json')
let unchanged = 0,
  changed = 0,
  grip = 0,
  docked = 0,
  voiceFrames = 0
const windows = []
for (const [i, s] of film.shots.entries()) {
  const [a, b] = frameSets.map((x) => x.plan[i])
  assert.equal(a.id, s.id)
  assert.equal(a.count, s.durationFrames)
  assert.equal(b.count, s.durationFrames)
  assert.equal(b.id, s.id)
  assert.equal(a.start, s.motionStartFrame)
  assert.equal(b.start, a.start)
  assert.equal(a.frames.length, s.durationFrames)
  assert.equal(b.frames.length, s.durationFrames)
  if (s.id === notes.id) {
    const changes = a.frames.flatMap((f, i) =>
      f === b.frames[i] ? [] : [a.start + i],
    )
    assert(changes.length >= 40)
    windows.push({
      id: s.id,
      first: changes[0],
      last: changes.at(-1),
      changed: changes.length,
    })
    changed += changes.length
  } else {
    assert.deepEqual(old.shots[i], s)
    assert.deepEqual(a, b)
    unchanged++
  }
}
assert.equal(unchanged, 91)
for (let frame = 0; frame < 7200; frame++) {
  const { projectId, motionTime: t, camera } = evaluateFilm(film, frame)
  assert(Math.abs(frame / 24 - t) < 1e-8)
  assert(camera.scale >= 1)
  if (!['room', 'rise', 'deck'].includes(projectId)) continue
  const vals = Object.fromEntries(
    compiled[projectId]
      .sample(t)
      .map((s) => [s.target + '-' + s.property, s.value]),
  )
  for (const actor of projectId === 'room' ? ['n', 'b'] : ['b']) {
    const count = Array.from(
      { length: 6 },
      (_, i) => vals[actor + 'lip' + i + '-visible'],
    ).reduce((a, b) => a + b, 0)
    assert.equal(count, 1)
  }
  if (t >= 210 && t < 224) {
    assert.equal(vals['bank-rotation'], 0)
    assert.equal(vals['hover-y'], 0)
    assert.equal(vals['travel-x'], -126)
    assert.equal(vals['travel-y'], -48)
    assert.equal(vals['arm2-rotation'], -90)
    grip++
  }
  if (t >= 250 && t < 259) {
    assert.equal(vals['dock-x'], 0)
    assert.equal(vals['dock-y'], 0)
    assert.equal(vals['dock-rotation'], 0)
    docked++
  }
}
for (const v of cues) {
  const shot = film.shots.find((s) => s.id === 's' + v.at)
  assert.equal(shot.notes, v.words)
  assert(v.end * 24 <= shot.motionStartFrame + shot.durationFrames + 0.01)
  if (
    (v.at >= 255 && v.at <= 259) ||
    v.speaker === 'J' ||
    v.speaker === 'D' ||
    shot.project === 'hall'
  )
    continue
  const id = v.speaker.toLowerCase()
  const tracks = compiled[shot.project]
  const start = Math.round((v.at + v.delay) * 24)
  let mouth = 0
  for (let f = start; f < v.end * 24; f++) {
    if (
      tracks
        .sample(f / 24)
        .some(
          (s) =>
            s.target.startsWith(id + 'lip') &&
            s.target !== id + 'lip0' &&
            s.value === 1,
        )
    )
      mouth++
  }
  assert(mouth > 0, 'Missing mouth movement on ' + v.at)
  voiceFrames += mouth
}
assert.equal(grip, 336)
assert.equal(docked, 216)
console.log(
  JSON.stringify(
    {
      frames: 7200,
      shots: 92,
      unchanged,
      changed,
      windows,
      grip,
      docked,
      voiceFrames,
      dialogueCues: cues.length,
      rollbackVerified: read(join(edit, 'first.json')).equals(
        read(join(edit, 'restored.json')),
      ),
    },
    null,
    2,
  ),
)
