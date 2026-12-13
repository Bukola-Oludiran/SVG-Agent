import { afterEach, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  compatibility,
  requireSupport,
} from '../src/backends/vectorcraft/client'
import { tested } from '../src/backends/vectorcraft/tested'
import { ProjectStore } from '../src/project/store'
import {
  applyOperation,
  verifyOperation,
  eligible,
  type Operation,
} from '../src/project/revision'
import { inspectSvg, isolateArtwork } from '../src/project/exchange'
import { emptyMotion, parseProject } from '../src/motion/core'

const source = readFileSync('test/fixtures/vectorcraft/ornament.svg', 'utf8')
const palette: Operation = {
  kind: 'palette',
  changes: [
    { target: 'ribbon', fill: '#563412' },
    { target: 'east--lantern', fill: '#563412' },
  ],
}
const gradient: Operation = {
  kind: 'gradient',
  target: 'gem',
  index: 0,
  fill: '#CA781A',
}
const path: Operation = {
  kind: 'path',
  target: 'ribbon',
  index: 1,
  dx: -3,
  dy: 4,
}
const folders: string[] = []
afterEach(() => {
  vi.unstubAllEnvs()
  for (const dir of folders.splice(0))
    rmSync(dir, { recursive: true, force: true })
})
function prepare() {
  const dir = mkdtempSync(join(tmpdir(), 'svg-revisions-'))
  folders.push(dir)
  const motion = emptyMotion()
  motion.tracks.push({
    id: 'x',
    target: 'gem',
    property: 'x',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 3 },
    ],
  })
  const project = parseProject({
    version: 1,
    asset: {
      kind: 'svg',
      source,
      anchors: { 'east--lantern': { kind: 'box', x: 0.5, y: 0 } },
    },
    source: { kind: 'svg', text: source },
    motion,
  })
  const store = new ProjectStore(join(dir, 'art'))
  const { revision } = store.init(JSON.stringify(project))
  return { store, revision, project, dir }
}
it('requires exact tool and command contracts independently of the CLI version', () => {
  const { version, tools, commands } = tested
  expect(compatibility('unknown', tools, commands)).toEqual({
    palette: false,
    gradient: false,
    path: false,
  })
  expect(
    compatibility(version, { ...tools, set_paint: 'different' }, commands),
  ).toEqual({ palette: false, gradient: true, path: true })
  const limited = compatibility(version, tools, {
    ...commands,
    'path.moveAnchors': 'wrong',
  })
  expect(() => requireSupport(limited, 'path')).toThrow(/Unsupported/)
  expect(
    compatibility(version, { ...tools, export: 'incompatible' }, commands)
      .gradient,
  ).toBe(false)
})
it('isolates ancestors and transitive definitions without unrelated artwork', () => {
  const svg = source
    .replace(
      '<defs>',
      '<defs><clipPath id="keep"><rect width="70" height="70"/></clipPath><linearGradient id="unused"/>',
    )
    .replace('id="gem"', 'id="gem" clip-path="url(#keep)"')
  const selected = inspectSvg(isolateArtwork(svg, ['gem']))
  expect([...selected.byId.keys()].sort()).toEqual(['gem', 'keep', 'sunset'])
  expect(isolateArtwork(svg, ['ribbon'])).not.toContain('Gradient')
})
it('rejects renamed parts, unexpected geometry, extra edits and changed stops', () => {
  const changed = applyOperation(source, palette)
  expect(() =>
    verifyOperation(
      source,
      source,
      changed.replace('id="ribbon"', 'id="other"'),
      palette,
    ),
  ).toThrow(/Unexpected/)
  expect(() =>
    verifyOperation(source, source, changed.replace('L 170', 'L 175'), palette),
  ).toThrow(/Unexpected/)
  expect(() =>
    verifyOperation(
      source,
      source,
      changed.replace('#cc3322', '#ff3322'),
      palette,
    ),
  ).toThrow(/Unexpected/)
  const edited = applyOperation(source, gradient)
  expect(() =>
    verifyOperation(
      source,
      source,
      edited.replace('#ffd100', '#ffffff'),
      gradient,
    ),
  ).toThrow(/Unexpected/)
})
it('rejects ambiguous and bound geometry before publishing', async () => {
  const { store, revision, project } = prepare()
  if (project.asset.kind !== 'svg') throw Error()
  const anchors = project.asset.anchors!
  anchors.ribbon = { kind: 'box', x: 0.5, y: 0.5 }
  expect(eligible(project, []).path).toEqual([])
  delete anchors.ribbon
  project.motion.presets.push({id:'blink',verb:'blink',period:2,target:'ribbon'})
  expect(eligible(project, []).path).toEqual([])
  project.motion.presets = []
  project.motion.tracks[0]!.target = 'ribbon'
  expect(eligible(project, []).path).toEqual([])
  project.motion.tracks[0]!.target = 'gem'
  project.asset.source = source.replace('fill="#ae5511"', 'fill="url(#sunset)"')
  expect(eligible(project, []).gradient).toEqual([])
  expect(() =>
    applyOperation(source.replaceAll('170', '110'), { ...path, dx: -15 }),
  ).toThrow(/convex|Winding/)
  const bad = [
    { ...palette, changes: [palette.changes[0], palette.changes[0]] },
    { ...path, index: 31 },
    { ...path, dx: 100 },
    { ...path, target: 'gem' },
    { ...gradient, index: 9 },
  ]
  for (const operation of bad)
    await expect(
      store.stage({ operation, revision, requestId: 'bad' }),
    ).rejects.toThrow()
  expect(store.inspect().revision).toBe(revision)
})
it('offers native fallback explicitly and never publishes failed backend requests', async () => {
  const { store, revision, dir } = prepare()
  vi.stubEnv('VECTORCRAFT_CLI', join(dir, 'absent'))
  const options = await store.editOptions()
  expect(options.operations.find((o) => o.kind === 'palette')).toMatchObject({
    native: true,
    vectorcraft: false,
    status: 'native only',
  })
  const input = { operation: palette, revision, requestId: 'fallback' }
  await expect(
    store.stage({ ...input, backend: 'vectorcraft' }),
  ).rejects.toThrow()
  expect(store.inspect().revision).toBe(revision)
  const staged = await store.stage({ ...input, backend: 'native' })
  expect(staged.engine).toBe('native')
  expect(staged.comparison?.protectedChanges).toBe(0)
})
it.skipIf(process.platform === 'win32')(
  'times out a stalled version probe without advancing the project',
  async () => {
    const { store, revision, dir } = prepare()
    const file = join(dir, 'stalled')
    writeFileSync(file, '#!/bin/sh\nexec sleep 20\n', { mode: 0o700 })
    vi.stubEnv('VECTORCRAFT_CLI', file)
    await expect(
      store.stage({
        operation: palette,
        backend: 'vectorcraft',
        requestId: 'timeout',
        revision,
      }),
    ).rejects.toThrow(/ETIMEDOUT/)
    expect(store.inspect().revision).toBe(revision)
  },
  15000,
)
it.skipIf(!process.env.VECTORCRAFT_CLI)(
  'alternates ten saved native and real VectorCraft edits with export, reopen and undo',
  async () => {
    const { store, project } = prepare()
    const options = await store.editOptions()
    expect(options.cli.support).toEqual({
      palette: true,
      gradient: true,
      path: true,
    })
    const ops: Operation[] = [
      palette,
      gradient,
      path,
      {
        ...palette,
        changes: [
          { target: 'ribbon', fill: '#cc2299' },
          { target: 'east--lantern', fill: '#345677' },
        ],
      },
      { ...gradient, index: 1, fill: '#00cc34' },
      { ...path, dx: 2, dy: -1 },
      palette,
      { ...gradient, fill: '#AC5A19' },
      { ...path, dx: -1, dy: 2 },
      {
        ...palette,
        changes: [
          { target: 'ribbon', fill: '#01abdc' },
          { target: 'east--lantern', fill: '#01abdc' },
        ],
      },
    ]
    let expected = source
    for (const [i, operation] of ops.entries()) {
      const current = new ProjectStore(store.dir),
        { revision } = current.inspect()
      const backend = i % 2 ? 'vectorcraft' : 'native'
      const request = {
        requestId: 'alternating-' + i,
        backend,
        operation,
        revision,
      }
      const candidate = await current.stage(request)
      expect(candidate.engine).toBe(
        backend === 'native' ? backend : tested.version,
      )
      expect(candidate.comparison?.protectedChanges).toBe(0)
      expect(candidate.comparison?.changedPixels).toBeGreaterThan(0)
      expect(current.inspect().revision).toBe(revision)
      current.commit(candidate.revision)
      const reopened = new ProjectStore(store.dir)
      expected = applyOperation(expected, operation)
      const saved = parseProject(JSON.parse(JSON.stringify(reopened.export())))
      expect(saved.source.text).toEqual(expected)
      expect(saved.motion).toEqual(project.motion)
      expect(saved.asset).toEqual({ ...project.asset, source: expected })
      expect(reopened.move(candidate.revision, 'undo').revision).toEqual(
        revision,
      )
      expect(reopened.move(revision, 'redo').revision).toBe(candidate.revision)
      expect((await reopened.stage(request)).revision).toBe(candidate.revision)
    }
  },
  60000,
)

it('reports eligible targets and stages a reversible revision over MCP', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } =
    await import('@modelcontextprotocol/sdk/inMemory.js')
  const { projectServer } = await import('../src/tools/server')
  const { store, revision } = prepare()
  const server = projectServer(store),
    client = new Client({ name: 'edit-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const query = async (name: string, args: Record<string, unknown>) => {
      const r = await client.callTool({ name, arguments: args })
      expect(r.isError).not.toBe(true)
      return JSON.parse((r.content as { text: string }[])[0]!.text)
    }
    const options = await query('scene.capabilities', { revision })
    expect(options.operations).toContainEqual(
      expect.objectContaining({ kind: 'gradient', targets: ['gem'] }),
    )
    const candidate = await query('scene.revise', {
      revision,
      requestId: 'gradient',
      backend: 'native',
      operation: gradient,
    })
    expect(store.inspect().revision).toBe(revision)
    expect(candidate.comparison.protectedChanges).toBe(0)
    expect(candidate.revision).not.toBe(revision)
  } finally {
    await client.close()
    await server.close()
  }
}, 15000)
