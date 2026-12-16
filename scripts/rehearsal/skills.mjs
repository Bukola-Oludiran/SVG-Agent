import { skillVersion } from './release.mjs'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, lstatSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
const source = fileURLToPath(new URL('../../skills/', import.meta.url))
const dest = resolve(process.argv[2] || join(homedir(), '.codex', 'skills'))
function tree(dir, rel = '', out = {}) {
  if (!existsSync(dir)) return out
  for (const file of readdirSync(join(dir, rel)).sort()) {
    const key = join(rel, file),
      p = join(dir, key),
      s = lstatSync(p)
    if (s.isDirectory()) tree(dir, key, out)
    else
      out[key] = s.isFile()
        ? createHash('sha256').update(readFileSync(p)).digest('hex') +
          (s.mode & 0o111 ? '+x' : '')
        : 'unsafe'
  }
  return out
}
const results = []
for (const role of ['draw', 'rig', 'animate', 'direct']) {
  const name = 'svg-agent-' + role
  const a = tree(join(source, name)),
    b = tree(join(dest, name))
  const drift = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => a[k] !== b[k] || a[k] === 'unsafe',
  )
  if (!a['SKILL.md'] || drift.length) process.exitCode = 1
  results.push({
    version: skillVersion,
    name,
    sha256: createHash('sha256').update(JSON.stringify(a)).digest('hex'),
    files: Object.keys(a).length,
    drift,
  })
}
// One release identifier covers the complete ordered checkout, including
// the wrappers, their executable bits and all supporting references.
const bundle = createHash('sha256')
  .update(JSON.stringify(results.map((r) => [r.name, r.sha256])))
  .digest('hex')
for (const row of results) console.log(JSON.stringify({ ...row, bundle }))
