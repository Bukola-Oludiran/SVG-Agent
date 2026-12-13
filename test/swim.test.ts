import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { compileSwim, spineSpline, swimSchema } from '../src/motion/swim'
import { parseProject, sampleKeys } from '../src/motion/core'
import { ProjectStore } from '../src/project/store'
import { parseFilm } from '../src/film/core'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { projectServer } from '../src/tools/server'

const dir = mkdtempSync(join(tmpdir(), 'swim-'))
const study = join(dir, 'study')
const read = (file: string) =>
  JSON.parse(readFileSync(join(study, file + '.json'), 'utf8'))
const plan = () => swimSchema.parse(read('ascent.swim'))
const whale = () => parseProject(read('whale.rest'))
beforeAll(() => {
  execFileSync(process.execPath, [
    '--import',
    'tsx',
    'scripts/swim-study.mts',
    study,
  ])
}, 30000)
afterAll(() => rmSync(dir, { recursive: true, force: true }))
describe('swim recipes', () => {
  it('measures distance on curves and rejects collapsed controls', () => {
    const s = spineSpline([
      [0, 0],
      [30, 50],
      [110, 0],
    ])
    expect(s.length).toBeGreaterThan(30 + 80)
    expect(s.at(s.knots[1]!)).toEqual([30, 50])
    expect(s.at(s.length / 2)[0]).toBeGreaterThan(30)
    expect(() =>
      spineSpline([
        [0, 0],
        [0, 0],
      ]),
    ).toThrow(/Coincident/)
  })
  it('uses one recipe across different skeletons, closes the cycle and preserves endpoint velocity', () => {
    expect(read('transfer.swim').recipe).toEqual(plan().recipe)
    for (const id of ['glide', 'ascent', 'transfer']) {
      const spec = swimSchema.parse(read(id + '.swim'))
      const rest = parseProject(
        read(id === 'transfer' ? 'koi.rest' : 'whale.rest'),
      )
      const { project, report } = compileSwim(rest, spec)
      const dt = spec.recipe.period / 32
      expect(report.minWidth).toBeGreaterThan(0.8)
      expect(report.maxWidth).toBeLessThan(1.2)
      expect(report.sections[2]!.phase).toBeGreaterThan(
        report.sections[0]!.phase,
      )
      for (const j of report.sections) {
        const keys = project.motion.tracks.find(
          (t) => t.target === j.bone,
        )!.keys
        const at = (time: number) => sampleKeys(keys, time)
        expect(
          Math.max(...keys.map((k) => Math.abs(k.value))),
        ).toBeLessThanOrEqual(j.limit + 1e-7)
        expect(at(0)).toBe(at(spec.recipe.period))
        expect((at(dt) - at(0)) / dt).toBeCloseTo(
          (at(spec.recipe.period) - at(spec.recipe.period - dt)) / dt,
          6,
        )
      }
    }
  })
  it('caps curvature and width and rejects unsafe or unbound input', () => {
    const p = plan()
    p.recipe.curvature = 0.0001
    const first = compileSwim(whale(), p)
    expect(first.report.sections[1]!.limit).toBeLessThan(2)
    p.recipe.curvature = 1
    p.body.joints[1]!.width = 40000
    expect(compileSwim(whale(), p).report.sections[1]!.limit).toBeLessThan(1)
    p.body.mounts[0]!.joint = 'unknown'
    expect(() => compileSwim(whale(), p)).toThrow(/eye/)
    expect(() => compileSwim(whale(), read('transfer.swim'))).toThrow(
      /root|chain/,
    )
  })
  it('adjusts only the requested keys and keeps the old performance intact', () => {
    const p = plan(),
      old = compileSwim(whale(), p).project
    const raw = JSON.stringify(old)
    p.corrections.push({ joint: 'tail', time: 1.5, radius: 0.4, degrees: -1 })
    const { project, report } = compileSwim(old, p, 'correct')
    expect(report.changed).toEqual(['swim:bend:angle'])
    expect(JSON.stringify(old)).toBe(raw)
    const keys = project.motion.tracks.find((t) => t.target === 'bend')!.keys
    const was = old.motion.tracks.find((t) => t.target === 'bend')!.keys
    for (const [i, k] of keys.entries())
      if (Math.abs(k.time - 1.5) >= 0.4) expect(k).toEqual(was[i])
    expect(keys[16]!.value).toBeCloseTo(was[16]!.value - 1)
    expect(compileSwim(whale(), p).project).toEqual(project)
    p.corrections[0]!.degrees = 40
    expect(() => compileSwim(old, p, 'correct')).toThrow(/limit/)
  })
  it('stages through MCP without changing travel, camera, other shots or the approved revision', async () => {
    const store = new ProjectStore(join(dir, 'store'))
    const film = parseFilm(read('film.project'))
    const initial = store.init(JSON.stringify(film))
    const p = plan()
    p.recipe.amplitude = 6
    p.recipe.travel[1]!.x = 500
    const request = {
      revision: initial.revision,
      requestId: 'one',
      asset: 'ascent',
      mode: 'stroke',
      plan: p,
    }
    const client = new Client({ name: 'swim-test', version: '1' }),
      server = projectServer(store)
    const [a, b] = InMemoryTransport.createLinkedPair()
    await Promise.all([server.connect(a), client.connect(b)])
    try {
      const reply = await client.callTool({
        name: 'motion.swim',
        arguments: request,
      })
      expect(reply.isError).not.toBe(true)
      const staged = JSON.parse((reply.content as { text: string }[])[0]!.text)
      expect(store.inspect().revision).toBe(initial.revision)
      const next = parseFilm(store.export(staged.revision))
      expect(next.shots).toEqual(film.shots)
      expect(next.projects.glide).toEqual(film.projects.glide)
      const roots = (f: typeof film) =>
        f.projects.ascent!.motion.tracks.filter((t) => t.target === 'leviathan')
      expect(roots(next)).toEqual(roots(film))
      expect(next.projects.ascent!.motion).not.toEqual(
        film.projects.ascent!.motion,
      )
      store.commit(staged.revision)
      expect(store.stageSwim(request).revision).toBe(staged.revision)
      expect(() => store.stageSwim({ ...request, requestId: 'two' })).toThrow(
        /Stale/,
      )
      expect(store.move(staged.revision, 'undo').revision).toBe(
        initial.revision,
      )
    } finally {
      await client.close()
      await server.close()
    }
  }, 15000)
})
