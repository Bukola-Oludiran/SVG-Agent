import {
  mkdirSync,
  readFileSync as read,
  writeFileSync as write,
} from 'node:fs'
import { join } from 'node:path'
import { parseFilm, totalFrames } from '../../src/film/core.ts'
import { cut, rows, soundtrack } from './cut.mjs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const [audio, out] = process.argv.slice(2)
const film = cut(audio)
assert.equal(totalFrames(film), 7200)
assert.equal(film.shots.length, rows.length)
mkdirSync(out)
const save = (f, d) => write(join(out, f), JSON.stringify(d))
save('first.json', film)
save('storyboard.json', rows)
save('mix.json', soundtrack(audio))
console.log(
  film.shots.length,
  'shots',
  totalFrames(film),
  'frames',
  createHash('sha256')
    .update(read(join(out, 'first.json')))
    .digest('hex'),
)
