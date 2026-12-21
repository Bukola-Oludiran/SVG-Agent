import { it, describe, expect } from 'vitest'
import {
  example,
  constructDrawing,
  fitConstruction,
  constructionSchema,
  comparisonSheet,
  applyVariation,
} from '../src/construction'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument } from '../src/ir/xml'
import { studySource } from '../src/construction/source'
import { distance2 } from '../src/construction/space'

describe('Construction | measured sheets', () => {
  it('projects one changed wheelbase throughout all views at the same scale', () => {
    const p = example('car-plans').plan
    for (const wheelbase of [3.2, 4.18]) {
      const data = { ...p, size: 901, layers: ['ink'], items: p.items.map((i) => ({ ...i, wheelbase })) }
      const { report, document } = constructDrawing(data)
      const { views, scale, transferError } = report.sheet!
      expect(transferError).toBeLessThan(1e-6)
      expect(new Set(views.map((v) => v.camera.span)).size).toBe(1)
      const { svg } = compileToSvg(document)
      const pins = svg
        .match(/<path id="plate-pins" d="([^"]+)/)![1]!
        .match(/-?\d+(?:\.\d+)?/g)!
        .map(Number)
      let k = 0
      for (const v of views) {
        expect(v.checks[0]?.value).toBeCloseTo(wheelbase, 7)
        for (const [x, y] of Object.values(v.pins)) {
          // Read the exported cross, independent of the report's transfer metric.
          expect((Math.abs((pins[k]! + pins[k + 2]!) * 0.5 - x) * 901) / 2).toBeLessThan(0.01)
          expect((Math.abs((pins[k + 5]! + pins[k + 7]!) * 0.5 - y) * 901) / 2).toBeLessThan(0.01)
          k += 8
        }
        const run =
          (distance2(v.pins['racer/rear-near-center']!, v.pins['racer/front-near-center']!) * 901) / 2
        expect(run).toBeCloseTo(v.checks[0]!.pixelDistance, 6)
        if (['top', 'elevation'].includes(v.name)) expect(run).toBeCloseTo(wheelbase * scale, 6)
        if (v.name === 'end') expect(run).toBeCloseTo(0, 7)
      }
    }
  }, 25000)
  it('preserves axle spacing and all selected pins across design alternatives, then compares the wing tips', () => {
    const shared = comparisonSheet(example('car-plans').plan, 'bodies')
    const car = constructDrawing({ ...shared, layers: ['ink'] })
    const tile = car.report.sheet!
    expect(tile.primary).toBe('original')
    expect(tile.views.map((v) => v.name)).toEqual(['original', 'compact', 'cargo', 'utility'])
    expect(new Set(tile.views.map((v) => v.camera.span)).size).toBe(1)
    for (const view of tile.views.slice(1)) {
      expect(view.checks[0]!.value).toBeCloseTo(3.6, 9)
      expect(view.changes!['racer/rear-near-center']!).toEqual({ units: 0, px: 0 })
      expect(view.changes!['racer/front-near-center']!).toEqual({ units: 0, px: 0 })
      expect(view.checks[0]!.pixelDistance).toBeCloseTo(tile.views[0]!.checks[0]!.pixelDistance, 9)
    }
    const wing = comparisonSheet(example('wing-plans').plan)
    const { views } = constructDrawing({ ...wing, layers: ['ink'] }).report.sheet!
    for (const view of views.slice(1)) {
      const tip = view.changes!['swift/starboard-leading-tip']!
      expect(tip.px).toBeGreaterThan(4)
      expect(tip.units).toBeGreaterThan(0.08)
      expect(view.changes!['swift/starboard-hinge-root']!.units).toBeLessThan(1e-6)
    }
  }, 20000)
  it('starts each variation from one source, keeps legal id combinations and reloads the same result', () => {
    const plan = { ...example('head-turns').plan, layers: ['ink'] as ['ink'] }
    const p = comparisonSheet(plan, 'expressions')
    const first = JSON.stringify(p)
    if (p.sheet?.kind !== 'compare') throw Error('Expected variations')
    const actors = p.sheet.choices.map((v) => applyVariation(p, v).items[0])
    expect(actors[0]).toMatchObject({ lids: { left: 0.31, right: 0.07 } })
    expect(actors[1]).toMatchObject({ lids: { left: 0, right: 0 } })
    expect(actors[2]).toMatchObject({ lids: { left: 0.11, right: 1 } })
    expect(JSON.stringify(p)).toBe(first)
    const { xml } = studySource(p)
    const loaded = compileToSvg(xmlToDocument(xml))
    expect(loaded.svg).toContain('study-plate-choice-2-wonder')
    expect(loaded.svg).toEqual(compileToSvg(xmlToDocument(studySource(p).xml)).svg)
    const simple = { items: [{ type: 'solid', id: 'box', shape: 'box' }] }
    const compare = {
      kind: 'compare',
      pins: ['box/origin'],
      choices: [{ name: 'pins' }, { name: 'pins-x' }, { name: 'rails', turn: 20 }],
    }
    const r = constructDrawing({ ...simple, sheet: compare })
    expect(new Set(r.document.root.children.map((s) => s.id)).size).toEqual(r.document.root.children.length)
    const make = (a: unknown) => () =>
      constructDrawing({ ...simple, sheet: { ...compare, choices: [a, ...compare.choices.slice(1)] } })
    expect(make({ name: 'original' })).toThrow(/distinct/)
    expect(make({ name: 'wrong', items: { box: { id: 'other' } } })).toThrow(/unchanged/)
    expect(make({ name: 'wrong', items: { box: { extra: false } } })).toThrow(/Comparison wrong/)
    expect(make({ name: 'wrong', items: { other: {} } })).toThrow(/No drawing item/)
    expect(make({ name: 'wrong', sheet: { kind: 'draft' } })).toThrow()
    expect(() => comparisonSheet(plan, 'sweep')).toThrow(/aircraft/)
  }, 20000)
  it('keeps comparison edits independent of the serialized size of defaults', () => {
    const raw = { items: Array.from({ length: 121 }, (_, i) => ({ type: 'figure', id: 'actor-' + i })) }
    const prepared = constructionSchema.parse(raw)
    expect(JSON.stringify(raw).length).toBeLessThan(131072)
    expect(JSON.stringify(prepared).length).toBeGreaterThan(131072)
    const alternative = applyVariation(prepared, { name: 'look', items: { 'actor-0': { twist: 23 } } })
    expect(alternative.items[0]).toMatchObject({ twist: 23 })
    expect(alternative.items.slice(1)).toEqual(prepared.items.slice(1))
    expect(prepared.items[0]).toMatchObject({ twist: 0 })
  })
  it('retains the view set in editable source and uses the same camera elevation', () => {
    const p = { ...example('head-turns').plan, size: 500 }
    const { report } = constructDrawing(p)
    const { xml } = studySource(p)
    const { svg, warnings } = compileToSvg(xmlToDocument(xml))
    expect(svg).toContain('study-plate-turn-3')
    expect(warnings).toEqual([])
    expect(report.sheet?.views.map((v) => v.camera.elevation)).toEqual([4, 4, 4, 4])
    expect(report.sheet?.views.map((v) => v.camera.azimuth)).toEqual([-24, 66, 156, 246])
    expect(report.counts.clipped).toBe(0)
  }, 15000)
  it('rejects sheet-only input marks and invalid alignment targets before publishing a sheet', () => {
    expect(() => constructDrawing({ ...example('division').plan, sheet: { kind: 'draft' } })).toThrow(
      /spatial/,
    )
    expect(() =>
      constructDrawing({
        items: [{ id: 'box', type: 'solid', shape: 'box' }],
        sheet: { kind: 'draft', pins: ['box/missing'] },
      }),
    ).toThrow(/Unknown sheet pin/)
    expect(() => fitConstruction(example('head-turns').plan)).toThrow(/already fitted/)
  })
})
