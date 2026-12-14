import { it, expect, afterEach } from 'vitest'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  readFileSync,
} from 'node:fs'
import { rehearsal } from '../scripts/delivery/rehearsal.mjs'
import {
  compileDelivery,
  reviseDelivery,
  fingerprint,
} from '../src/film/delivery/plan'
import {
  openPackage,
  repack,
  mixStems,
  restoreStem,
} from '../src/film/delivery/package'
import { resume, validateFrames } from '../scripts/delivery/resume.mjs'
import { sheets } from '../scripts/delivery/sheets.mjs'
import { maxAudioBytes } from '../src/film/audio'
import type { Renderer } from '../scripts/delivery/render.mjs'
const dirs: string[] = []
afterEach(() => {
  for (const path of dirs.splice(0))
    rmSync(path, { recursive: true, force: true })
})
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'delivery-'))
  dirs.push(dir)
  const root = join(dir, 'source'),
    d = rehearsal(root, true)
  return { dir, root, d, cache: join(dir, 'cache') }
}
const mock = (engine = 'test', broken = false) =>
  ({
    engine,
    environment: { browser: 'test' },
    memory: () => ({ browserPeak: 0, hostPeak: 0 }),
    mount: async () => ({
      seek: async () => {},
      capture: async (frame: number) =>
        Buffer.from('frame-' + frame + (broken ? '-mismatch' : '')),
      close: async () => {},
    }),
  }) as unknown as Renderer
it('pins excluded reels, preserves overrides and rebuilds only dependent chunks', () => {
  const { d, root, dir } = setup()
  const edit = {
    scope: 'shared',
    scene: 'harbor',
    revision: d.revision,
    target: 'sail',
    fill: '#112233',
    exclude: ['reel2'],
  }
  const shared = reviseDelivery(d, edit)
  expect(shared.affected).toEqual(['shot1'])
  expect(shared.rebuild).toEqual([0, 12, 24])
  expect(shared.result.library[3]!.pin).toEqual(d.library[3]!.pin)
  expect(shared.result.library[0]!.pin.version).toBe(2)
  expect(repack(root, join(dir, 'new'), shared.result).revision).toBe(
    shared.result.revision,
  )
  expect(() => reviseDelivery(shared.result, edit)).toThrow(/Stale/)
  const local = reviseDelivery(d, {
    scope: 'local',
    revision: d.revision,
    shot: 'shot1',
    target: 'sail',
    fill: '#f01256',
  })
  expect(local.affected).toEqual(['shot1'])
  const revision = local.result.revision
  const next = reviseDelivery(local.result, { ...edit, revision, exclude: [] })
  expect(next.affected).toEqual(['shot4'])
  expect(next.result.library[0]!.visual).toBe(local.result.library[0]!.visual)
  expect(openPackage(root).revision).toBe(d.revision)
})
it('accounts for solver history, transitions and declared holds', () => {
  const { d } = setup(),
    m = structuredClone(d.manifest)
  const s = m.reels[0]!.shots[0]!
  s.performance = {
    id: 'ship',
    tracks: ['track0'],
    hold: { frame: 6, frames: 10 },
  }
  s.motionStartFrame = 18
  const { chunks } = compileDelivery(m, d.assets)
  expect(chunks[0]!.to).toBe(17)
  expect(chunks[1]!.from).toBe(2)
  expect(chunks[1]!.to).toBe(30)
  expect(chunks[2]!.from).toBe(14)
})
it('validates the stem hash before recovery and isolates sound changes from picture', () => {
  const { d, dir, root } = setup()
  const { result, rebuild } = reviseDelivery(d, {
    revision: d.revision,
    scope: 'stem',
    stem: 'flight',
    gain: 0.5,
    mute: false,
  })
  expect(rebuild).toEqual([])
  expect(mixStems(root, d)!.report.hash).not.toBe(
    mixStems(root, result)!.report.hash,
  )
  expect(maxAudioBytes).toBe(64 * 1024 * 1024)
  const wav = join(root, d.manifest.stems[0]!.hash + '.wav'),
    missing = join(dir, 'missing.wav')
  renameSync(wav, missing)
  expect(() => openPackage(root)).toThrow(/Missing/)
  expect(() => restoreStem(root, join(root, 'manifest.json'))).toThrow(
    /matching/,
  )
  restoreStem(root, missing)
  expect(openPackage(root).revision).toBe(d.revision)
  writeFileSync(wav, 'corrupt')
  expect(() => openPackage(root)).toThrow(/hash/)
})
it('rejects external paths, unavailable fonts, missing terms and stale pins', () => {
  const { root, dir, d } = setup()
  for (const license of [
    '',
    'unknown',
    'https://host/art',
    '/Users/local',
    'file:abc',
    '../unresolved',
  ]) {
    const m = structuredClone(d.manifest)
    m.stems[0]!.license = license
    expect(() => compileDelivery(m, d.assets)).toThrow()
  }
  const m = structuredClone(d.manifest),
    pin = m.scenes[0]!.pin
  const asset = d.assets.get(pin.hash)!
  const changed = {
    ...asset,
    source: asset.source.replace('<svg ', '<svg font-family="Unavailable" '),
  }
  d.assets.set(pin.hash, changed)
  expect(() => compileDelivery(m, d.assets)).toThrow(/pin/)
  const key = fingerprint(changed)
  pin.hash = key
  d.assets.set(key, changed)
  expect(() => compileDelivery(m, d.assets)).toThrow(/fonts/)
  const file = join(root, d.library[0]!.pin.hash + '.json')
  const outside = join(dir, 'outside')
  renameSync(file, outside)
  symlinkSync(outside, file)
  expect(() => openPackage(root)).toThrow(/local regular/)
})
it('recovers a partial chunk, invalidates stale environments and detects join mismatch', async () => {
  const { cache, d } = setup()
  const partial = await resume(d, cache, mock(), { stopAfter: 3 })
  expect(partial.complete).toBe(false)
  const next = await resume(d, cache, mock())
  expect(next.metrics.hits).toBe(3)
  if (!next.complete) throw Error('Missing index')
  expect(next.index.joins).toHaveLength(22)
  expect(() =>
    validateFrames([next.index.frames[0]!, next.index.frames[0]!], 2),
  ).toThrow(/duplicate/)
  await expect(resume(d, cache, mock('test', true))).rejects.toThrow(
    /join mismatch/,
  )
  const other = mock()
  other.environment.browser = 'other'
  expect((await resume(d, cache, other)).metrics.hits).toBe(0)
  expect((await resume(d, cache, mock('new'))).metrics.hits).toBe(0)
  writeFileSync(join(cache, next.index.frames[0]!.file), 'corrupt')
  expect((await resume(d, cache, mock())).metrics.hits).toBe(11)
})
it('retries one thumbnail batch without recapturing completed inputs', async () => {
  const { d, cache, dir } = setup()
  await resume(d, cache, mock())
  let calls = 0
  const out = join(dir, 'sheets')
  const result = sheets(d, cache, out, 62, (b) => {
    if (++calls === 8) throw Error('Transient')
    return b
  })
  expect(result).toMatchObject({ batches: 6, retries: 1, reused: 7 })
  expect(calls).toBe(63)
  expect(sheets(d, cache, out, 62).reused).toBe(62)
  expect(
    readFileSync(join(out, 'index.html'), 'utf8').match(/<figure>/g),
  ).toHaveLength(62)
})
