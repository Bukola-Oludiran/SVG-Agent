import { it, expect, afterEach, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ProjectStore } from '../src/project/store'
import { inspectSvg, verifyExchange } from '../src/project/exchange'
import { emptyMotion } from '../src/motion/core'
import { uniquePath } from '../src/backends/vectorcraft/client'

const folders: string[] = []
function create() {
  const dir = mkdtempSync(join(tmpdir(), 'svg-agent-test-'))
  folders.push(dir)
  return new ProjectStore(join(dir, 'project'))
}
afterEach(() => {
  for (const dir of folders.splice(0))
    rmSync(dir, { recursive: true, force: true })
})
const fixture = (name: string) =>
  readFileSync(
    new URL('../test/fixtures/vectorcraft/' + name + '.svg', import.meta.url),
    'utf8',
  )
const svg = fixture('nested-input')
const motion = emptyMotion()
motion.tracks.push({
  id: 'rotate',
  target: 'body',
  property: 'rotation',
  pivot: { kind: 'root' },
  keys: [
    { time: 0, value: 0 },
    { time: 1, value: 30 },
  ],
})
const studio = {
  version: 1,
  source: { kind: 'svg', text: svg },
  asset: { kind: 'svg', source: svg },
  motion,
}
const edit = { target: 'cuff', fill: '#d65931', requestId: 'edit-1' }
it('applies only the verified paint delta to the original rest frames', () => {
  expect(
    verifyExchange(svg, fixture('nested-output'), fixture('recolor'), {
      target: edit.target,
      fill: edit.fill,
    }),
  ).toContain('translate(100 50) rotate(12)')
  expect(() =>
    verifyExchange(
      svg,
      fixture('nested-output'),
      fixture('recolor').replace('108.411', '110'),
      { target: edit.target, fill: edit.fill },
    ),
  ).toThrow(/Unexpected/)
  expect(() => inspectSvg(fixture('arm-input'))).toThrow(/animation/)
  expect(() => inspectSvg(svg.replace('scale(1.2 .8)', 'scale(0)'))).toThrow(
    /Singular/,
  )
  expect(() => inspectSvg(svg.replace('id="cuff"', 'id="alt"'))).toThrow(
    /Duplicate/,
  )
  expect(() => inspectSvg(svg.replace('#135790', 'url(#missing)'))).toThrow(
    /Unresolved/,
  )
  expect(() =>
    inspectSvg(svg.replace('#135790', 'url(https://example.org)')),
  ).toThrow(/External/)
  expect(() =>
    uniquePath(
      { layers: [1, 2].map((id) => ({ name: 'cuff', id, kind: 'Path' })) },
      'cuff',
    ),
  ).toThrow(/exactly/)
})
it('stages independently, checks revisions, restores motion and rejects stale commits', async () => {
  const p = create(),
    { revision } = p.init(JSON.stringify(studio))
  const request = { ...edit, revision }
  const a = await p.stage(request),
    b = await p.stage({ ...request, requestId: 'edit-2' })
  expect(p.inspect().revision).toBe(revision)
  expect(p.export()).toEqual(studio)
  expect(p.preview('main', a.revision).length).toBeGreaterThan(10)
  p.commit(a.revision)
  const other = new ProjectStore(p.dir)
  expect((await other.stage(request)).revision).toBe(a.revision)
  expect(() => other.commit(b.revision)).toThrow(/Stale/)
  expect(other.move(a.revision, 'undo').revision).toBe(revision)
  expect(other.export()).toEqual(studio)
  expect(other.move(revision, 'redo').revision).toBe(a.revision)
  expect(other.export()).toMatchObject({ motion })
  await expect(p.stage({ ...request, fill: '#dedede' })).rejects.toThrow(
    /reused/,
  )
  writeFileSync(join(p.dir, '.write-lock'), 'test')
  expect(() => p.move(a.revision, 'undo')).toThrow()
  expect(p.inspect().revision).toBe(a.revision)
})
it('keeps film timing and unrelated assets intact', async () => {
  const film = {
    version: 1,
    id: 'film',
    title: 'test',
    width: 320,
    height: 160,
    fps: 24,
    background: '#ffffff',
    projects: { hero: studio, other: studio },
    shots: ['hero', 'other'].map((id) => ({
      id,
      project: id,
      durationFrames: 24,
      motionStartFrame: 0,
      camera: [{ frame: 0, x: 160, y: 80, scale: 1 }],
      visibility: [],
    })),
  }
  const p = create(),
    { revision } = p.init(JSON.stringify(film))
  p.commit((await p.stage({ ...edit, asset: 'hero', revision })).revision)
  expect(p.export()).toMatchObject({
    shots: film.shots,
    projects: { hero: { motion }, other: studio },
  })
})
it('abandons a failed paint operation without publishing partial edits', async () => {
  const p = create(),
    { revision } = p.init(svg)
  await expect(
    p.stage({ ...edit, revision, target: 'missing' }),
  ).rejects.toThrow()
  expect(p.inspect().revision).toBe(revision)
})
it.skipIf(!process.env.VECTORCRAFT_CLI)(
  'reopens the actual linked master across ten edits',
  async () => {
    const p = create()
    let last = p.init(JSON.stringify(studio))
    for (let i = 0; i < 10; i++) {
      const fill = i % 2 ? '#145690' : '#de3478'
      const next = await p.stage({
        target: 'cuff',
        backend: i ? 'auto' : 'vectorcraft',
        fill,
        revision: last.revision,
        requestId: String(i),
      })
      expect(next.assets[0]!.motionHash).toBe(last.assets[0]!.motionHash)
      expect(next.assets[0]!.parts).toEqual(
        last.assets[0]!.parts.map((b) =>
          b.id === 'cuff' ? { ...b, fill } : b,
        ),
      )
      const before = last.revision
      last = p.commit(next.revision)
      expect(p.master().length).toBeGreaterThan(100)
      if (i === 9) expect(p.move(last.revision, 'undo').revision).toBe(before)
    }
  },
  60000,
)

