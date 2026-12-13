import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  renameSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, it, expect } from 'vitest'
import { AssetCatalog } from '../src/project/catalog'
import { ProjectStore } from '../src/project/store'
import { inspectSvg } from '../src/project/exchange'
import { projects } from '../src/project/schema'
import { emptyMotion, parseProject } from '../src/motion/core'

const folders: string[] = []
afterEach(() => {
  for (const dir of folders.splice(0))
    rmSync(dir, { recursive: true, force: true })
})
const canvas =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><circle id="sky" cx="60" cy="60" r="52" fill="#621740"/></svg>'
const meta = {
  id: 'temple',
  version: 1,
  role: 'building',
  style: 'ink',
  controls: ['paint', 'ring'],
  tags: ['city', 'landmark'],
  reuse: 'project only',
  provenance: 'test scene',
}
const art = {
  ...meta,
  kind: 'svg',
  bounds: { x: 0, y: 0, width: 100, height: 100 },
  anchors: [{ target: 'bell', x: 0.5, y: 0.1 }],
  rig: ['bell'],
  palette: [{ slot: 'lamp', target: 'light' }],
  source:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="sky"><stop offset="0" stop-color="#FFF"/></linearGradient></defs><g id="bell"><rect width="60" height="60" fill="url(#sky)"/><circle id="light" cx="35" cy="35" r="20" fill="#FF0000"/></g></svg>',
}
const motion = {
  ...meta,
  kind: 'motion',
  id: 'ring',
  rig: ['bell'],
  source: {
    ...emptyMotion(),
    tracks: [
      {
        id: 'rotate',
        target: 'bell',
        property: 'rotation',
        pivot: { kind: 'box', target: 'bell', x: 0.5, y: 0 },
        keys: [
          { time: 0, value: 0 },
          { time: 1, value: 20 },
        ],
      },
    ],
  },
}
function setup(film = false) {
  const dir = mkdtempSync(join(tmpdir(), 'catalog-'))
  folders.push(dir)
  const p = new ProjectStore(join(dir, 'store'))
  const scene = {
    version: 1,
    asset: { kind: 'svg', source: canvas },
    source: { kind: 'svg', text: canvas },
    motion: emptyMotion(),
  }
  const initial = p.init(
    film
      ? JSON.stringify({
          version: 1,
          id: 'trial',
          title: 'trial',
          width: 120,
          height: 120,
          fps: 24,
          background: '#000000',
          projects: { base: scene },
          shots: ['left', 'right'].map((id) => ({
            id,
            project: 'base',
            durationFrames: 24,
            camera: [{ frame: 0, x: 0, y: 0, scale: 1 }],
          })),
        })
      : canvas,
  )
  const c = new AssetCatalog(join(p.dir, 'catalog'))
  const place = {
    action: 'place',
    instance: 'one',
    revision: initial.revision,
    requestId: 'place',
    art: c.register(art).pin,
  }
  return { p, c, dir, place }
}
it('searches approved versions by metadata and detects content changes', () => {
  const { c, place } = setup()
  expect(c.register(art).pin).toEqual(place.art)
  expect(
    c.search({
      style: 'ink',
      role: 'building',
      tags: ['landmark'],
      controls: ['paint', 'ring'],
    })[0]?.pin,
  ).toEqual(place.art)
  expect(c.search({ tags: ['city', 'missing'] })).toEqual([])
  expect(c.search({ controls: ['scale'] })).toEqual([])
  expect(() => c.register({ ...art, style: 'watercolor' })).toThrow(
    /pin mismatch/,
  )
  expect(() => c.get({ ...place.art, id: '../outside' })).toThrow()
  const path = join(c.dir, 'temple@1.json')
  writeFileSync(path, readFileSync(path, 'utf8').replace('ink', 'blue'))
  expect(() => c.search()).toThrow(/pin mismatch/)
})
it('namespaces gradients, tracks, pivots and anchors and detaches without a visual change', () => {
  const { p, c, place } = setup()
  const recipe = c.register(motion).pin
  const material = c.register({
    ...meta,
    id: 'mint',
    kind: 'material',
    source: [{ slot: 'lamp', fill: '#00F0CC' }],
  }).pin
  let current = p.commit(
    p.stageAsset({ ...place, motion: recipe, material }).revision,
  )
  current = p.commit(
    p.stageAsset({
      ...place,
      instance: 'two',
      motion: recipe,
      requestId: 'two',
      revision: current.revision,
    }).revision,
  )
  const project = parseProject(p.export())
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  expect(project.asset.source).toContain('url(#one--sky)')
  expect(project.asset.source).toContain('url(#two--sky)')
  expect(project.asset.anchors?.['two--bell']).toMatchObject({ x: 0.5 })
  expect(
    inspectSvg(project.asset.source)
      .byId.get('one--light')
      ?.getAttribute('fill'),
  ).toBe('#00F0CC')
  expect(project.motion.tracks[1]).toMatchObject({
    id: 'two--rotate',
    target: 'two--bell',
    pivot: { target: 'two--bell' },
  })
  const detached = p.commit(
    p.stageAsset({
      action: 'detach',
      instance: 'one',
      revision: current.revision,
      requestId: 'free',
    }).revision,
  )
  expect(p.export()).toEqual(project)
  expect(detached.links?.map((l) => l.instance)).toEqual(['two'])
  expect(p.move(detached.revision, 'undo').links).toHaveLength(2)
})
it('isolates a shared shot, keeps the edit through upgrade, restores undo and opens offline', async () => {
  const { p, c, dir, place } = setup(true)
  let current = p.commit(p.stageAsset({ ...place, shot: 'left' }).revision)
  const asset = current.links![0]!.asset
  expect(asset).not.toBe('base')
  current = p.commit(
    p.stageAsset({
      ...place,
      shot: 'right',
      instance: 'two',
      requestId: 'second',
      revision: current.revision,
    }).revision,
  )
  const other = projects(p.export()).base
  const edit = await p.stage({
    target: 'one--light',
    asset,
    fill: '#00ffaa',
    revision: current.revision,
    requestId: 'green',
  })
  p.commit(edit.revision)
  const next = c.register({
    ...art,
    version: 2,
    source: art.source.replace('width="60"', 'width="55"'),
  }).pin
  const upgrade = {
    action: 'upgrade',
    instance: 'one',
    art: next,
    requestId: 'change',
    revision: edit.revision,
  }
  const staged = p.stageAsset(upgrade)
  expect(staged.comparison).toMatchObject({
    preserved: ['one--light'],
    from: place.art,
    to: next,
  })
  expect(p.inspect().revision).toBe(edit.revision)
  current = p.commit(staged.revision)
  expect(p.stageAsset(upgrade).revision).toBe(current.revision)
  expect(projects(p.export())[asset]?.source.text).toContain('#00ffaa')
  expect(projects(p.export()).base).toEqual(other)
  expect(current.links?.[1]?.art).toEqual(place.art)
  const broken = c.register({ ...art, version: 3, anchors: [] }).pin
  expect(() =>
    p.stageAsset({
      ...upgrade,
      revision: current.revision,
      art: broken,
      requestId: 'bad',
    }),
  ).toThrow(/Missing anchor/)
  expect(p.inspect().revision).toBe(current.revision)
  expect(p.move(current.revision, 'undo').revision).toBe(edit.revision)
  expect(p.move(edit.revision, 'redo').revision).toBe(current.revision)
  const otherUpgraded = p.commit(
    p.stageAsset({
      ...upgrade,
      instance: 'two',
      revision: current.revision,
      requestId: 'upgrade-second',
    }).revision,
  )
  expect(otherUpgraded.links?.[1]?.art).toEqual(next)
  expect(projects(p.export()).base).not.toEqual(other)
  p.move(otherUpgraded.revision, 'undo')
  const out = join(dir, 'offline')
  p.pack(out)
  const expected = p.export()
  renameSync(p.dir, join(dir, 'unavailable'))
  const reopened = new ProjectStore(out)
  expect(reopened.export()).toEqual(expected)
  expect(JSON.parse(readFileSync(join(out, 'project.json'), 'utf8'))).toEqual(
    expected,
  )
  expect(readdirSync(out).filter((s) => s.endsWith('.asset'))).toHaveLength(2)
  writeFileSync(join(out, next.hash + '.asset'), 'damaged')
  expect(() => reopened.export()).toThrow(/integrity/)
})
it('rejects bad pins, collisions, missing bindings and stale commits', () => {
  const { c, p, place } = setup()
  expect(() =>
    p.stageAsset({ ...place, art: { ...place.art, hash: '0'.repeat(64) } }),
  ).toThrow(/pin mismatch/)
  expect(() => p.stageAsset({ ...place, instance: 'sky' })).toThrow(/namespace/)
  expect(() => c.register({ ...art, rig: ['unknown'] })).toThrow(/binding/)
  expect(() =>
    c.register({
      ...art,
      source: art.source.replace('url(#sky)', 'url(#gone)'),
    }),
  ).toThrow(/Unresolved/)
  const stale = p.stageAsset(place)
  p.commit(
    p.stageAsset({ ...place, instance: 'two', requestId: 'other' }).revision,
  )
  expect(() => p.commit(stale.revision)).toThrow(/Stale/)
})
it('offers catalog search and staged placement on the bound MCP project', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } =
    await import('@modelcontextprotocol/sdk/inMemory.js')
  const { projectServer } = await import('../src/tools/server')
  const { p, place } = setup()
  const server = projectServer(p)
  const client = new Client({ name: 'catalog-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const result = await client.callTool({
      name: 'catalog.search',
      arguments: { role: 'building' },
    })
    expect(
      JSON.parse((result.content as { text: string }[])[0]!.text)[0].pin,
    ).toEqual(place.art)
    const stage = await client.callTool({
      name: 'catalog.stage',
      arguments: { request: place },
    })
    expect(stage.isError).not.toBe(true)
    expect(p.inspect().revision).toBe(place.revision)
  } finally {
    await client.close()
    await server.close()
  }
})
