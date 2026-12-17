import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkout, skill } from '../../scripts/image-rig/release.mjs'
import { fixture, recorder } from './fixture.mjs'

const production = ['svg-agent-draw/draw.sh', 'svg-agent-rig/scripts/rig.sh',
  'svg-agent-animate/scripts/animate.sh', 'svg-agent-direct/scripts/film.sh']
const scriptPath = 'svg-agent-script/scripts/clock_script.py'
const hasScript = existsSync(join(checkout, 'skills', scriptPath))
const routes = JSON.parse(readFileSync(join(checkout, 'examples/image-rig/routes.json')))
const install = ({ source, installed }) => cpSync(source, installed, { recursive: true })
function setup(t) {
  const f = fixture(t)
  cpSync(realpathSync(join(checkout, 'skills')), join(f.profile, 'skills'), { recursive: true })
  return f
}

test('production wrappers match before, during and after an independent skill installation', t => {
  const f = setup(t)
  if (!hasScript) t.diagnostic('Separate script skill unavailable. Checking the four M96 wrappers only.')
  function check() {
    const paths = join(f.profile, 'skills')
    const cmd = (name, ...args) => execFileSync(join(paths, name), args, {
      encoding: 'utf8', cwd: f.production, env: { ...f.env, SVG_AGENT_DIR: checkout },
    })
    const releases = production.map(name => cmd(name, '--version'))
    const script = hasScript && execFileSync('python3', [join(paths, scriptPath), '--help'],
      { cwd: f.production, env: f.env, encoding: 'utf8' })
    assert.equal(new Set(releases).size, 1)
    return { releases, script }
  }
  const before = check()
  install(f)
  assert.deepEqual(check(), before)
  assert.deepEqual(f.run(f.installed, true, '--version'), f.ok('--version'))
  assert.equal(f.run(f.installed, true, 'doctor').explicitOnly, true)
  writeFileSync(join(f.installed, 'SKILL.md'), 'changed')
  assert.match(f.run(f.installed, false, 'init', 'box/v1', '--use', 'prop', '--mode', 'import').error, /drift/)
  rmSync(f.installed, { recursive: true })
  assert.deepEqual(check(), before)
  assert.equal(existsSync(f.root), false)
})

// This is a deterministic host simulation. Model interpretation is reserved for M104.
test('explicit requests only, recording stub, no implicit reference uploads', t => {
  const f = setup(t)
  install(f)
  const run = (...args) => f.run(f.installed, true, ...args)
  const provider = recorder(run, f.png)
  const source = readFileSync(f.png)
  for (const route of routes) {
    const explicit = route.request.split(' ').includes('$' + skill)
    assert.equal(explicit, Boolean(route.mode))
    if (!explicit) {
      assert.equal(provider.calls.length, 0)
      assert.equal(existsSync(f.root), false)
      continue
    }
    const key = route.project + '/v1'
    const generated = route.mode === 'generate'
    run('init', key, '--mode', route.mode, '--use', route.use, '--budget', generated ? '1' : '0')
    const result = generated ? provider.generate(key) : run('ingest', key, '--file', f.png)
    run('accept', key, '--hash', result.metadata.sha256)
    assert.equal(run('status', key).attempts, generated ? 1 : 0)
    assert.deepEqual(readFileSync(f.png), source)
  }
  assert.equal(provider.calls.length, 1)
})

const codex = process.env.IMAGE_RIG_CODEX
test('Codex omits optional skill from model context with the installed policy', { skip: !codex }, t => {
  const f = setup(t)
  const prompt = route => {
    const args = ['debug', 'prompt-input', route.request]
    if (route.reference) args.push('--image', f.png)
    const raw = execFileSync(codex, args, { cwd: f.production, env: f.env, encoding: 'utf8' })
    return JSON.stringify(JSON.parse(raw).filter(item => item.role !== 'user'))
  }
  const first = routes[0]
  assert.ok(!prompt(first).includes(skill))
  install(f)
  for (const route of routes.filter(item => !item.mode)) {
    const input = prompt(route)
    for (const name of ['animate', 'draw', 'direct', 'rig', ...(hasScript ? ['script'] : [])]) assert.ok(input.includes('svg-agent-' + name))
    assert.ok(!input.includes(skill))
  }
  // Positive control in the disposable profile. Prove that the host found the package.
  const metadata = join(f.installed, 'agents/openai.yaml')
  writeFileSync(metadata, readFileSync(metadata, 'utf8').replace('invocation: false', 'invocation: true'))
  assert.ok(prompt(first).includes(skill))
  rmSync(f.installed, { recursive: true })
  assert.ok(!prompt(first).includes(skill))
  assert.equal(existsSync(f.root), false)
})
