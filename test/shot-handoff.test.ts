import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildShot, reviseShot } from '../scripts/shot-handoff.mts'
import { fingerprint } from '../src/film/continuity/schema'
import { compileMotion } from '../src/motion/core'
import motion from '../examples/illustration/phase-6/handoff/source/motion.json'
import settings from '../examples/illustration/phase-6/handoff/source/shot.json'
import sheet from '../examples/illustration/phase-6/handoff/source/exposures.json'
import edit from '../examples/illustration/phase-6/handoff/edit.json'

const art = readFileSync(
  new URL('../examples/illustration/phase-6/handoff/source/art.svg', import.meta.url),
  'utf8',
)
const film = buildShot(art, motion, settings, sheet)
const digest = fingerprint(film)
const change = (changes: unknown) => reviseShot(film, digest, changes)
describe('editable study handoff', () => {
  it('builds a centered shot and preserves the exposure clock across a local revision', () => {
    const { film: second, moves, timingFrames } = change(edit)
    expect(second.shots).toEqual(film.shots)
    expect(second.shots[0]?.durationFrames).toBe(48)
    expect(moves.map((k) => [k.from, k.to])).toEqual([
      [6, 9],
      [18, 21],
      [30, 33],
    ])
    expect(timingFrames).toEqual(Array.from({ length: 40 }, (_, i) => i + 7))
    const a = film.projects.study!,
      b = second.projects.study!
    expect(b.source).toEqual({ ...a.source, text: artSource(a.source).replace('#54dfcb', '#ff8065') })
    expect(b.asset).toEqual({ ...a.asset, source: artSource(b.source) })
    expect(fingerprint(film)).toBe(digest)
    const [before, after] = [compileMotion(a.motion), compileMotion(b.motion)]
    for (let frame = 0; frame < 48; frame++) {
      const locked = before.sample(frame / 24).filter((s) => s.property === 'visible')
      expect(locked.filter((s) => s.value === 1).map((s) => s.target)).toEqual([frame < 12 ? 'dim' : 'lit'])
      expect(after.sample(frame / 24).filter((s) => s.property === 'visible')).toEqual(locked)
    }
  })
  it('rejects incompatible sources before building', () => {
    expect(() => buildShot(art, motion, { ...settings, width: 1024 })).toThrow(/viewBox/)
    expect(() => buildShot(art, motion, settings, { ...sheet, fps: 25 })).toThrow(/clocks/)
    expect(() => buildShot(art.replace('id="swing"', 'id="other"'), motion, settings)).toThrow(
      /Missing artwork/,
    )
    expect(() => buildShot(art, motion, settings, null)).toThrow()
  })
  it('requires a current film and precise paint selectors', () => {
    expect(() => reviseShot({ ...film, title: 'other' }, digest, edit)).toThrow(/Stale shot/)
    expect(() => change({})).toThrow(/Empty/)
    expect(() => change({ paint: [...edit.paint, ...edit.paint] })).toThrow(/paint/)
    expect(() => change({ paint: [{ ...edit.paint[0], from: '#000000' }] })).toThrow(/paint/)
    expect(change({ paint: edit.paint }).timingFrames).toEqual([])
  })
  it('isolates private stops from shared gradients', () => {
    const input = buildShot(
      art
        .replace('<stop stop-color="#101938"', '<stop id="night" stop-color="#101938"')
        .replace('<stop stop-color="#a65342"', '<stop id="metal" stop-color="#a65342"'),
      motion,
      settings,
    )
    const tint = (id: string, from: string) =>
      reviseShot(input, fingerprint(input), { paint: [{ id, attribute: 'stop-color', from, to: '#112233' }] })
    expect(() => tint('metal', '#a65342')).toThrow(/private gradient/)
    expect(artSource(tint('night', '#101938').film.projects.study!.source)).toContain('#112233')
  })
  it.each([
    [{ start: 0, end: 1, frames: -1 }, /leaves shot/],
    [{ start: 6, end: 7, frames: 12 }, /collision/],
    [{ start: 7, end: 8 }, /No keys/],
    [{ tracks: ['missing'] }, /simple local/],
    [{ tracks: ['exposure:visible:lit'] }, /simple local/],
    [{ tracks: ['swing-turn', 'swing-turn'] }, /Invalid timing/],
    [{ frames: 0 }, /Invalid timing/],
  ] as const)('refuses unsafe shifts %j', (overrides, message) => {
    expect(() => change({ shift: { ...edit.shift, ...overrides } })).toThrow(message)
  })
})
function artSource(s: (typeof film.projects)[string]['source']) {
  if (s.kind !== 'svg') throw Error('Expected native source')
  return s.text
}
