// Check all four entry points from a throwaway installation. Never edit the
// active Codex folder. The checkout's existing --version checks every resource.
import { cpSync, rmSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir, homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { skillVersion } from './release.mjs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../../', import.meta.url))
const source = join(root, 'skills')
const installed = resolve(process.argv[2] || join(homedir(), '.codex/skills'))
const work = mkdtempSync(join(tmpdir(), 'svg-bundle-'))
process.on('exit', () => rmSync(work, { recursive: true, force: true }))
const roles = ['draw', 'rig', 'animate', 'direct']
const scratch = join(work, 'home/.codex/skills')
mkdirSync(scratch, { recursive: true })
const env = { ...process.env, SVG_AGENT_DIR: root, HOME: join(work, 'home') }
const folder = (role) => 'svg-agent-' + role
const entry = (role) =>
  role === 'draw'
    ? 'draw.sh'
    : 'scripts/' + (role === 'direct' ? 'film' : role) + '.sh'
for (const role of roles)
  cpSync(join(installed, folder(role)), join(scratch, folder(role)), {
    recursive: true,
  })
// Authenticate the copy against the checkout before invoking its wrappers.
execFileSync(process.execPath,[join(root,'scripts/rehearsal/skills.mjs'),scratch],{env, cwd:work})
let manifest
for (const directory of [source, scratch]) {
  for (const role of roles) {
    const output = execFileSync(
      join(directory, folder(role), entry(role)),
      ['--version'],
      { cwd: work, env, encoding: 'utf8' },
    )
    const rows = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    assert.deepEqual(
      rows.map((row) => row.name),
      roles.map(folder),
    )
    assert(rows.every((row) => row.files > 0 && row.drift.length === 0))
    manifest ??= rows
    assert.deepEqual(rows, manifest)
  }
}
const bundle = createHash('sha256')
  .update(JSON.stringify(manifest.map((row) => [row.name, row.sha256])))
  .digest('hex')
assert(manifest.every((row) => row.version === skillVersion && row.bundle === bundle))
// Prove a wrapper catches drift in another role, including references.
writeFileSync(join(scratch, folder('animate'), 'references/shot.md'), 'drift')
assert.throws(
  () =>
    execFileSync(join(scratch, folder('draw'), entry('draw')), ['--version'], {
      cwd: work,
      env,
      stdio: 'pipe',
    }),
  (err) =>
    err.status === 1 && String(err.stdout).includes('references/shot.md'),
)
console.log(
  JSON.stringify(
    { version: skillVersion, bundle, manifest, wrappers: 8, driftRejected: true },
    null,
    2,
  ),
)
