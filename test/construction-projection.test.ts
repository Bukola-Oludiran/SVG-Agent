import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import {
  findDrawingMethods,
  searchLessons,
  lessons,
  constructionAdvice,
  example,
  diagnoseProjection,
  prepareDrawing,
  constructDrawing,
  describeProjection,
  lengthenLens,
  type Alignment,
} from '../src/construction'

describe('Construction | controls in symptom reports', () => {
  it('handles both possessive forms and controls on unfamiliar characters', () => {
    for (const [term, id] of [
      ['Sam’s shoulder joints overlap', 'counterpose'],
      ["The conductor's hips are stacked", 'counterpose'],
      ['The left boot is gigantic', 'cone'],
      ['One wrist is larger', 'cone'],
      ['Her far eye has disappeared', 'eyelids'],
      ['Willow’s toes are floating', 'sole'],
      ['My thumb goes through the handle', 'hand-pads'],
    ] as const)
      expect(findDrawingMethods(term)[0]?.id, term).toBe(id)
    const q = 'Two shoulders overlap and the wrist seems huge'
    expect(findDrawingMethods(q, 2).map((m) => m.id)).toEqual(['counterpose', 'cone'])
    const all = findDrawingMethods(q, 99)
    expect(new Set(all).size).toBe(all.length)
    expect(findDrawingMethods(q, 0)).toEqual([])
    expect(constructionAdvice(q)).toContain('drawing_method diagnose')
    expect(constructionAdvice(q)).toContain('counterpose')
  })
  it('keeps page numbers, folds, IDs, unrelated clauses and geometric terms intact', () => {
    for (const q of [
      'H69',
      'R 92',
      'fifth fold',
      'S-curve',
      'A huge box. Hand study',
      'Heat shield. The shoulders turn. The hull panels overlap.',
      'constructor',
      '',
      ...lessons.map((l) => l.id),
    ])
      expect(
        findDrawingMethods(q).map((l) => l.id),
        q,
      ).toEqual(searchLessons(q).map((l) => l.id))
  })
})
const source = resolve('examples/construction/corrections/stride.json')
describe('Construction | controlled lens diagnosis', () => {
  it('agrees with the two published views and preserves the source', () => {
    const input = JSON.parse(readFileSync(source, 'utf8'))
    const { board, plan } = prepareDrawing(input)
    const initial = JSON.stringify(board.report)
    const p = diagnoseProjection(board.report, plan.size)
    const { current, test, cues } = p.subjects[0]!
    expect(current.body!.shoulders.px).toBeCloseTo(32.671, 2)
    expect(test!.body!.shoulders.px).toBeCloseTo(41.31, 2)
    expect(test!.body!.wristScale.ratio).toBeCloseTo(1.1336, 4)
    expect(cues.map((c) => c.method)).toEqual(expect.arrayContaining(['counterpose', 'cone', 'eyelids']))
    expect(describeProjection(p)).toContain('29.0% → 13.4%')
    expect(p.trial!.distance).toBeCloseTo(23.78, 5)
    expect(JSON.stringify(board.report)).toEqual(initial)
  })
  it('predicts an independent redraw with several actors, a camera shift and a rotated head', () => {
    const items = [
      { type: 'figure', id: 'runner', twist: 24, hipTilt: 7 },
      { type: 'head', id: 'mate', at: [1.9, 0.3, -1.4], rotate: [8, 3, -6] },
    ]
    const plan = {
      items,
      size: 1000,
      camera: { azimuth: -38, roll: -8, elevation: 5, distance: 12, shift: [0.12, 0.09] },
      layers: ['gesture', 'landmarks'],
    }
    const original = prepareDrawing(plan).board.report
    const delta = diagnoseProjection(original, 1000, 1.56)
    const second = constructDrawing({ ...plan, camera: lengthenLens(original.camera, 1.56) }).report
    expect(delta.subjects.map((s) => s.id)).toEqual(['runner', 'mate'])
    for (const subject of delta.subjects) {
      const actual = second.controls[subject.id]!.alignment as Alignment
      expect(subject.test?.face?.eyes.px).toBeCloseTo(actual.face!.eyes.px, 8)
      expect(subject.test?.face?.eyeScale.ratio).toBeCloseTo(actual.face!.eyeScale.ratio, 8)
      if (actual.body) {
        expect(subject.test!.body!.hips.px).toBeCloseTo(actual.body.hips.px, 8)
        expect(subject.test!.body!.ankleScale.ratio).toBeCloseTo(actual.body.ankleScale.ratio, 8)
      } else expect(subject.test!.body).toBeUndefined()
    }
    expect(diagnoseProjection(original, 1000, 2, 'mate').subjects).toHaveLength(1)
    expect(() => diagnoseProjection(original, 1000, 2, 'constructor')).toThrow(/ID/)
    expect(() => diagnoseProjection(original, 1000, 1)).toThrow(/factor/)
    expect(() => diagnoseProjection(original, 0)).toThrow(/pixels/)
  })
  it('gives an explicit reason instead of inventing a second view outside the lens model', () => {
    for (const camera of [{ projection: 'orthographic' }, { projection: 'curvilinear' }, { fov: 2 }]) {
      const data = prepareDrawing({ items: [{ type: 'head', id: 'pilot' }], camera })
      const p = diagnoseProjection(data.board.report, 1200)
      expect(p.reason).toBeTruthy()
      expect(p.trial).toBeUndefined()
      expect(p.subjects[0]!.test).toBeUndefined()
      expect(describeProjection(p)).not.toContain(' → ')
    }
    expect(() => diagnoseProjection(prepareDrawing(example('wheel').plan).board.report, 500)).toThrow(
      /head or figure/,
    )
    const plan = example('run').plan
    const { report } = constructDrawing({ ...plan, layers: ['gesture'], sheet: { kind: 'turn' } })
    expect(() => diagnoseProjection(report, 500)).toThrow(/one camera/)
  })
  it('returns a JSON comparison from the CLI without saving an edit', () => {
    const run = spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        'cli.ts',
        'construct',
        'diagnose',
        source,
        '--longer',
        '2.4',
        '--actor',
        'oru',
        '--json',
      ],
      { encoding: 'utf8' },
    )
    expect(run.status, run.stderr).toBe(0)
    const probe = JSON.parse(run.stdout)
    expect(probe.trial.distance).toBeCloseTo(11.89 * 2.4)
    expect(probe.subjects[0].current.body.shoulders.px).toBeCloseTo(32.671, 2)
  }, 15000)
})
