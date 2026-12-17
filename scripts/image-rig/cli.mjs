import { parseArgs } from 'node:util'
import { checkRelease } from './release.mjs'
import { init, reserve, ingest, accept, status, root } from './jobs.mjs'

const commands = new Map([
  ['init', [init, ['mode', 'use', 'budget', 'parent']]],
  ['reserve', [reserve, ['provider', 'prompt']]],
  ['ingest', [ingest, ['candidate', 'file']]],
  ['accept', [accept, ['candidate', 'hash', 'crop']]],
  ['status', [status, []]],
  ['perform', [async (key, options) => (await import('./performance.mjs')).perform(key, options),
    ['run', 'trace', 'plan']]],
  ['bind', [async (key, options) => (await import('./bind.mjs')).bind(key, options),
    ['run', 'repair', 'plan']]],
  ['repair', [async (key, options) => (await import('./repair.mjs')).repair(key, options),
    ['run', 'parts', 'plan', 'study']]],
  ['parts', [async (key, options) => (await import('./parts.mjs')).parts(key, options),
    ['run', 'trace', 'plan', 'backend']]],
  ['trace', [async (key, options) => (await import('./trace.mjs')).trace(key, options),
    ['run', 'backend', 'plan', 'select', 'compare']]],
])

async function run([skill, action, key, ...args]) {
  const release = checkRelease(skill)
  if (action === '--help') {
    if (key) throw new Error('Use --help without a job key')
    return { ...release, usage:'image-rig.sh COMMAND project/v1 [options]', standalone:['doctor','--version','--help'],
      options:Object.fromEntries([...commands].map(([name,[,flags]])=>[name,flags.map(f=>'--'+f)])),
      review:'Check pass, pending and issues before continuing. Read SKILL.md for command requirements.' }
  }
  if (action === '--version' || action === 'doctor') {
    if (key) throw new Error('Unexpected arguments')
    if (action === '--version') return release
    let vtracer = 'available'
    try { await import('@neplex/vectorizer') } catch { vtracer = 'unavailable (select --backend reference)' }
    return { ...release, node: process.version, root, vtracer, provider: 'external host only', next: 'init' }
  }
  if (!commands.has(action) || !key) throw new Error('Use doctor, --version or init|reserve|ingest|accept|status|trace|parts|repair|bind|perform project/v1')
  const [handler, names] = commands.get(action)
  const options = Object.fromEntries(names.map(name => [name, { type: 'string' }]))
  const { values, tokens } = parseArgs({ args, options, strict: true, tokens: true })
  const flags = tokens.filter(t => t.kind === 'option').map(t => t.name)
  if (new Set(flags).size !== flags.length) throw new Error('Duplicate option')
  return handler(key, values)
}

try {
  console.log(JSON.stringify({ ok: true, ...await run(process.argv.slice(2)) }))
} catch (error) {
  console.log(JSON.stringify({ ok: false, error: error.message, next: 'inspect-inputs' }))
  process.exitCode = 1
}
