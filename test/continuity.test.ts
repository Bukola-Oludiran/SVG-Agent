import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { projectServer } from '../src/tools/server'
import { ProjectStore } from '../src/project/store'
import { parseFilm, evaluateFilm, totalFrames } from '../src/film/core'
import { sampleParticles } from '../src/film/particles'
import { previewSequence } from '../src/film/continuity/compile'
import { inspectSequence } from '../src/film/continuity/inspect'
import { verifyTrajectory } from '../src/film/continuity/evidence'
import { resolveSequence } from '../src/film/continuity/schema'
import film from '../examples/continuity/ferry.film.json'
import intent from '../examples/continuity/ferry.sequence.json'

const repair = { operation: 'repair', rule: 'lake-air' }
const move = {
  operation: 'moveCut',
  outgoing: 'wide',
  incoming: 'close',
  deltaFrames: 6,
}
const reset = { operation: 'reset', rule: 'lake-air', reason: 'Below deck' }
const fixed = () => previewSequence(parseFilm(film), intent, repair)
const dirs: string[] = []
function create() {
  const dir = mkdtempSync(join(tmpdir(), 'sequence-'))
  dirs.push(dir)
  const store = new ProjectStore(join(dir, 'revisions'))
  const { revision } = store.init(JSON.stringify(film))
  return {
    store,
    dir,
    request: { revision, requestId: 'fix-air', sequence: intent, edit: repair },
  }
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

it('groups a missing layer, restores two emitters and preserves the base and immutable source', () => {
  const base = parseFilm(film)
  const { film: next, sequence, impact } = previewSequence(base, intent, repair)
  expect(base.shots[1]!.particles).toBeUndefined()
  expect(impact.before).toMatchObject([
    {
      cause: 'missing layer',
      cut: 48,
      range: [42, 54],
      expected: { clock: 48 },
    },
  ])
  expect(impact.changed.map((s) => s.shot)).toEqual(['close'])
  expect(impact.verifiedFrames).toBe(96)
  expect(impact.after).toEqual([])
  expect(next.shots[1]!.particles!.emitters).toHaveLength(2)
  expect(sequence.rules[0]!.source!.recipe).toEqual(base.shots[0]!.particles)
  expect(previewSequence(next, sequence, repair).impact.changed).toEqual([])
  const plan = next.shots[1]!.particles!
  expect(
    sampleParticles(plan, next, evaluateFilm(next, 48).camera, 0, 'reduced')
      .particles,
  ).toEqual([])
  plan.emitters[0]!.seed++
  expect(inspectSequence(next, sequence).findings).toMatchObject([
    { rule: 'lake-air', cause: 'emitter or budget changed' },
  ])
  expect(() => verifyTrajectory(next, sequence.rules[0]!)).toThrow(/Trajectory/)
  expect(previewSequence(next, sequence, repair).film).toEqual(fixed().film)
})
it.each([6, -6])(
  'moves the cut by %i, keeps the global fade, camera samples and world time',
  (deltaFrames) => {
    const original = fixed()
    const next = previewSequence(original.film, original.sequence, {
      ...move,
      deltaFrames,
    })
    const b = next.film.shots[1]!,
      cut = 48 + deltaFrames
    expect(totalFrames(next.film)).toBe(96)
    expect(b.particles!.frameOffset).toBe(cut)
    expect(b.particles!.fadeOut!.map((f) => cut + f)).toEqual([84, 95])
    expect(next.impact.projected).toEqual([
      [Math.min(48, cut), Math.max(48, cut)],
    ])
    for (let f = 0; f < 96; f++) {
      const a = evaluateFilm(original.film, f),
        b = evaluateFilm(next.film, f)
      expect(b.motionTime).toBe(a.motionTime)
      if (a.shotId === b.shotId) expect(b.camera).toEqual(a.camera)
    }
    expect(previewSequence(next.film, next.sequence, repair).film).toEqual(
      next.film,
    )
  },
)
it('rejects missing handles, protected frames, stale recipes, unsupported births and ambiguous rules', () => {
  const { film: base, sequence } = fixed()
  expect(() =>
    previewSequence(base, { ...sequence, handles: [] }, move),
  ).toThrow(/handles/)
  expect(() =>
    previewSequence(base, { ...sequence, lockedFrames: [48] }, move),
  ).toThrow(/Protected/)
  expect(() =>
    previewSequence(base, sequence, { ...move, deltaFrames: 11 }),
  ).toThrow(/handles/)
  expect(() =>
    previewSequence(base, sequence, { ...repair, rule: 'boat-drift' }),
  ).toThrow(/Only declared/)
  expect(() =>
    resolveSequence(base, {
      ...intent,
      rules: [...intent.rules, intent.rules[0]],
    }),
  ).toThrow(/Duplicate/)
  expect(() => resolveSequence(base, { ...intent, filmId: 'wrong' })).toThrow(
    /different film/,
  )
  expect(() => resolveSequence(base, { ...intent, unknown: true })).toThrow()
  const source = base.shots[0]!.particles!.emitters[0]!
  source.seed++
  expect(() => previewSequence(base, sequence, repair)).toThrow(/Stale/)
  source.birth = [0, 5]
  expect(() => previewSequence(base, intent, repair)).toThrow(/Short birth/)
})
it('leaves undeclared cuts unassessed and invalidates a scoped reset when the source changes', () => {
  const base = parseFilm(film)
  expect(inspectSequence(base, { ...intent, rules: [] }).cuts[0]).toMatchObject(
    { status: 'unassessed', suggestion: { source: 'wide' } },
  )
  expect(() =>
    previewSequence(base, intent, { ...reset, reason: ' ' }),
  ).toThrow()
  const approved = previewSequence(base, intent, reset)
  expect(approved.film).toEqual(base)
  expect(approved.impact.decisions[0]!.reason).toBe('Below deck')
  base.shots[0]!.particles!.emitters[0]!.seed++
  expect(inspectSequence(base, approved.sequence).findings[0]!.cause).toMatch(
    /expired/,
  )
})
it('checks bound materials separately from lighting and rejects missing required anchors', () => {
  const { film: base } = fixed()
  base.projects.night = structuredClone(base.projects.lake!)
  base.shots[1]!.project = 'night'
  const rules = ['lighting', 'appearance'].map((domain) => ({
    id: domain,
    domain,
    policy: 'preserve',
    entity: 'hull',
    shots: ['wide', 'close'],
  }))
  const bindings = ['lake', 'night'].map((project) => ({
    project,
    entity: 'hull',
    target: 'boat',
    material: 'oak',
    light: project,
  }))
  const report = () => inspectSequence(base, { ...intent, rules, bindings })
  expect(report().findings.map((f) => f.rule)).toEqual(['lighting'])
  Object.assign(bindings[1]!, { light: 'lake', anchor: 'missing' })
  expect(
    report().findings.every((f) => f.cause.includes('Missing binding')),
  ).toBe(true)
  expect(report().findings).toHaveLength(2)
})
it('reports a world motion fault independently of a camera move and detects wind age and strength changes', () => {
  const { film: base } = fixed()
  const wind = {
    id: 'breeze',
    domain: 'wind',
    shots: ['wide', 'close'],
    policy: 'continue',
    entity: 'fog',
  }
  const seq = { ...intent, rules: [intent.rules[1], wind] }
  base.shots[1]!.camera[0]!.x = -80
  expect(inspectSequence(base, seq).findings).toEqual([])
  base.shots[1]!.motionStartFrame++
  const plan = base.shots[1]!.particles!
  plan.frameOffset = 0
  expect(inspectSequence(base, seq).findings.map((f) => f.cause)).toEqual([
    'Motion discontinuity',
    'Wind clock reset',
  ])
  plan.emitters[0]!.wind[0]++
  expect(inspectSequence(base, seq).findings.at(-1)!.cause).toMatch(
    /wind change/,
  )
})
it('publishes both files once, rejects stale previews, packs offline and restores both on undo', () => {
  const { store, request, dir } = create()
  const staged = store.stageContinuity(request)
  const other = store.stageContinuity({
    ...request,
    requestId: 'reset',
    edit: reset,
  })
  expect(store.inspect().revision).toBe(request.revision)
  expect(store.sequence()).toBeUndefined()
  expect(store.applyContinuity(staged.revision).current).toBe(staged.revision)
  expect(store.stageContinuity(request).revision).toBe(staged.revision)
  expect(() => store.stageContinuity({ ...request, edit: reset })).toThrow(
    /already committed/,
  )
  expect(() => store.applyContinuity(other.revision)).toThrow(/Stale/)
  const dest = join(dir, 'packed')
  store.pack(dest)
  expect(new ProjectStore(dest).inspectContinuity().findings).toEqual([])
  expect(JSON.parse(readFileSync(join(dest, 'sequence.json'), 'utf8'))).toEqual(
    store.sequence(),
  )
  expect(store.move(staged.revision, 'undo').revision).toBe(request.revision)
  expect(store.sequence()).toBeUndefined()
  expect(store.move(request.revision, 'redo').revision).toBe(staged.revision)
})
it('keeps the approved revision readable after an interrupted preview write or an invalid candidate', () => {
  const { store, request } = create()
  const p = store.stageContinuity(request)
  writeFileSync(join(store.dir, p.revision + '.json'), '{')
  expect(() => store.applyContinuity(p.revision)).toThrow(/integrity/)
  expect(() => store.stageContinuity({ ...request, edit: move })).toThrow(
    /continuity findings/,
  )
  expect(new ProjectStore(store.dir).inspect().revision).toBe(request.revision)
})
it('exposes the same inspect, preview and apply workflow to MCP clients', async () => {
  const { store, request } = create()
  const server = projectServer(store),
    client = new Client({ name: 'cut-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  async function call(name: string, args: Record<string, unknown>) {
    const out = await client.callTool({
      name: 'film.continuity.' + name,
      arguments: args,
    })
    expect(out.isError).not.toBe(true)
    return JSON.parse((out.content as { text: string }[])[0]!.text)
  }
  try {
    expect((await call('inspect', { sequence: intent })).findings).toHaveLength(
      1,
    )
    const { revision } = await call('preview', { request })
    expect(store.inspect().revision).toBe(request.revision)
    expect((await call('apply', { revision })).current).toBe(revision)
    expect((await call('inspect', {})).findings).toEqual([])
  } finally {
    await client.close()
    await server.close()
  }
})

it('repairs only the middle shot of a three-shot sequence and keeps the third clock independent', async () => {
  const scene = (await import('../examples/continuity/orchard.film.json'))
    .default
  const rules = (await import('../examples/continuity/orchard.sequence.json'))
    .default
  const { store } = create()
  const result = previewSequence(parseFilm(scene), rules, {
    operation: 'repair',
    rule: 'blossom',
  })
  expect(result.impact.before.map((f) => f.cut)).toEqual([48])
  expect(result.impact.changed.map((c) => c.shot)).toEqual(['kite'])
  const next = previewSequence(result.film, result.sequence, {
    operation: 'moveCut',
    outgoing: 'kite',
    incoming: 'hill',
    deltaFrames: 6,
  })
  expect(next.film.shots[2]!.particles!.frameOffset).toBe(102)
  expect(next.impact.verifiedFrames).toBe(144)
  const p = store.stageContinuity({
    revision: store.inspect().revision,
    requestId: 'first',
    sequence: intent,
    edit: repair,
  })
  store.applyContinuity(p.revision)
  const q = store.stageContinuity({
    revision: p.revision,
    requestId: 'move',
    edit: move,
  })
  expect(store.sequence(q.revision)!.rules[0]!.source!.hash).toBe(
    store.sequence()!.rules[0]!.source!.hash,
  )
})
