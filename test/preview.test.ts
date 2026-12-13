import { it, expect, vi, afterEach } from 'vitest'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import * as renderer from '../src/raster/isolated'
import { rasterize, rasterizeDetailed } from '../src/raster/rasterize'
import { renderPreview } from '../src/project/measure'
import { ProjectStore } from '../src/project/store'

const fixture = (name: string) =>
  readFileSync(
    new URL('../examples/preview/' + name + '.svg', import.meta.url),
    'utf8',
  )
const lamp = fixture('lantern'),
  off = fixture('offscreen')
const fault = fileURLToPath(
  new URL('../scripts/preview-fault.cjs', import.meta.url),
)
afterEach(() => vi.restoreAllMocks())
it('renders the reduced crash case without changing visible opacity or stroke', () => {
  const r = rasterizeDetailed(off, { width: 96 })
  expect(r).toMatchObject({
    renderer: 'resvg',
    width: 96,
    height: 96,
    adjusted: 1,
  })
  expect(
    r.bytes.equals(
      Buffer.from(rasterize(off.replace(/<path[^>]+\/>/, ''), { width: 96 })),
    ),
  ).toBe(true)
  const visible = off.replace('-960 960 960', '-960 -1900 960')
  expect(rasterizeDetailed(visible, { width: 96 }).adjusted).toBe(0)
  expect(
    rasterizeDetailed(visible.replace('<path', '<path stroke="#123456"'), {
      width: 96,
    }).adjusted,
  ).toBe(0)
})
it('preserves a cropped viewBox and its translated anchor at two sizes', () => {
  for (const width of [320, 640]) {
    const { bytes, height } = renderer.renderIsolated(lamp, {
      width,
      raw: true,
    })
    expect(height).toBe((width * 9) / 16)
    const center = ((height / 2) * width + width / 2) * 4
    expect([...bytes.subarray(center, center + 4)]).toEqual([255, 113, 44, 255])
    expect(bytes[3]).toBe(0)
  }
  expect(renderPreview(lamp)).toEqual(rasterize(lamp, { width: 640 }))
})
it('rejects oversized or invalid requests before returning a picture', () => {
  for (const width of [0, 1.5, Infinity, 4097])
    expect(() => rasterize(lamp, { width })).toThrow(/limit/)
  expect(() =>
    renderPreview(lamp.replace('height="1080"', 'height="5000"')),
  ).toThrow(/limit/)
  expect(() => rasterize('garbage')).toThrow(/invalid/)
})
it('fails closed during a measured edit and leaves the store usable', async () => {
  const path = mkdtempSync(join(tmpdir(), 'preview-test-'))
  try {
    const store = new ProjectStore(join(path, 'project')),
      base = store.init(lamp)
    const edit = {
      requestId: 'edit',
      target: 'lantern',
      revision: base.revision,
      fill: '#1177cc',
      backend: 'native',
    }
    const spy = vi
      .spyOn(renderer, 'renderIsolated')
      .mockImplementationOnce(renderer.createRenderer(fault))
    await expect(store.stage(edit)).rejects.toThrow(/Measurement unavailable/)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(store.inspect()).toEqual(base)
    const changed = await store.stage(edit)
    expect(changed.comparison?.protectedChanges).toBe(0)
    expect(changed.comparison?.changedPixels).toBeGreaterThan(0)
    store.commit(changed.revision)
    expect(store.move(changed.revision, 'undo')).toEqual(base)
  } finally {
    rmSync(path, { recursive: true, force: true })
  }
}, 15000)
it('returns specific failures on timeout and rejects incompatible fallback sources', () => {
  const fail = renderer.createRenderer(fault, 250)
  expect(() =>
    fail(lamp.replace('id="lamp"', 'id="stall"'), { raw: true }),
  ).toThrow(/timeout/)
  expect(() =>
    fail(lamp.replace('</svg>', '<text>hello</text></svg>')),
  ).toThrow(/fallback unavailable/)
})
