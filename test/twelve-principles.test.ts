import { describe, expect, it } from 'vitest'
import {
  learned as r, lesson, loadResponse, anticipate, separation, listen, plan, flutter,
  inbetween, drag, distanceFraction, swing, gesture, push, section, characterDesign,
  performanceClock, exposureRows, filmRows, range, joint, approach, portraitRig,
  nasalSilhouette, lidStop, rotate, type XY,
} from '../src/motion/acting'

describe('Directed action, in lesson order', () => {
  it('keeps one policy and one review cue for each principle', () => {
    expect(Object.keys(r)).toHaveLength(12)
    for (let i = 1; i <= 12; i++) {
      const row = lesson(i)
      expect(row.selected).toHaveLength(2)
      expect(row.home.cue).toBeGreaterThanOrEqual(row.home.window[0]!)
      expect(row.home.cue).toBeLessThanOrEqual(row.home.window[1]!)
    }
    for (const i of [0, 2.5, 13]) expect(() => lesson(i)).toThrow()
  })
  it('01 compresses a soft section around the planted support', () => {
    const sample = (frame: number) => loadResponse({ frame, fps: 24, contact: 10, load: 1, speed: 1, compliance: .18 }, r['01'])
    expect(sample(8).height).toBeGreaterThan(1)
    expect(sample(12).height).toBeLessThan(.9)
    expect(sample(17).height).toBeGreaterThan(1)
    expect(sample(30).height).toBe(1)
    for (let f = 0; f < 31; ++f) expect(sample(f).width * sample(f).height).toBeCloseTo(1, 10)
  })
  it('02 spots the destination before gathering against the move', () => {
    const pose = (frame: number, travel: number) => anticipate({ frame, fps: 24, start: 18, duration: 12, weight: 1, travel }, r['02'])
    expect(pose(14, 10).aim).toBe(1)
    expect(pose(14, 10).counter).toBeLessThan(0)
    expect(pose(14, -10).counter).toBeGreaterThan(0)
    expect(pose(18, 10).counter).toBeCloseTo(0)
  })
  it('03 handles a reversed composition and a late response', () => {
    const [a,b] = separation(900, [875,20], r['03'])
    expect(a + 875).toBeCloseTo(600)
    expect(b + 20).toBeCloseTo(300)
    expect(listen(12, 5, 12, 20, r['03'])).toBe(5)
    expect(listen(20, 5, 12, 20, r['03'])).toBe(20)
  })
  it('04 retains planned breakdowns and repeatable straight-ahead detail', () => {
    const k = plan({ keys: [[0, 0], [9, 2]], extremes: [[6, 7]], breakdowns: [[4, 5]] }, r['04'])
    expect(inbetween(4, k)).toBe(5)
    expect(inbetween(5, k)).toBeLessThan(7)
    expect(() => plan({ keys: [[1,0],[1,3]] }, r['04'])).toThrow()
    expect(flutter(33, 24, 28, r['04']).slice(0, 8)).toEqual(flutter(8, 24, 28, r['04']))
  })
  it('05 lets the tip lag and settle after a stop', () => {
    const signal = Array.from({length: 96}, (_, i) => i < 10 ? 10 : 16)
    const root = drag(signal, 24, 1, 0, r['05'])
    const tip = drag(signal, 24, 1, 1, r['05'])
    expect(tip.slice(0, 8).every(n => Math.abs(n) < .0001)).toBe(true)
    expect(Math.abs(tip[12]!)).toBeGreaterThan(Math.abs(root[12]!))
    expect(Math.abs(tip.at(-1)!)).toBeLessThan(.02)
  })
  it('06 eases to a stop and keeps speed into a collision', () => {
    expect(distanceFraction(.1, r['06'], 'deliberate')).toBeLessThan(.1)
    expect(distanceFraction(.9, r['06'], 'collision')).toBeLessThan(.9)
    expect(distanceFraction(.9, r['06'], 'deliberate')).toBeGreaterThan(.9)
  })
  it('07 keeps radius at every point even with unequal spacing', () => {
    for (const t of [0, .18, .42, .78, 1]) {
      const p = swing([10,0], [0,10], 90, t, t*t, r['07'])
      expect(range(p, [0,0])).toBeCloseTo(10)
    }
  })
  it('08 gives the second action room and releases it', () => {
    const at = (frame: number) => gesture({ frame, fps: 24, cue: 9, release: 25, duration: 10, amplitude: 20 }, r['08'])
    expect(at(9)).toBe(0)
    expect(at(21)).toBeCloseTo(5.3)
    expect(at(37)).toBe(0)
  })
  it('09 protects sync and exports the same clock in both numbering systems', () => {
    const b = { frames: 25, fps: 24, keys: [8, 10, 20], waits: [7,14], fast: [[9,11] as [number, number]] }
    const m = performanceClock(b)
    for (const i of [0, 8, 9, 10, 11, 20, 24]) expect(m.rows[i]).toBe(i + 1)
    expect(m.source.slice(14,18)).toEqual([14,14,14,14])
    expect(m.source[18]).toBe(18)
    expect(m.rows).toEqual(m.source.map(i => i + 1))
    expect(() => performanceClock({...b, keys: [25]})).toThrow()
    expect(() => performanceClock({...b, fast: [[8,4]]})).toThrow()
  })
  it('10 preserves rests and emphasizes brief accents', () => {
    expect(push(9, 0, .12, r['10'])).toBe(9)
    expect(push(9, 1, .12, r['10'])).toBeGreaterThan(push(9, 1, .57, r['10']))
  })
  it('11 projects relief and sorts overlapping plates stably', () => {
    const view = section({ yaw: 0, pitch: 0, distance: 100 }, r['11'])
    expect(view.point([2, 3, 50]).xy).toEqual([4, 6])
    expect(view.order([4,-4,0], z => [0,0,z])).toEqual([-4,0,4])
    expect(() => view.point([0, 0, 100])).toThrow()
  })
  it('12 reduces small trim and preserves signature features', () => {
    const c = characterDesign(90, r['12'])
    expect(c.keep(.2, 'decoration')).toBe(false)
    expect(c.keep(.2, 'identity')).toBe(true)
    expect(c.keep(.2, 'feature')).toBe(true)
  })
})

