import { it, expect } from 'vitest'
import input from '../examples/acting/fox.film.json'
import raw from '../examples/acting/fox.acting.json'
import {
  actingSheet,
  compilePerformance,
  MissingArt,
} from '../src/characters/performance'
import { blinkEvent, eyePose } from '../src/characters/eyelids'
import { parseFilm } from '../src/film/core'
import { compileMotion } from '../src/motion/core'
const sheet = () => actingSheet.parse(raw)
const bake = (s = sheet(), film = parseFilm(input)) =>
  compilePerformance(film, s)
function sample(s = sheet()) {
  const m = compileMotion(bake(s).film.projects.scene!.motion)
  return (f: number, name: string, p = 'y') =>
    m.sample(f / 24).find((t) => t.target === name && t.property === p)!.value
}

it('closes in two frames, holds the seam, reopens in three and preserves the original gaze', () => {
  const s = sheet(),
    at = sample(s),
    rig = s.profile.controls.eyelids![0]
  s.blinks = []
  const reference = sample(s)
  for (const [i, amount] of [0, 0.5, 1, 0.75, 0.25, 0].entries()) {
    expect(at(6 + i, 'upper0')).toBeCloseTo(
      -rig.upperTravel * (0.05 + 0.95 * amount),
    )
    expect(at(6 + i, 'lower0')).toBeCloseTo(rig.lowerTravel * amount)
  }
  for (let f = 0; f < 144; f++)
    for (const name of ['pupil0', 'pupil1'])
      for (const prop of ['x', 'y'])
        expect(at(f, name, prop)).toEqual(reference(f, name, prop))
  expect(
    bake().film.projects.scene!.motion.tracks.filter(
      (t) =>
        /^(lid|upper|lower|pupil)/.test(t.target) &&
        t.property.startsWith('scale'),
    ),
  ).toEqual([])
})

it('allows concurrent left and right winks with different hold times across a camera cut', () => {
  const s = sheet()
  s.blinks = [
    blinkEvent.parse({ frame: 63, eye: 'left', holdFrames: 4 }),
    blinkEvent.parse({ frame: 65, eye: 'right', closeFrames: 1 }),
  ]
  const at = sample(s)
  const rig = s.profile.controls.eyelids![0]
  for (let f = 63; f <= 66; f++) expect(at(f, 'upper0')).toBe(-rig.upperTravel)
  expect(at(63, 'upper1')).not.toBe(-rig.upperTravel)
  expect(at(65, 'upper1')).toBe(-rig.upperTravel)
  expect(at(66, 'upper1')).not.toBe(-rig.upperTravel)
  const take = bake(s)
  expect(compilePerformance(take.film, take.sheet).film).toEqual(take.film)
})

it('restores the current expression after a blink, including a mid-blink expression change', () => {
  for (const blocking of [false, true]) {
    const s = sheet()
    s.blocking = blocking
    s.blinks = []
    const b = s.beats[1]!
    b.expression = 'tired'
    b.override = { eyes: { right: { lower: 0.58 } } }
    expect(eyePose(b, 'right')).toEqual({ upper: 0.63, lower: 0.58 })
    const rest = sample(s)
    s.blinks = [
      blinkEvent.parse({
        eye: 'left',
        frame: 11,
        holdFrames: 2,
        openFrames: 3,
      }),
    ]
    const at = sample(s)
    for (let f = 0; f < 24; f++) {
      for (const p of ['lower', 'upper']) {
        expect(at(f, p + '1')).toBeCloseTo(rest(f, p + '1'))
        if (f <= 9 || f >= 15)
          expect(at(f, p + '0')).toBeCloseTo(rest(f, p + '0'))
      }
    }
    expect(at(12, 'lower0')).toBe(s.profile.controls.eyelids![0].lowerTravel)
  }
})

it('protects recognition for the entire event and rejects invalid timing', () => {
  const s = sheet()
  s.blinks = [blinkEvent.parse({ frame: 8, eye: 'right', openFrames: 8 })]
  expect(bake(s).impact.suppressed).toEqual([8])
  s.blinks = [8, 12]
  expect(() => bake(s)).toThrow(/Overlapping/)
  s.blinks = [141]
  expect(() => bake(s)).toThrow(/outside/)
  expect(() => blinkEvent.parse({ frame: 5, openFrames: 0 })).toThrow()
  s.beats[0]!.override = { eyes: { left: { upper: 1.2 } } }
  expect(() => bake(s)).toThrow(/upper/)
})

it('rejects missing, shared, displaced and unmasked eyelids and competing procedural blinks', () => {
  const s = sheet(),
    c = s.profile.controls
  c.eyelids = undefined
  expect(() => bake(s)).toThrow(MissingArt)
  c.eyelids = sheet().profile.controls.eyelids!
  c.eyelids[0].upper = 'missing'
  expect(() => bake(s)).toThrow(MissingArt)
  c.eyelids[0].upper = 'pupil0'
  expect(() => bake(s)).toThrow(/Duplicate/)
  c.eyelids[0].upper = 'upper0'
  c.eyelids.reverse()
  expect(() => bake(s)).toThrow(/Detached/)
  const film = parseFilm(input)
  const project = film.projects.scene!
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  project.asset.source = project.asset.source.replace(
    'clip-path="url(#socket0)"',
    '',
  )
  expect(() => bake(sheet(), film)).toThrow(/stationary clip/)
  const other = parseFilm(input)
  other.projects.scene!.motion.presets.push({
    id: 'old',
    verb: 'blink',
    target: 'lid0',
    period: 2,
  })
  expect(() => bake(sheet(), other)).toThrow(/Conflicting eye/)
})

it('keeps the original compiler on the legacy eye transform and rejects mixed rig versions', () => {
  const s = sheet()
  s.compiler = 1
  expect(() => bake(s)).toThrow(/compiler 2/)
  delete s.profile.controls.eyelids
  expect(sample(s)(8, 'lid0', 'scaleY')).toBeCloseTo(0.06)
  s.blinks = [blinkEvent.parse({ frame: 8, eye: 'left' })]
  expect(() => bake(s)).toThrow(/compiler 2/)
})
