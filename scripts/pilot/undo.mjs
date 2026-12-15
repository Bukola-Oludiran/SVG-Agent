import { readFileSync as read, writeFileSync as save } from 'node:fs'
import { createHash } from 'node:crypto'
import { parseFilm } from '../../src/film/core.ts'
import assert from 'node:assert/strict'
const [file, change, out] = process.argv.slice(2)
const hash = (data) => createHash('sha256').update(data).digest('hex')
const receipt = JSON.parse(read(change))
const bytes = read(file)
assert.equal(hash(bytes), receipt.revision, 'Stale edit')
const restored = parseFilm(JSON.parse(bytes))
const shot = restored.shots.find((s) => s.id === receipt.id)
assert.deepEqual(shot.camera, receipt.after)
shot.camera = receipt.before
const original = JSON.stringify(parseFilm(restored))
assert.equal(hash(original), receipt.base, 'Different parent')
save(out, original, { flag: 'wx' })
console.log('Restored', hash(original))
