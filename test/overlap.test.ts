import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { bakeOverlap, overlapPlan } from '../src/motion/overlap'
import { assemble, compose } from '../scripts/performance/revelation'
import { sampleKeys } from '../src/motion/core'
import { evaluateFilm } from '../src/film/core'
import timing from '../examples/performance/phase-7/overlap/timing.json'
import shot from '../examples/performance/phase-7/overlap/shot.json'
const xml = readFileSync(
  'examples/performance/phase-7/overlap/revelation.svg',
  'utf8',
)
const source = assemble(shot, xml)
const recipe = () => overlapPlan.parse(timing)
const drivers = new Map([['reveal', (f: number) => 10 * Math.sin(f / 14)]])
describe('overlapping motion', () => {
  it('keeps the clock, reveal and dialogue tracks across takes', () => {
    const { films, plan, runs } = compose(source, timing)
    const other = (p: typeof source) =>
      p.projects.outside!.motion.tracks.filter(
        (t) => !t.target.startsWith('arm'),
      )
    for (const film of films) {
      expect(film.shots).toEqual(source.shots)
      expect(other(film)).toEqual(other(source))
      expect(evaluateFilm(film, 76).motionTime).toBeCloseTo(163 / 24)
    }
    for (const [name, { base, tip, stop, lastTip }] of runs) {
      const t = source.projects.outside!.motion.tracks.find(
        (t) => t.target === name,
      )!
      for (let i = 0; i <= plan.release; i++) {
        expect(base[i]).toBeCloseTo(sampleKeys(t.keys, (87 + i) / 24), 8)
        expect(tip[i]).toBe(0)
      }
      expect(lastTip - stop).toBe(10)
      expect(new Set(base.slice(stop)).size).toBe(1)
      expect(tip.slice(plan.settle).every((t) => t === 0)).toBe(true)
    }
  })
  it('separates the eight reversals without a spring', () => {
    const { runs } = compose(source, timing)
    const turns = Array.from(runs.values(), (r) => {
      const values = r.base.map((v) => Math.sign(r.base[9]!) * v)
      return 87 + values.indexOf(Math.min(...values))
    })
    expect(turns.sort()).toEqual([163, 165, 167, 169, 171, 174, 178, 181])
  })
  it('recomputes one arm without changing the seven others or moving the reveal', () => {
    const plan = recipe()
    const a = compose(source, plan)
    plan.parts[6]!.delay -= 5
    const b = compose(source, plan)
    for (const [key, run] of a.runs) {
      if (key === 'armR2') {
        expect(run.base.slice(0, 19)).toEqual(
          b.runs.get(key)!.base.slice(0, 19),
        )
        expect(run.lastTip - b.runs.get(key)!.lastTip).toBe(5)
      } else expect(run).toEqual(b.runs.get(key))
    }
  })
  it('preserves authored tip angles and travel limits', () => {
    const p = recipe()
    p.parts[0]!.tip = [
      [18, 0],
      [69, 8],
      [70, -4],
      [90, 0],
    ]
    const run = bakeOverlap(p, drivers).get('armL0')!
    expect(run.tip[69]).toBe(8)
    expect(run.tip[70]).toBe(-4)
    expect(run.lastTip).toBe(90)
    p.limit = 7
    expect(() => bakeOverlap(p, drivers)).toThrow(/Invalid tip/)
  })
  it('supports a reflected child and rejects direct and indirect cycles', () => {
    const p = recipe()
    p.parts[4]!.driver = 'armL0'
    p.parts[4]!.delay = 0
    p.parts[4]!.sign = -1
    const runs = bakeOverlap(p, drivers)
    expect(runs.get('armR0')!.base).toEqual(
      runs.get('armL0')!.base.map((n) => -n),
    )
    p.parts[0]!.driver = 'armR0'
    expect(() => bakeOverlap(p, drivers)).toThrow(/cycle/)
    p.parts[0]!.driver = 'armL0'
    expect(() => bakeOverlap(p, drivers)).toThrow(/cycle/)
  })
  it('rejects duplicate writers, missing sources and stops beyond the shot', () => {
    const p = recipe()
    p.parts[0]!.driver = 'missing'
    expect(() => bakeOverlap(p, drivers)).toThrow(/Missing driver/)
    p.parts[0]!.id = 'armR0'
    expect(() => bakeOverlap(p, drivers)).toThrow(/Duplicate/)
    expect(() => compose(source, { ...timing, settle: 90 })).toThrow(
      /Stop outside/,
    )
    expect(() => compose(source, { ...timing, fps: 25 })).toThrow(/clock/)
  })
  it('warms the spring using real pre-roll and stays still for a held source', () => {
    const p = recipe()
    const sample = (n: number) =>
      bakeOverlap({ ...p, preRoll: n }, drivers).get('armL0')!
    expect(sample(18).tip).not.toEqual(sample(0).tip)
    expect(sample(18)).toEqual(sample(18))
    const still = bakeOverlap(p, new Map([['reveal', () => 6]]))
    for (const run of still.values()) expect(run.lastTip).toBe(0)
  })
})