describe('Projection and contact', () => {
  it('keeps the ink tip at the highest visible lid point after roll', () => {
    for (const side of [-1,1]) {
      const rig = portraitRig({planes:{}}, {yaw: 36 * side, pitch: 2, center: [30,15], height: 350})
      const bridge = nasalSilhouette(rig,.014,[30, -34])
      const lid: XY[] = [[30+48*side,-8],[30+67*side,-18],[30+86*side,-13]]
      for (const angle of [-19,-9,0,7,18]) {
        const y = lidStop(bridge.edge, lid, angle)
        const start = rotate([bridge.edge(y), y], angle)[1]
        expect(start).toBeCloseTo(Math.min(...lid.map(p => rotate(p, angle)[1])), 8)
      }
      expect(bridge.margin(t => [bridge.edge(0)+side*(t-.35),0])).toBeCloseTo(.35,5)
      expect(bridge.margin(() => [bridge.edge(0)-side,0])).toBe(1)
      expect(bridge.margin(() => [bridge.edge(0)+side,0])).toBe(0)
    }
    expect(() => lidStop(y => y, [])).toThrow()
    expect(() => lidStop(y => y, [[0,0]], 90)).toThrow()
  })
  it('keeps both rigid segments and releases only after the last touch', () => {
    const p = joint([0,0],[7,0],4,5,1)
    expect(range([0,0],p)).toBeCloseTo(4)
    expect(range([7,0],p)).toBeCloseTo(5)
    expect(() => joint([0,0],[10,0],4,5,1)).toThrow()
    for (let f=74; f<=82; f++)
      expect(approach([30,40],[10,20],f,[64,74,82,91])).toEqual([10,20])
  })
  it('numbers reused exposures once and converts screen Y in one place', () => {
    const cells = ['closed','open','open','closed']
    const ids = exposureRows(cells)
    expect(ids.cells).toEqual([1,2,2,1])
    expect(ids.ranges[1]).toMatchObject({start:1,end:3})
    const sheet = filmRows(cells,24)
    sheet.move('mask',v => [7,v==='open'?4:2])
    sheet.expose('read',v => v)
    const result = sheet.build(1)
    expect(result.motion.tracks.find(t => t.property === 'y')!.keys.map(k => k.value)).toEqual([-2,-4,-2])
    expect(result.sheet.layers[0]!.ranges).toEqual(ids.ranges)
  })
})
