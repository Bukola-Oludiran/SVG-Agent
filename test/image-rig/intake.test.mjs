import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, mkdirSync, renameSync, readFileSync, readdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { fixture, recorder } from './fixture.mjs'
import { inspectPng } from '../../scripts/image-rig/png.mjs'

const create = ['--mode', 'import', '--use', 'prop']
const generate = ['--mode', 'generate', '--use', 'prop', '--budget']
const k = 'lamp/v1'

test('offline import, exact bytes, source crop, restart, sealed revision and parent', t => {
  const { ok, fail, png } = fixture(t)
  const original = readFileSync(png)
  const { dir } = ok('init', k, ...create)
  fail('init', k, ...create)
  fail('reserve', k, '--provider', 'stub', '--prompt', 'x')
  const { metadata, input } = ok('ingest', k, '--file', png)
  assert.deepEqual(readFileSync(join(dir, input)), original)
  assert.equal(metadata.alpha, 'preserved')
  assert.deepEqual(metadata.palette, ['#0000ff', '#ff0000'])
  fail('ingest', k, '--file', png)
  unlinkSync(png)
  const state = ok('status', k)
  assert.equal(state.next, 'accept')
  assert.equal(state.attempts, 0)
  const hash = state.candidates[0].sha256
  fail('accept', k, '--hash', '0'.repeat(64))
  fail('accept', k, '--hash', hash, '--crop', '4,0,3,3')
  const { accepted } = ok('accept', k, '--hash', hash, '--crop', '0,0,2,3')
  assert.deepEqual(accepted.source.palette, ['#ff0000'])
  assert.equal(accepted.source.sha256, metadata.sha256)
  assert.deepEqual(ok('status', k).accepted, accepted)
  fail('accept', k, '--hash', hash)
  fail('ingest', k, '--file', join(dir, input))
  assert.equal(ok('init', 'lamp/v2', ...create, '--parent', k).request.parent, k)
  fail('init', 'other/v2', ...create, '--parent', k)
  writeFileSync(join(dir, input), original.subarray(0, 50))
  fail('status', k)
})

test('no calls after a failed provider or a restart, one attempt per reservation', t => {
  const { ok, fail, png } = fixture(t)
  const host = recorder(ok, png)
  ok('init', k, ...generate, '2')
  fail('ingest', k, '--candidate', '1', '--file', png)
  assert.throws(() => host.generate(k, true), /Interrupted/)
  assert.equal(ok('status', k).next, 'recover-saved-image')
  const { metadata } = host.generate(k)
  assert.equal(ok('status', k).remaining, 0)
  fail('reserve', k, '--provider', 'stub', '--prompt', 'third')
  const selected = ok('accept', k, '--candidate', '2', '--hash', metadata.sha256)
  assert.equal(selected.accepted.generation.candidate, 2)
  assert.equal(ok('status', k).next, 'ready-for-trace')
  assert.equal(host.calls.length, 2)
})

test('bad job keys, unknown options and invalid budgets fail before any directory is made', t => {
  const { fail, production, root } = fixture(t)
  for (const path of [production, '../production/v1', 'x/v1/../../production', 'x/v1/extra', 'x/..', 'x\\v1'])
    fail('init', path, ...create)
  fail('init', k, ...create, '--output', production)
  fail('init', k, ...create, '--budget', '1')
  fail('init', k, ...generate, '1', '--budget', '10')
  for (const n of ['-1', '0', '1.2', '11']) fail('init', k, ...generate, n)
  assert.equal(existsSync(root), false)
  assert.deepEqual(readdirSync(production), ['reference.png'])
})

test('links to a protected tree fail at the root, project, input folder and file', t => {
  const { ok, fail, production, repo, root, png } = fixture(t)
  const before = readFileSync(png)
  const out = join(repo, 'out')
  symlinkSync(production, out)
  fail('init', k, ...create)
  unlinkSync(out)
  mkdirSync(root, { recursive: true })
  symlinkSync(production, join(root, 'lamp'))
  fail('init', k, ...create)
  const { dir } = ok('init', 'box/v1', ...create)
  const inputs = join(dir, 'inputs')
  symlinkSync(png, join(inputs, '1.png'))
  fail('ingest', 'box/v1', '--file', png)
  unlinkSync(join(inputs, '1.png'))
  symlinkSync(png, join(dir, 'incoming'))
  fail('ingest', 'box/v1', '--file', join(dir, 'incoming'))
  renameSync(inputs, join(dir, 'saved'))
  symlinkSync(production, inputs)
  fail('ingest', 'box/v1', '--file', png)
  assert.deepEqual(readdirSync(production), ['reference.png'])
  assert.deepEqual(readFileSync(png), before)
})

test('damaged, blank and oversized images leave no new candidate', t => {
  const { ok, fail, png } = fixture(t)
  const { dir } = ok('init', k, ...create)
  const bytes = readFileSync(png)
  assert.throws(() => inspectPng(bytes, [2, 0, 1, 3]), /visible/)
  for (const image of [Buffer.from('html'), bytes.subarray(0, 40), Buffer.concat([bytes, bytes])]) {
    writeFileSync(png, image)
    fail('ingest', k, '--file', png)
  }
  bytes.writeUInt32BE(20000, 16)
  assert.throws(() => inspectPng(bytes), /Damaged/)
  bytes.writeUInt32BE(crc32(bytes.subarray(12, 29)), 29)
  assert.throws(() => inspectPng(bytes), /exceeds/)
  assert.deepEqual(readdirSync(join(dir, 'inputs')), [])
})
