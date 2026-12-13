import { it, expect } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { DesignSession } from '../src/agent/session'
import { makeVariations } from '../src/finalize/variations'
import {
  inspectSemanticComposition,
  parseCompositionPlan,
} from '../src/agent/composition'
import type { Document } from '../src/ir/types'

it('dark paint treats three and six digit hex equally', () => {
  const dark = (value: string) =>
    makeVariations({
      size: 256,
      root: {
        kind: 'group',
        children: [
          {
            kind: 'circle',
            center: { x: 0, y: 0 },
            r: 0.2,
            paint: { fill: { kind: 'hex', value } },
          },
        ],
      },
    }).find((v) => v.name === 'dark')!.svg
  expect(dark('#111')).toBe(dark('#111111'))
})

it('rebuilds dependent joins on move and restores their geometry on undo', () => {
  const s = new DesignSession()
  for (const x of [-0.5, 0.5])
    s.addPart(x < 0 ? 'left' : 'right', 'dashedRing', {
      center: { x, y: 0 },
      r: 0.2,
      stroke: { kind: 'hex', value: '#135790' },
    })
  s.joinParts('connector', 'left', 'right')
  const before = s.document
  s.placeAt('right', { x: 0.5, y: 0.53 })
  expect(s.document.root.children[2]).not.toEqual(before.root.children[2])
  s.undo()
  expect(s.document).toEqual(before)
})

it('checks an actual circular boundary even when the dot is a child', () => {
  const plan = parseCompositionPlan({
    schemaVersion: 1,
    registerId: 'monoline',
    concept: 'An orange dot inside a blue ring.',
    focalElementId: 'ring',
    action: 'Enclose the dot.',
    viewpoint: 'front',
    readingPath: ['ring', 'dot'],
    negativeSpace: 'Leave the rim clear.',
    signatureMove: 'A single orange dot.',
    elements: ['ring', 'dot'].map((id, i) => ({
      id,
      label: id,
      role: i ? 'supporting' : 'focal',
      layer: 'middle',
      purpose: 'Circular shape',
    })),
    relationships: [
      {
        id: 'inside',
        from: 'ring',
        to: 'dot',
        type: 'contains',
        description: 'The dot is inside the ring.',
      },
    ],
  })
  const test = (x: number) => {
    const doc: Document = {
      size: 128,
      root: {
        kind: 'group',
        children: [
          {
            kind: 'group',
            id: 'ring',
            children: [
              {
                kind: 'circle',
                center: { x: 0, y: 0 },
                r: 0.4,
                paint: {
                  fill: { kind: 'none' },
                  stroke: { kind: 'hex', value: '#123' },
                  strokeWidth: 0.04,
                },
              },
              { kind: 'circle', id: 'dot', center: { x, y: 0 }, r: 0.1 },
            ],
          },
        ],
      },
    }
    return inspectSemanticComposition(plan, doc).acceptable
  }
  expect(test(0)).toBe(true)
  expect(test(0.7)).toBe(false)
})

it('preserves a linked nest through serialization and rejects a cycle atomically', () => {
  const s = new DesignSession()
  for (const [id, r] of [
    ['outer', 0.5],
    ['inner', 0.1],
  ] as const)
    s.addPart(id, 'dashedRing', { r, stroke: { kind: 'hex', value: '#123' } })
  s.nest('inner', 'outer', 0.1, true)
  const next = DesignSession.restore(JSON.parse(JSON.stringify(s.save())))
  const before = next.document
  expect(() => next.nest('outer', 'inner', 0.1, true)).toThrow(/Cyclic/)
  expect(next.document).toEqual(before)
  next.placeAt('outer', { x: 0.2, y: 0.3 })
  const center = next.anchorsOf('inner').center!.point
  expect(center.x).toBeCloseTo(0.2, 12)
  expect(center.y).toBeCloseTo(0.3, 12)
  next.detachNest('inner')
  next.placeAt('inner', { x: 0, y: 0 })
})

it('aligns top edges in y-up space and distributes unequal widths by clearance', () => {
  const doc: Document = {
    size: 100,
    root: {
      kind: 'group',
      children: [-0.6, -0.3, 0.6].map((x, i) => ({
        id: 'abc'[i]!,
        kind: 'circle',
        center: { x, y: i / 10 },
        r: [0.1, 0.05, 0.2][i]!,
      })),
    },
    constraints: [
      { kind: 'align', edge: 'top', a: 'a', b: 'b' },
      { kind: 'distribute', ids: ['b', 'a', 'c'], axis: 'x' },
    ],
  }
  const { svg, warnings } = compileToSvg(doc)
  expect(warnings).toEqual([])
  expect(svg).toMatch(/id="a"[^>]*matrix\(1 0 0 1 0 0.05\)/)
  expect(svg).toMatch(/id="b"[^>]*matrix\(1 0 0 1 0.25 0\)/)
  expect(doc.root.children[1]?.transform).toBeUndefined()
})
it('skips constraints that cross coordinate spaces', () => {
  const { warnings } = compileToSvg({
    size: 100,
    root: {
      kind: 'group',
      children: [
        {
          id: 'a',
          kind: 'group',
          children: [
            { id: 'b', kind: 'circle', center: { x: 0, y: 0 }, r: 0.1 },
          ],
        },
      ],
    },
    constraints: [{ kind: 'align', edge: 'left', a: 'a', b: 'b' }],
  })
  expect(warnings).toContain('align needs sibling targets in a common group')
})
