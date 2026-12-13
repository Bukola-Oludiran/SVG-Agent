import { createHash } from 'node:crypto'
import { z } from 'zod'
import { compositionReport, type CompositionReport } from '../design/critique'
import type { Document, Shape } from '../ir/types'

export const COMPOSITION_PLAN_SCHEMA_VERSION = 1 as const

export const COMPOSITION_VIEWPOINTS = [
  'front',
  'three-quarter',
  'side',
  'top-down',
  'isometric',
  'orthographic',
  'collage-flat',
] as const

export const COMPOSITION_RELATIONSHIPS = [
  'holds',
  'attached-to',
  'points-to',
  'contains',
  'supports',
  'faces',
  'emerges-from',
  'overlaps',
  'frames',
  'measures',
  'contrasts-with',
  'follows',
] as const

const id = z.string().regex(/^[a-z][a-z0-9-]{1,63}$/)

export const CompositionPlanSchema = z.object({
  schemaVersion: z.literal(COMPOSITION_PLAN_SCHEMA_VERSION),
  registerId: id,
  concept: z.string().min(12).max(240),
  focalElementId: id,
  action: z.string().min(4).max(160),
  viewpoint: z.enum(COMPOSITION_VIEWPOINTS),
  readingPath: z.array(id).min(2).max(6),
  negativeSpace: z.string().min(4).max(160),
  signatureMove: z.string().min(8).max(240),
  elements: z.array(z.object({
    id,
    label: z.string().min(1).max(80),
    role: z.enum(['focal', 'supporting', 'context', 'evidence', 'ornament']),
    layer: z.enum(['background', 'middle', 'foreground']),
    purpose: z.string().min(4).max(160),
  })).min(2).max(16),
  relationships: z.array(z.object({
    id,
    from: id,
    to: id,
    type: z.enum(COMPOSITION_RELATIONSHIPS),
    description: z.string().min(4).max(160),
  })).min(1).max(24),
}).strict().superRefine((plan, ctx) => {
  const elementIds = new Set<string>()
  for (const [index, element] of plan.elements.entries()) {
    if (elementIds.has(element.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['elements', index, 'id'], message: `duplicate element id "${element.id}"` })
    }
    elementIds.add(element.id)
  }
  const focal = plan.elements.filter((element) => element.role === 'focal')
  if (focal.length !== 1 || focal[0]?.id !== plan.focalElementId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['focalElementId'], message: 'exactly one focal element must match focalElementId' })
  }
  for (const [index, value] of plan.readingPath.entries()) {
    if (!elementIds.has(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['readingPath', index], message: `unknown element id "${value}"` })
    }
  }
  const relationshipIds = new Set<string>()
  const graph = new Map<string, Set<string>>()
  for (const elementId of elementIds) graph.set(elementId, new Set())
  for (const [index, relationship] of plan.relationships.entries()) {
    if (relationshipIds.has(relationship.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relationships', index, 'id'], message: `duplicate relationship id "${relationship.id}"` })
    }
    relationshipIds.add(relationship.id)
    for (const endpoint of ['from', 'to'] as const) {
      if (!elementIds.has(relationship[endpoint])) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relationships', index, endpoint], message: `unknown element id "${relationship[endpoint]}"` })
      }
    }
    graph.get(relationship.from)?.add(relationship.to)
    graph.get(relationship.to)?.add(relationship.from)
  }
  const visited = new Set<string>()
  const pending = [plan.focalElementId]
  while (pending.length) {
    const current = pending.pop()!
    if (visited.has(current)) continue
    visited.add(current)
    for (const next of graph.get(current) ?? []) pending.push(next)
  }
  for (const [index, element] of plan.elements.entries()) {
    if (!['context', 'ornament'].includes(element.role) && !visited.has(element.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['elements', index], message: `semantic element "${element.id}" is disconnected from the focal subject` })
    }
  }
})

export type CompositionPlan = z.infer<typeof CompositionPlanSchema>

export interface CompositionVisualJudgment {
  conceptReads: boolean
  focalClear: boolean
  relationshipChecks: readonly { id: string; visible: boolean; note: string }[]
  extraneousElementIds: readonly string[]
  notes: string
}

export interface SemanticCompositionReport {
  /** Structural checks and supported geometric tests only. Viewer approval is separate. */
  acceptable: boolean
  containment?: readonly { id: string; clearance: number | null }[]
  planSha256: string
  missingElementIds: readonly string[]
  missingRelationshipIds: readonly string[]
  structurallyUnboundRelationshipIds: readonly string[]
  mechanical: CompositionReport
  findings: readonly string[]
}

function collectStructure(
  shape: Shape,
  ids: Set<string>,
  ancestorsById: Map<string, ReadonlySet<string>>,
  ancestorIds: readonly string[] = [],
): void {
  if (shape.id) ids.add(shape.id)
  if (shape.id) ancestorsById.set(shape.id, new Set(ancestorIds))
  const nextAncestors = shape.id ? [...ancestorIds, shape.id] : ancestorIds
  if (shape.kind === 'group' || shape.kind === 'boolean' || shape.kind === 'lens') {
    for (const child of shape.children) collectStructure(child, ids, ancestorsById, nextAncestors)
  } else if (shape.kind === 'symmetry' || shape.kind === 'offset' || shape.kind === 'extrude') {
    collectStructure(shape.child, ids, ancestorsById, nextAncestors)
  }
}

