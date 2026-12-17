import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const checkout = fileURLToPath(new URL('../..', import.meta.url))
export const skill = 'svg-agent-image-to-rig'
export const version = 'M101.1'
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
export const engine = JSON.parse(readFileSync(join(checkout, 'package.json'), 'utf8')).version

function fingerprint(root, dir = '') {
  const entries = []
  for (const file of readdirSync(join(root, dir)).sort()) {
    const name = join(dir, file)
    const path = join(root, name)
    const stat = lstatSync(path)
    if (stat.isDirectory()) entries.push(...fingerprint(root, name))
    else if (stat.isFile()) entries.push([name, sha256(readFileSync(path)), Boolean(stat.mode & 0o111)])
    else throw new Error('Unexpected skill link or special file')
  }
  return entries
}

export function checkRelease(installed) {
  const source = join(checkout, 'optional-skills', skill)
  const expected = fingerprint(source)
  const actual = fingerprint(installed)
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Optional skill drift. Refresh the isolated copy.')
  const metadata = readFileSync(join(installed, 'agents/openai.yaml'), 'utf8')
  if (!/^policy:\n  allow_implicit_invocation: false\s*$/.test(metadata.slice(metadata.indexOf('policy:'))) ||
      !actual.some(([name, , executable]) => name === 'scripts/image-rig.sh' && executable) ||
      !actual.some(([name]) => name === 'SKILL.md')) throw new Error('Incomplete or implicitly enabled skill')
  return { skill, version, engine, sha256: sha256(JSON.stringify(actual)), explicitOnly: true }
}
