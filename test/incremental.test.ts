import { describe, it, expect, vi } from 'vitest'
import { createComparison, measurePart } from '../src/project/measure'
import { FramePlan, indexArtwork, previewBatch } from '../src/compile/preview'
import { emptyMotion } from '../src/motion/core'
import * as renderer from '../src/raster/isolated'
import { applyFill } from '../src/project/exchange'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60" viewBox="0 0 100 60">
<defs><linearGradient id="gold"><stop offset="0" stop-color="#ffff00"/></linearGradient>
<clipPath id="crop"><rect id="window" width="64" height="50"/></clipPath>
<mask id="mask"><rect width="100" height="60" fill="#ffffff"/></mask></defs>
<g id="group" transform="translate(10 5)" mask="url(#mask)" clip-path="url(#crop)">
<rect id="tile" x="20" y="10" width="18" height="24" fill="#f05041"/>
<rect id="other" x="50" width="12" height="22" fill="url(#gold)"/>
</g></svg>`
function film() {
  const motion = emptyMotion()
  motion.tracks.push({
    id: 'rise',
    target: 'tile',
    property: 'y',
    keys: [
      { time: 0, value: 0 },
      { time: 1, value: 2 },
      { time: 2, value: 0 },
    ],
  })
  return {
    version: 1,
    id: 'scene',
    title: 'tiles',
    width: 100,
    height: 60,
    background: '#ffffff',
    fps: 24,
    projects: {
      a: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion,
      },
    },
    shots: ['first', 'second'].map((id) => ({
      id,
      project: 'a',
      durationFrames: 60,
      camera: [
        { frame: 0, x: 50, y: 30, scale: 1 },
        { frame: 12, x: 52, y: 30, scale: 1 },
        { frame: 24, x: 50, y: 30, scale: 1 },
      ],
    })),
  }
}
describe('incremental film preview', () => {
  it('tracks definition users, inherited transforms, masks and clipping', () => {
    const art = indexArtwork(svg)
    expect(art.affected(['gold'])).toContain('other')
    for (const id of ['group', 'mask', 'crop', 'window'])
      expect(art.affected([id])).toEqual(
        expect.arrayContaining(['tile', 'other']),
      )
    expect(() => art.paint('other', '#aa1122')).toThrow(/solid fill/)
  })
  it('keys by evaluated pose and frame, including the shot and attachment state', () => {
    const base = film(),
      plan = new FramePlan(base)
    const camera = {
      kind: 'camera',
      shot: 'first',
      key: 1,
      axis: 'scale',
      value: 1.2,
    } as const
    const motion = {
      kind: 'motion',
      project: 'a',
      track: 'rise',
      key: 1,
      value: 9,
    } as const
    for (const frame of [1, 11, 12, 13, 23])
      expect(plan.resolve(frame, camera).key).not.toBe(
        plan.resolve(frame, null).key,
      )
    for (const frame of [0, 24, 72])
      expect(plan.resolve(frame, camera).key).toBe(
        plan.resolve(frame, null).key,
      )
    for (const frame of [1, 24, 47, 84])
      expect(plan.resolve(frame, motion).key).not.toBe(
        plan.resolve(frame, null).key,
      )
    expect(plan.resolve(49, motion).key).toBe(plan.resolve(49, null).key)
    expect(plan.resolve(12, null).key).not.toBe(plan.resolve(72, null).key)
    base.projects.a.asset.source = svg.replace('10 5', '11 5')
    expect(new FramePlan(base).identity).not.toBe(plan.identity)
  })
  it('keeps alternatives independent and rejects unsupported edits', () => {
    const plan = new FramePlan(film()),
      start = JSON.stringify(plan.film)
    const paint = {
      kind: 'fill',
      project: 'a',
      target: 'tile',
      fill: '#eecc00',
    } as const
    expect(JSON.stringify(plan.resolve(10, paint).film)).toContain('#eecc00')
    expect(JSON.stringify(plan.resolve(10, null).film)).toBe(start)
    expect(() => plan.resolve(10, { ...paint, fill: 'url(#gold)' })).toThrow()
    expect(() => plan.resolve(10, { ...paint, target: 'group' })).toThrow()
    expect(() => plan.resolve(120, null)).toThrow()
    expect(() =>
      plan.resolve(10, {
        kind: 'camera',
        shot: 'first',
        key: 0,
        axis: 'scale',
        value: 0,
      }),
    ).toThrow()
    expect(() =>
      previewBatch.parse({ requests: Array(101).fill({ frame: 0 }) }),
    ).toThrow()
    expect(JSON.stringify(plan.film)).toBe(start)
  })
  it('uses a complete render when the dependency graph is unsupported', () => {
    const data = film()
    data.projects.a.asset.source = svg.replace(
      '<g id="group"',
      '<g filter="url(#f)" id="group"',
    )
    expect(new FramePlan(data).resolve(0, null).art).toBeNull()
  })
  it('reuses three native layers, invalidates after an ancestor change, and still verifies each new candidate', () => {
    const compare = createComparison(),
      paint = (s: string) => applyFill(s, { target: 'tile', fill: '#112233' })
    const oracle = measurePart(svg, 'tile', 96, paint(svg))
    const spy = vi.spyOn(renderer, 'renderIsolated')
    try {
      expect(compare(svg, 'tile', 96, paint(svg))).toEqual(oracle)
      expect(spy).toHaveBeenCalledTimes(4)
      expect(compare(svg, 'tile', 96, paint(svg))).toEqual(oracle)
      expect(spy).toHaveBeenCalledTimes(5)
      const next = svg.replace('10 5', '13 5')
      expect(compare(next, 'tile', 96, paint(next)).bounds).not.toEqual(
        oracle.bounds,
      )
      expect(spy).toHaveBeenCalledTimes(9)
      expect(
        compare(next, 'tile', 96, paint(next).replace('#ffff00', '#ff0011'))
          .protectedChanges,
      ).toBeGreaterThan(0)
      expect(spy).toHaveBeenCalledTimes(10)
    } finally {
      spy.mockRestore()
    }
  }, 20000)
})