it('serves an external client over MCP without a model or native binary', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } =
    await import('@modelcontextprotocol/sdk/inMemory.js')
  const { projectServer } = await import('../src/tools/server')
  const p = create(),
    { revision } = p.init(svg),
    server = projectServer(p)
  const client = new Client({ name: 'test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const result = await client.callTool({
      name: 'scene.patch',
      arguments: { ...edit, revision },
    })
    expect(result.isError).not.toBe(true)
    const item = (result.content as { text: string }[])[0]!
    const staged = JSON.parse(item.text)
    expect(p.inspect().revision).toBe(revision)
    const saved = await client.callTool({
      name: 'revision.commit',
      arguments: { revision: staged.revision },
    })
    expect(saved.isError).not.toBe(true)
    expect(p.inspect().revision).toBe(staged.revision)
  } finally {
    await client.close()
    await server.close()
  }
})

it('measures isolated pixels separately from visible paint', () => {
  const p = create()
  p.init(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect id="base" width="100" height="100" fill="#112233"/><rect width="50" height="100" fill="#ff6600"/></svg>',
  )
  expect(p.measure('base', 'main', 100)).toMatchObject({
    areaPx: 10000,
    contributingPx: 5000,
    contribution: 0.5,
  })
})

it('preserves the previous project when the selected backend cannot launch', async () => {
  const p = create(),
    first = p.init(svg)
  vi.stubEnv('VECTORCRAFT_CLI', join(p.dir, 'absent'))
  try {
    await expect(
      p.stage({ ...edit, revision: first.revision, backend: 'vectorcraft' }),
    ).rejects.toThrow(/ENOENT/)
    expect(new ProjectStore(p.dir).inspect()).toEqual(first)
  } finally {
    vi.unstubAllEnvs()
  }
})
it('rejects corrupted revision bytes before publishing', async () => {
  const p = create(),
    first = p.init(svg)
  const staged = await p.stage({ ...edit, revision: first.revision })
  writeFileSync(join(p.dir, staged.revision + '.json'), '{}')
  expect(() => p.commit(staged.revision)).toThrow(/integrity/)
  expect(new ProjectStore(p.dir).inspect()).toEqual(first)
})

it('lets an MCP client inspect a failed grip without publishing the invalid bake', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } =
    await import('@modelcontextprotocol/sdk/inMemory.js')
  const { projectServer } = await import('../src/tools/server')
  const p = create()
  const { revision } = p.init(readFileSync('examples/pickup/cafe.svg', 'utf8'))
  const action = JSON.parse(readFileSync('examples/pickup/action.json', 'utf8'))
  action.grip.start = 30
  const server = projectServer(p)
  const client = new Client({ name: 'reach-check', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const call = (name: string) =>
      client.callTool({ name, arguments: { action, revision } })
    const result = await call('motion.solve')
    const report = JSON.parse((result.content as { text: string }[])[0]!.text)
    expect(report.canBake).toBe(false)
    expect(report.failures[0]).toMatchObject({ frame: 30, reason: 'grip' })
    expect((await call('motion.bake')).isError).toBe(true)
    action.grip.start = 48
    expect((await call('motion.bake')).isError).not.toBe(true)
    expect(p.inspect().revision).toBe(revision)
  } finally {
    await client.close()
    await server.close()
  }
})
