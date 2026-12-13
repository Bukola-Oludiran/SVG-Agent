import { History } from '../src/edit/history'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { expandScenery } from '../src/components/scenery'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { applyPatch, type PatchOp } from '../src/ir/patch'
import type { Document, Group } from '../src/ir/types'

const recipe = (type = 'PineForest', extra = '', id = 'fir', count = 4) =>
  `<${type} id="${id}" width="2" height=".8" density="${count}" base="#124567" light="#EEEEEE" shadow="#000000" ${extra}/>`
const read = (body = recipe()) =>
  xmlToDocument(`<Document size="800"><Root>${body}</Root></Document>`)
function patch(doc: Document, ...ops: PatchOp[]) {
  const result = applyPatch(doc, ops)
  expect(result.errors).toEqual([])
  return xmlToDocument(documentToXml(result.doc))
}
function layer(doc: Document) {
  return doc.root.children[0] as Group
}
const instances = (doc: Document) => layer(expandScenery(doc)).children
const edit: PatchOp = {
  op: 'restyle',
  id: 'fir-3',
  paint: { fill: { kind: 'hex', value: '#FDB833' } },
}
const change = (density: number): PatchOp => ({
  op: 'regenerate',
  layer: 'fir',
  params: { density },
})
const freeze: PatchOp = { op: 'freeze', layer: 'fir' }
describe('scenery v1', () => {
  it.each(['PineForest', 'MountainRange', 'CloudBank'])(
    'replays %s through MoonXML and ordinary shapes',
    (type) => {
      const doc = read(recipe(type, 'seed="42" center=".12345678 0"'))
      const svg = compileToSvg(doc)
      expect(svg.warnings).toEqual([])
      expect(compileToSvg(xmlToDocument(documentToXml(doc)))).toEqual(svg)
      expect(compileToSvg(patch(doc, freeze))).toEqual(svg)
      expect(
        compileToSvg(read(recipe(type, 'seed="43" center=".12345678 0"'))).svg,
      ).not.toEqual(svg.svg)
      expect(layer(doc).children).toHaveLength(0)
    },
  )
  it('preserves every existing slot, a crown override and a tree transform when density grows', () => {
    const before = patch(
      read(),
      edit,
      { op: 'restyle', id: 'fir-3-crown', paint: { opacity: 0.7 } },
      {
        op: 'setTransform',
        id: 'fir-3',
        transform: { translate: { x: 0.032, y: 0 } },
      },
    )
    const after = patch(before, change(21))
    expect(instances(after).slice(0, 4)).toEqual(instances(before))
    expect(instances(after)).toHaveLength(21)
    expect(instances(after)[2]).toMatchObject({
      id: 'fir-3',
      paint: { fill: { value: '#FDB833' } },
      transform: { translate: { x: 0.032, y: 0 } },
    })
    expect((instances(after)[2] as Group).children[1]?.paint?.opacity).toBe(0.7)
    expect(layer(after).scenery?.overrides).toHaveLength(2)
  })
  it('warns when a slot disappears, protects the override from freezing and restores it', () => {
    const before = patch(read(), edit)
    const fewer = patch(before, change(1))
    expect(compileToSvg(fewer).warnings).toContain(
      'Orphaned scenery override: fir-3',
    )
    expect(applyPatch(fewer, [freeze]).errors.join()).toMatch(/orphaned/)
    expect(compileToSvg(patch(fewer, change(4)))).toEqual(compileToSvg(before))
  })
  it('bakes edits on detach and keeps hand-drawn changes through seed and density changes', () => {
    const before = patch(read(), edit)
    const detached = patch(before, {
      op: 'detach',
      layer: 'fir',
      target: 'fir-3',
    })
    expect(layer(detached).scenery?.overrides).toEqual([])
    expect(compileToSvg(detached)).toEqual(compileToSvg(before))
    const manual = patch(detached, {
      op: 'setAttr',
      id: 'fir-3-crown',
      path: ['points', '0', 'y'],
      value: 0.879,
    })
    expect(compileToSvg(manual).svg).not.toEqual(compileToSvg(before).svg)
    const reduced = patch(manual, {
      op: 'regenerate',
      layer: 'fir',
      params: { density: 0, seed: 45 },
    })
    expect(instances(reduced)).toEqual([instances(manual)[2]])
    expect(instances(patch(reduced, change(5)))[2]).toEqual(
      instances(manual)[2],
    )
    expect(layer(patch(manual, freeze)).scenery).toBeUndefined()
  })
  it('rejects excessive layers, combined budgets and detached children before drawing', () => {
    expect(() => read(recipe('MountainRange', 'maxElements="24"'))).toThrow(
      /requires 25/,
    )
    expect(() =>
      read(
        recipe('CloudBank', 'maxElements="12000"', 'a', 1400) +
          recipe('PineForest', 'maxElements="12000"', 'b', 1000),
      ),
    ).toThrow(/document limit/)
    const doc = patch(
      read(),
      { op: 'detach', layer: 'fir', target: 'fir-3' },
      change(0),
    )
    expect(
      applyPatch(doc, [
        { op: 'regenerate', layer: 'fir', params: { maxElements: 5 } },
      ]).errors.join(),
    ).toMatch(/requires 6/)
    expect(applyPatch(read(), [change(4096)]).applied).toBe(0)
  })
  it.each([
    'version="2"',
    'seed="-1"',
    'seed="4294967296"',
    'spread="2"',
    'roughness="NaN"',
    'center="1"',
  ])('rejects invalid %s', (attrs) => {
    expect(() => read(recipe('PineForest', attrs))).toThrow()
  })
  it('checks collisions, missing ids and unknown actions on generated parts', () => {
    expect(() => read(recipe() + '<Circle id="fir-1-crown" r=".5"/>')).toThrow(
      /Duplicate generated/,
    )
    expect(() => read(recipe().replace('id="fir"', ''))).toThrow(/layer id/)
    expect(
      applyPatch(read(), [{ op: 'detach', layer: 'fir', target: 'fir-1-tips' }])
        .applied,
    ).toBe(0)
    expect(
      applyPatch(read(), [
        { op: 'regenerate', layer: 'fir', params: JSON.parse('{"version":2}') },
      ]).applied,
    ).toBe(0)
  })
  it.each(['afterglow', 'blue-hour'])(
    'compiles %s from the example alone',
    (name) => {
      const doc = xmlToDocument(
        readFileSync('examples/scenery/' + name + '.xml', 'utf8'),
      )
      const result = compileToSvg(doc)
      expect(result.warnings).toEqual([])
      expect(result.svg).toContain('grove-1-crown')
      expect(result).toEqual(compileToSvg(xmlToDocument(documentToXml(doc))))
    },
  )
})

it('undoes and redoes a freeze without losing the live recipe or edits', () => {
  const original = patch(read(), edit)
  const history = new History(original)
  history.commit(patch(original, freeze))
  expect(layer(history.current).scenery).toBeUndefined()
  expect(documentToXml(history.undo()!)).toEqual(documentToXml(original))
  expect(layer(history.redo()!).children).toHaveLength(4)
})

it('allows a live nested group to use document palette slots', () => {
  const doc = read(
    '<Group id="shot">' + recipe().replace('#124567', 'pine') + '</Group>',
  )
  doc.palette = { pine: { kind: 'hex', value: '#16AAFF' } }
  const compiled = compileToSvg(xmlToDocument(documentToXml(doc)))
  expect(compiled.warnings).toEqual([])
  expect(compiled.svg.toLowerCase()).toContain('#16aaff')
})
