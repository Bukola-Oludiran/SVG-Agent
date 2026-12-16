import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { buildShot, reviseShot } from '../scripts/shot-handoff.mts'
import { attachSound, toWav } from '../scripts/film-audio.mts'
import { fileURLToPath } from 'node:url'
import { mediaHash, mixSound } from '../src/film/audio'
import { fingerprint } from '../src/film/continuity/schema'

const file = (s: string) =>
  fileURLToPath(
    new URL('../examples/performance/phase-7/retakes/' + s, import.meta.url),
  )
const read = (s: string) => readFileSync(file(s), 'utf8')
const json = (s: string) => JSON.parse(read(s + '.json'))
const art = read('source/art.svg')
function build(source: string, motion: string) {
  return buildShot(
    source,
    json(motion),
    json('source/shot'),
    json('source/exposures'),
  )
}
it('rebuilds the four-frame eye change and local stripe from the accepted source', async () => {
  const film = build(art, 'source/motion')
  const { parent, revision, moves, timingFrames } = json('record')
  expect(fingerprint(film)).toEqual(parent)
  const changed = reviseShot(film, parent, json('edit'))
  expect(fingerprint(changed.film)).toBe(revision)
  expect(changed.moves).toEqual(moves)
  expect(changed.timingFrames).toEqual(timingFrames)
  expect(changed.moves).toHaveLength(16)
  expect(changed.moves.every((k) => k.to === k.from + 4)).toBe(true)
  expect(changed.film.shots).toEqual(film.shots)
  for (const version of [film, changed.film]) {
    const master = await attachSound(version, file('source/sound.json'))
    expect(mediaHash(toWav(mixSound(master, master.audio!)))).toBe(
      json('proof').mix,
    )
  }
})
it('keeps the planted drawing error separate from timing', () => {
  const broken = art.replace(
    'id="winding">',
    'id="winding" transform="translate(0 -43)">',
  )
  expect(broken).not.toBe(art)
  const blocked = build(broken, 'blocking')
  const fixed = build(art, 'blocking')
  expect(blocked.projects.study!.motion).toEqual(fixed.projects.study!.motion)
  expect(blocked.shots[0]!.durationFrames).toBe(192)
  expect(fingerprint(blocked)).not.toEqual(fingerprint(fixed))
})
