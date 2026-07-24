import { describe, expect, it } from 'vitest'
import {
  inspectSemanticComposition,
  parseCompositionPlan,
  validateVisualJudgment,
} from '../src/agent/composition'
import type { Document } from '../src/ir/types'

const plan = {
  schemaVersion: 1,
  registerId: 'surreal-assemblage',
  concept: 'A courier carries a seed pod that contains the field station.',
  focalElementId: 'courier',
  action: 'The courier carries the pod along the route.',
  viewpoint: 'three-quarter',
  readingPath: ['courier', 'pod', 'station'],
  negativeSpace: 'Open sky separates the carried pod from the route.',
  signatureMove: 'The station is impossibly contained inside the recognizable seed pod.',
  elements: [
    { id: 'courier', label: 'Courier', role: 'focal', layer: 'middle', purpose: 'Carries the narrative action.' },
    { id: 'pod', label: 'Seed pod', role: 'supporting', layer: 'foreground', purpose: 'Contains the impossible station.' },
    { id: 'station', label: 'Field station', role: 'evidence', layer: 'foreground', purpose: 'Makes the impossible containment legible.' },
  ],
  relationships: [
    { id: 'courier-holds-pod', from: 'courier', to: 'pod', type: 'holds', description: 'The courier visibly grips the pod.' },
    { id: 'pod-contains-station', from: 'pod', to: 'station', type: 'contains', description: 'The station visibly emerges from inside the pod.' },
  ],
} as const

const doc: Document = {
  size: 128,
  root: {
    kind: 'group',
    children: [
      { kind: 'group', id: 'courier', children: [{ kind: 'circle', center: { x: -0.3, y: 0 }, r: 0.2 }] },
      {
        kind: 'group',
        id: 'pod',
        children: [
          { kind: 'ellipse', center: { x: 0.2, y: 0 }, rx: 0.2, ry: 0.3 },
          { kind: 'group', id: 'station', children: [{ kind: 'rect', center: { x: 0.2, y: 0 }, width: 0.15, height: 0.2 }] },
        ],
      },
    ],
  },
}

describe('composition plan', () => {
  it('binds a connected semantic plan to exact durable IR ids', () => {
    const parsed = parseCompositionPlan(plan)
    const report = inspectSemanticComposition(parsed, doc)
    expect(report.acceptable).toBe(true)
    expect(report.missingElementIds).toEqual([])
    expect(report.structurallyUnboundRelationshipIds).toEqual([])
    expect(report.planSha256).toMatch(/^[a-f0-9]{64}$/)
  })

  it('rejects a contains promise represented only as sibling overlap', () => {
    const siblingDoc: Document = {
      ...doc,
      root: {
        kind: 'group',
        children: [
          { kind: 'group', id: 'courier', children: [{ kind: 'circle', center: { x: -0.3, y: 0 }, r: 0.2 }] },
          { kind: 'group', id: 'pod', children: [{ kind: 'ellipse', center: { x: 0.2, y: 0 }, rx: 0.2, ry: 0.3 }] },
          { kind: 'group', id: 'station', children: [{ kind: 'rect', center: { x: 0.2, y: 0 }, width: 0.15, height: 0.2 }] },
        ],
      },
    }
    const report = inspectSemanticComposition(parseCompositionPlan(plan), siblingDoc)
    expect(report.acceptable).toBe(false)
    expect(report.structurallyUnboundRelationshipIds).toEqual(['pod-contains-station'])
    expect(report.findings.join(' ')).toMatch(/IR nesting/)
  })

  it('rejects disconnected semantic elements before geometry authoring', () => {
    const disconnected = {
      ...plan,
      relationships: [plan.relationships[0]],
    }
    expect(() => parseCompositionPlan(disconnected)).toThrow(/disconnected/)
  })

  it('requires explicit visual evidence for every committed relationship', () => {
    const parsed = parseCompositionPlan(plan)
    const findings = validateVisualJudgment(parsed, {
      conceptReads: true,
      focalClear: true,
      relationshipChecks: [{ id: 'courier-holds-pod', visible: true, note: 'Hands meet the pod.' }],
      extraneousElementIds: [],
      notes: 'Containment is not yet judged.',
    })
    expect(findings).toContain('Relationship "pod-contains-station" was not judged.')
  })
})
