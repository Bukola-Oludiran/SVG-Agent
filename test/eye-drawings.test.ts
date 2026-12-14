import { it, expect } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProjectStore } from '../src/project/store'
import { parseFilm } from '../src/film/core'
import { compileMotion } from '../src/motion/core'
import { inspectSvg } from '../src/project/artwork'
import {
  actingSheet,
  compilePerformance,
  MissingArt,
} from '../src/characters/performance'
import { blinkEvent } from '../src/characters/eyelids'
import {
  eyeDrawings,
  validateEyeDrawings,
} from '../src/characters/eye-drawings'
import { drawEye } from '../src/characters/draw-eye'
import film from '../examples/acting/fox-poses.film.json'
import raw from '../examples/acting/fox-poses.acting.json'

const sheet = () => actingSheet.parse(raw)
const bake = (s = sheet(), input = parseFilm(film)) =>
  compilePerformance(input, s)
it('selects one eye drawing per side, preserves gaze and omits the full eye interior at closure', () => {
  const take = bake()
  expect(take.impact.suppressed).toEqual([20])
  expect(take.impact.eyeChanges?.[0]).toContainEqual({
    frame: 8,
    target: 'lid0-pose-23',
  })
  const motion = compileMotion(take.film.projects.scene!.motion)
  for (let f = 0; f < 144; f++) {
    const sample = motion.sample(f / 24)
    for (const i of [0, 1]) {
      const visible = sample.filter(
        (s) =>
          s.target.startsWith('lid' + i + '-pose-') &&
          s.property === 'visible' &&
          s.value === 1,
      )
      expect(visible).toHaveLength(1)
      if (f === 8) expect(visible[0]!.target).toBe('lid' + i + '-pose-23')
      if (f === 20) expect(visible[0]!.target).toBe('lid' + i + '-pose-0')
      const gaze = sample.filter((s) =>
        s.target.startsWith('lid' + i + '-pupil-'),
      )
      for (const prop of ['x', 'y']) {
        const values = gaze
          .filter((s) => s.property === prop)
          .map((s) => s.value)
        expect(values).toHaveLength(23)
        expect(new Set(values).size).toBe(1)
      }
      expect(gaze).toHaveLength(46)
    }
  }
  expect(compilePerformance(take.film, take.sheet).film).toEqual(take.film)
})

it('keeps a held wink through the cut, restores the expression and supports independent eyes', () => {
  const s = sheet()
  s.blinks = [blinkEvent.parse({ frame: 63, eye: 'right', holdFrames: 5 })]
  const m = compileMotion(bake(s).film.projects.scene!.motion)
  const active = (f: number) =>
    m
      .sample(f / 24)
      .filter((t) => t.target.endsWith('pose-23') && t.value === 1)
      .map((t) => t.target)
  for (let f = 63; f <= 67; f++) expect(active(f)).toEqual(['lid1-pose-23'])
  expect(active(70)).toEqual([])
  s.beats[0]!.override = { eyes: { left: { upper: 1, lower: 1 } } }
  s.blocking = true
  expect(bake(s).impact.eyeChanges![0]![0]).toEqual({
    frame: 0,
    target: 'lid0-pose-23',
  })
})

it('rejects mixed versions, absent drawings, duplicate poses, orphaned and scaled pupil art', () => {
  const s = sheet(),
    rig = s.profile.controls.eyeDrawings![0]
  s.compiler = 2
  expect(() => bake(s)).toThrow(/compiler 3/)
  s.compiler = 3
  const other = sheet()
  delete other.profile.controls.eyeDrawings
  expect(() => bake(other)).toThrow(MissingArt)
  const p = rig.poses[1]!
  expect(() =>
    eyeDrawings.parse({
      ...rig,
      poses: [rig.poses[0], p, p, rig.poses.at(-1)],
    }),
  ).toThrow()
  expect(() =>
    eyeDrawings.parse({
      ...rig,
      poses: [rig.poses[0], p, { ...rig.poses.at(-1), pupil: 'leak' }],
    }),
  ).toThrow()
  p.target = 'absent'
  expect(() => bake(s)).toThrow(MissingArt)
  const base = parseFilm(film)
  base.projects.scene!.motion.presets.push({
    id: 'old',
    verb: 'blink',
    period: 1,
    target: p.pupil!,
  })
  expect(() => bake(sheet(), base)).toThrow(/Conflicting eye/)
  const detached = sheet(),
    poses = detached.profile.controls.eyeDrawings![0].poses
  const pupil = poses[1]!.pupil
  poses[1]!.pupil = poses[2]!.pupil
  poses[2]!.pupil = pupil
  expect(() => bake(detached)).toThrow(/clipped interior/)
})

it('generates a reusable clipped rig and rejects fixed outlines, stray whites and missing clips', () => {
  const opt = { id: 'eye', x: 22, y: 71, rx: 14, ry: 10, count: 5 }
  const { svg, rig } = drawEye(opt)
  const check = (art: string) =>
    validateEyeDrawings(
      inspectSvg('<svg xmlns="http://www.w3.org/2000/svg">' + art + '</svg>')
        .byId,
      'eye',
      rig,
    )
  check(svg)
  expect(() =>
    check(svg.replace('<g id="eye">', '<g id="eye"><path d="M1 1 L3 3"/>')),
  ).toThrow(/fixed artwork/)
  expect(() =>
    check(
      svg.replace(
        'id="eye-pose-4" opacity="0">',
        'id="eye-pose-4" opacity="0"><circle r="1"/>',
      ),
    ),
  ).toThrow(/lid paths/)
  expect(() =>
    check(svg.replace('clip-path="url(#eye-pose-0-clip)"', '')),
  ).toThrow(/clipped interior/)
  expect(() => drawEye({ ...opt, id: '" unsafe' })).toThrow()
})

it('persists a stack and its bake receipt through preview, apply, reopen and undo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'eyedraw-'))
  try {
    const store = new ProjectStore(join(dir, 'store'))
    const { revision } = store.init(JSON.stringify(film))
    const stage = store.stageActing({
      revision,
      requestId: 'eyes',
      sheet: sheet(),
    })
    expect(store.inspect().revision).toBe(revision)
    store.applyActing(stage.revision!)
    const saved = new ProjectStore(join(dir, 'store')).inspectActing().sheet!
    expect(saved.compiler).toBe(3)
    expect(saved.bake!.tracks.length).toBeGreaterThan(64)
    expect(store.move(stage.revision!, 'undo').revision).toBe(revision)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
