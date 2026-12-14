import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { passage, profile } from './fixture.mts'
import { ProjectStore } from '../../src/project/store'
import { digest } from '../../src/project/exchange'
import { openRenderer } from './renderer.mts'
import type { Plan } from '../../src/agent/film-direction'
import { protectedHash } from '../../src/project/direction'

function signature(plan: Plan) {
  return plan.actions
    .map((a) => {
      switch (a.kind) {
        case 'weather':
          return a.rule
        case 'camera':
          return [a.shot, a.value].join('/')
        case 'sound':
          return [a.clip, a.gain ?? 'mute'].join('/')
        case 'paint':
          return [a.shot, a.target, a.fill].join('/')
        case 'motion':
          return [a.shot, a.target, a.frame, a.frames].join('/')
        case 'visibility':
          return [a.shot, a.target, a.frame].join('/')
      }
    })
    .join(',')
}
const file = readFileSync(
  new URL('../../examples/direction/instructions.json', import.meta.url),
)
const frozen =
  '0a5ccf64c6a434e957380a03929f6457b5b3f34f091f74726a44eba0cb975e64'
assert.equal(digest(file), frozen)
const cases: [string, string, string | null][] = JSON.parse(file.toString())
const renderer = await openRenderer(480)
const dir = mkdtempSync(join(tmpdir(), 'direction-'))
try {
  const store = new ProjectStore(join(dir, 'store'))
  const { revision } = store.init(JSON.stringify(passage()))
  const original = store.export()
  if (!('shots' in original)) throw Error('Expected film')
  const rows = []
  let accepted = 0,
    paused = 0
  for (const [i, [family, instruction, expected]] of cases.entries()) {
    const request = { revision, requestId: 'case-' + i, instruction }
    const files = readdirSync(store.dir)
    const manifest = () => readFileSync(join(store.dir, 'manifest.json'))
    const before = manifest()
    try {
      const p = await store.previewDirection(profile, request, renderer.capture)
      assert.deepEqual(manifest(), before)
      if (expected === null) {
        assert.equal(p.status, 'clarify')
        assert.deepEqual(readdirSync(store.dir), files)
        assert.ok(p.images.length >= 2 && p.choices.length === p.images.length)
        rows.push({
          family,
          instruction,
          expected,
          question: p.question,
          choices: p.choices,
          thumbnails: p.images.map(digest),
          metrics: p.metrics,
        })
        paused++
        continue
      }
      assert.equal(p.status, 'ready')
      assert.equal(signature(p.plan), expected)
      assert.ok(p.plan.actions.every((a) => a.kind === family))
      for (const a of p.plan.actions)
        if (a.kind === 'visibility')
          assert.equal(a.visible, /^(show|reveal)/i.test(instruction))
      if (family !== 'sound')
        assert.ok(
          p.evidence.some((pair) => pair.before !== pair.after),
          'Missing visible change',
        )
      const { preview, approval } = p
      assert.equal(
        store.approveDirection({ preview, approval }).current,
        preview,
      )
      const result = store.export()
      if (!('shots' in result)) throw Error('Expected film')
      assert.equal(
        protectedHash(original, p.plan),
        protectedHash(result, p.plan),
      )
      assert.notDeepEqual(original, result)
      assert.equal(store.move(preview, 'undo').revision, revision)
      assert.deepEqual(store.export(), original)
      rows.push({
        family,
        instruction,
        expected,
        preview,
        plan: p.plan,
        checks: p.checks,
        metrics: p.metrics,
        evidence: p.evidence,
        undo: revision,
      })
      accepted++
    } catch (error) {
      console.error(i, instruction, String(error).slice(0, 250))
      rows.push({
        family,
        instruction,
        expected,
        error: String(error).slice(0, 250),
      })
      if (store.inspect().revision !== revision) throw error
    }
  }
  const result = {
    frozen,
    browser: renderer.version,
    accepted,
    paused,
    review: 'Automated assertions, one attempt per instruction',
    count: rows.length,
  }
  writeFileSync(
    process.argv[2] ?? 'direction-results.json',
    JSON.stringify({ ...result, rows }, null, 2),
  )
  console.log(result)
  assert.equal(paused, 12)
  assert.ok(accepted >= 43)
} finally {
  await renderer.close()
  rmSync(dir, { recursive: true, force: true })
}