export function parseCompositionPlan(value: unknown): CompositionPlan {
  return CompositionPlanSchema.parse(value)
}

export function compositionPlanSha256(plan: CompositionPlan): string {
  return createHash('sha256').update(JSON.stringify(plan)).digest('hex')
}

// Only infer a circular boundary for an unambiguous two-child ring + dot.
// More complex artwork still requires explicit visual judgment.
function ringClearance(node: Shape, from: string, to: string): number | null {
  if (node.kind !== 'group') return null
  if (node.id !== from) {
    for (const child of node.children) {
      const result = ringClearance(child, from, to)
      if (result !== null) return result
    }
    return null
  }
  if (node.children.length !== 2) return null
  const ring = node.children.find(s => s.id !== to)
  const dot = node.children.find(s => s.id === to)
  if (ring?.kind !== 'circle' || dot?.kind !== 'circle' || ring.transform || dot.transform ||
      ring.paint?.fill?.kind !== 'none' || !ring.paint.stroke || ring.paint.stroke.kind === 'none') return null
  return ring.r - (ring.paint.strokeWidth ?? 0) / 2 - dot.r -
    (dot.paint?.stroke && dot.paint.stroke.kind !== 'none' ? (dot.paint.strokeWidth ?? 0) / 2 : 0) -
    Math.hypot(dot.center.x - ring.center.x, dot.center.y - ring.center.y)
}

export function inspectSemanticComposition(plan: CompositionPlan, doc: Document): SemanticCompositionReport {
  const ids = new Set<string>()
  const ancestorsById = new Map<string, ReadonlySet<string>>()
  collectStructure(doc.root, ids, ancestorsById)
  const missingElementIds = plan.elements.map((element) => element.id).filter((elementId) => !ids.has(elementId))
  const missingRelationshipIds = plan.relationships
    .filter((relationship) => !ids.has(relationship.from) || !ids.has(relationship.to))
    .map((relationship) => relationship.id)
  const structurallyUnboundRelationshipIds = plan.relationships
    .filter((relationship) => relationship.type === 'contains' && ids.has(relationship.from) && ids.has(relationship.to))
    .filter((relationship) => !ancestorsById.get(relationship.to)?.has(relationship.from))
    .map((relationship) => relationship.id)
  const containment = plan.relationships.filter(r => r.type === 'contains').map(r =>
    ({ id: r.id, clearance: ringClearance(doc.root, r.from, r.to) }))
  const findings = [
    ...containment.filter(r => r.clearance !== null && r.clearance < -1e-8)
      .map(r => `Containment "${r.id}" crosses the visible rim by ${-r.clearance!} normalized units.`),
    ...(missingElementIds.length ? [`Planned semantic elements are absent from the IR: ${missingElementIds.join(', ')}.`] : []),
    ...(missingRelationshipIds.length ? [`Relationships cannot be judged because endpoints are absent: ${missingRelationshipIds.join(', ')}.`] : []),
    ...(structurallyUnboundRelationshipIds.length
      ? [`Contains relationships require IR nesting rather than coincidental overlap: ${structurallyUnboundRelationshipIds.join(', ')}.`]
      : []),
  ]
  return Object.freeze({
    acceptable: findings.length === 0,
    containment,
    planSha256: compositionPlanSha256(plan),
    missingElementIds: Object.freeze(missingElementIds),
    missingRelationshipIds: Object.freeze(missingRelationshipIds),
    structurallyUnboundRelationshipIds: Object.freeze(structurallyUnboundRelationshipIds),
    mechanical: compositionReport(doc),
    findings: Object.freeze(findings),
  })
}

export function validateVisualJudgment(
  plan: CompositionPlan,
  judgment: CompositionVisualJudgment,
): readonly string[] {
  const findings: string[] = []
  const expected = new Set(plan.relationships.map((relationship) => relationship.id))
  const received = new Set<string>()
  for (const check of judgment.relationshipChecks) {
    if (!expected.has(check.id)) findings.push(`Unknown relationship check "${check.id}".`)
    if (received.has(check.id)) findings.push(`Relationship "${check.id}" was judged more than once.`)
    received.add(check.id)
    if (!check.visible) findings.push(`Relationship "${check.id}" is not visibly legible: ${check.note}`)
  }
  for (const relationshipId of expected) {
    if (!received.has(relationshipId)) findings.push(`Relationship "${relationshipId}" was not judged.`)
  }
  if (!judgment.conceptReads) findings.push('The planned concept does not read in the current render.')
  if (!judgment.focalClear) findings.push('The focal subject is not visually clear.')
  if (judgment.extraneousElementIds.length) findings.push(`Extraneous elements remain: ${judgment.extraneousElementIds.join(', ')}.`)
  return Object.freeze(findings)
}
