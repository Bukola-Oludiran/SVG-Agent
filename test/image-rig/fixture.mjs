import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { checkout, skill } from '../../scripts/image-rig/release.mjs'

export function fixture(t) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'image-rig-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const profile = join(dir, 'profile')
  const production = join(dir, 'production')
  const repo = join(dir, 'checkout')
  const root = join(repo, 'out/image-to-rig')
  for (const p of [profile, production, repo]) mkdirSync(p)
  for (const path of ['package.json', 'scripts/shot-handoff.mts', 'scripts/image-rig', 'optional-skills/' + skill])
    cpSync(join(checkout, path), join(repo, path), { recursive: true })
  symlinkSync(join(checkout, 'node_modules'), join(repo, 'node_modules'), 'dir')
  symlinkSync(realpathSync(join(checkout, 'src')), join(repo, 'src'), 'dir')
  const png = join(production, 'reference.png')
  const artwork = '<svg xmlns="http://www.w3.org/2000/svg" width="6" height="3">' +
    '<rect width="2" height="3" fill="red" opacity=".5"/><rect x="3" width="3" height="3" fill="blue"/></svg>'
  writeFileSync(png, new Resvg(artwork).render().asPng())
  const source = join(repo, 'optional-skills', skill)
  const installed = join(profile, 'skills', skill)
  const env = { PATH: process.env.PATH, HOME: dir, CODEX_HOME: profile, SVG_AGENT_DIR: repo }
  function run(path, success, ...args) {
    const result = spawnSync(join(path, 'scripts/image-rig.sh'), args, { cwd: production, env, encoding: 'utf8' })
    assert.equal(result.status, success ? 0 : 1, result.stderr + result.stdout)
    const report = JSON.parse(result.stdout)
    assert.equal(report.ok, success)
    return report
  }
  return { profile, production, repo, source, installed, png, env, root, run,
    ok: (...args) => run(source, true, ...args), fail: (...args) => run(source, false, ...args) }
}

// The host owns the provider. A failed reservation never reaches this recorder.
export function recorder(ok, png) {
  const calls = []
  return { calls, generate(key, fail = false) {
    const { reservation } = ok('reserve', key, '--provider', 'stub', '--prompt', 'A red and blue study')
    calls.push(reservation)
    if (fail) throw new Error('Interrupted provider')
    return ok('ingest', key, '--file', png, '--candidate', String(reservation.candidate))
  } }
}
