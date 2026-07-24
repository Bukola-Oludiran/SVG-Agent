import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { CompositionPlan } from './composition'
import { compositionPlanSha256 } from './composition'
import { canonicalJsonSha256 } from './canonical-json'

export const BLIND_COMPOSITION_SCHEMA_VERSION = 1 as const

const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const evidenceId = z.string().regex(/^blind-(?:[a-f0-9]{16}|[a-f0-9]{32})$/)
const semanticId = z.string().regex(/^[a-z][a-z0-9-]{1,63}$/)
const confidence = z.number().min(0).max(1)

export const BlindCompositionEvidenceSchema = z.object({
  schemaVersion: z.literal(BLIND_COMPOSITION_SCHEMA_VERSION),
  evidenceId,
  images: z.array(z.object({
    role: z.enum(['primary', 'thumbnail']),
    filename: z.string().regex(/^frame-(primary|thumbnail)\.png$/),
    sha256,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }).strict()).length(2),
}).strict()

export const BlindVisualReportSchema = z.object({
  schemaVersion: z.literal(BLIND_COMPOSITION_SCHEMA_VERSION),
  evidenceId,
  primarySubject: z.string().min(1).max(240),
  secondarySubjects: z.array(z.string().min(1).max(160)).max(16),
  action: z.string().min(1).max(240),
  relationships: z.array(z.object({
    from: z.string().min(1).max(120),
    to: z.string().min(1).max(120),
    type: z.string().min(1).max(80),
    confidence,
    evidence: z.string().min(1).max(320),
  }).strict()).max(24),
  focalPoint: z.string().min(1).max(240),
  silhouetteCoherence: z.number().int().min(1).max(5),
  sceneCoherence: z.number().int().min(1).max(5),
  recognizabilityConfidence: confidence,
  visibleDefects: z.array(z.string().min(1).max(320)).max(24),
  oneSentenceReading: z.string().min(1).max(480),
}).strict()

export const BlindCompositionAdjudicationSchema = z.object({
  schemaVersion: z.literal(BLIND_COMPOSITION_SCHEMA_VERSION),
  evidenceId,
  planSha256: sha256,
  blindReportSha256: sha256,
  canonicalPlanSha256: sha256.optional(),
  canonicalBlindReportSha256: sha256.optional(),
  elementChecks: z.array(z.object({
    id: semanticId,
    recognized: z.boolean(),
    confidence,
    evidence: z.string().min(1).max(320),
  }).strict()).min(2).max(16),
  relationshipChecks: z.array(z.object({
    id: semanticId,
    visible: z.boolean(),
    confidence,
    evidence: z.string().min(1).max(320),
  }).strict()).min(1).max(24),
  focalMatched: z.boolean(),
  focalConfidence: confidence,
  conceptMatched: z.boolean(),
  conceptConfidence: confidence,
  notes: z.string().min(1).max(960),
}).strict()

export type BlindCompositionEvidence = z.infer<typeof BlindCompositionEvidenceSchema>
export type BlindVisualReport = z.infer<typeof BlindVisualReportSchema>
export type BlindCompositionAdjudication = z.infer<typeof BlindCompositionAdjudicationSchema>

export interface BlindCompositionDecision {
  schemaVersion: typeof BLIND_COMPOSITION_SCHEMA_VERSION
  evidenceId: string
  accepted: boolean
  findings: readonly string[]
  requiredElementIds: readonly string[]
  relationshipIds: readonly string[]
}

export interface BlindCompositionThresholds {
  recognizabilityConfidence: number
  elementConfidence: number
  relationshipConfidence: number
  focalConfidence: number
  conceptConfidence: number
  minimumSilhouetteCoherence: number
  minimumSceneCoherence: number
}

export const DEFAULT_BLIND_COMPOSITION_THRESHOLDS: Readonly<BlindCompositionThresholds> = Object.freeze({
  recognizabilityConfidence: 0.65,
  elementConfidence: 0.65,
  relationshipConfidence: 0.60,
  focalConfidence: 0.70,
  conceptConfidence: 0.70,
  minimumSilhouetteCoherence: 3,
  minimumSceneCoherence: 3,
})

function stableSha256(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function blindVisualReportSha256(report: BlindVisualReport): string {
  return stableSha256(BlindVisualReportSchema.parse(report))
}

export function canonicalCompositionPlanSha256(plan: CompositionPlan): string {
  return canonicalJsonSha256(plan)
}

export function canonicalBlindVisualReportSha256(report: BlindVisualReport): string {
  return canonicalJsonSha256(BlindVisualReportSchema.parse(report))
}

export function blindEvidenceIdForSvg(svg: string): string {
  return `blind-${createHash('sha256').update(svg).digest('hex').slice(0, 16)}`
}

function uniqueChecks(
  expectedIds: readonly string[],
  receivedIds: readonly string[],
  label: string,
): string[] {
  const findings: string[] = []
  const expected = new Set(expectedIds)
  const seen = new Set<string>()
  for (const id of receivedIds) {
    if (!expected.has(id)) findings.push(`Unknown ${label} check "${id}".`)
    if (seen.has(id)) findings.push(`${label[0]!.toUpperCase()}${label.slice(1)} "${id}" was adjudicated more than once.`)
    seen.add(id)
  }
  for (const id of expected) {
    if (!seen.has(id)) findings.push(`${label[0]!.toUpperCase()}${label.slice(1)} "${id}" was not adjudicated.`)
  }
  return findings
}

/**
 * Deterministically validates an independent adjudicator's comparison of an anonymous visual
 * report with the author's committed composition. The author cannot set `accepted`; the engine
 * derives it from fixed thresholds and complete plan coverage.
 */
export function decideBlindComposition(
  planInput: CompositionPlan,
  reportInput: BlindVisualReport,
  adjudicationInput: BlindCompositionAdjudication,
  thresholds: Readonly<BlindCompositionThresholds> = DEFAULT_BLIND_COMPOSITION_THRESHOLDS,
): BlindCompositionDecision {
  const report = BlindVisualReportSchema.parse(reportInput)
  const adjudication = BlindCompositionAdjudicationSchema.parse(adjudicationInput)
  const findings: string[] = []
  const requiredElements = planInput.elements
    .filter((element) => element.role === 'focal' || element.role === 'supporting' || element.role === 'evidence')
    .map((element) => element.id)
  const allElementIds = planInput.elements.map((element) => element.id)
  const relationshipIds = planInput.relationships.map((relationship) => relationship.id)

  if (adjudication.evidenceId !== report.evidenceId) {
    findings.push('Adjudication evidence id does not match the blind report.')
  }
  if (adjudication.planSha256 !== compositionPlanSha256(planInput)) {
    findings.push('Adjudication plan digest does not match the committed composition.')
  }
  if (adjudication.blindReportSha256 !== blindVisualReportSha256(report)) {
    findings.push('Adjudication blind-report digest does not match the supplied report.')
  }
  if (adjudication.canonicalPlanSha256 &&
      adjudication.canonicalPlanSha256 !== canonicalCompositionPlanSha256(planInput)) {
    findings.push('Adjudication canonical plan digest does not match the committed composition.')
  }
  if (adjudication.canonicalBlindReportSha256 &&
      adjudication.canonicalBlindReportSha256 !== canonicalBlindVisualReportSha256(report)) {
    findings.push('Adjudication canonical blind-report digest does not match the supplied report.')
  }
  findings.push(...uniqueChecks(allElementIds, adjudication.elementChecks.map((check) => check.id), 'element'))
  findings.push(...uniqueChecks(relationshipIds, adjudication.relationshipChecks.map((check) => check.id), 'relationship'))

  if (report.recognizabilityConfidence < thresholds.recognizabilityConfidence) {
    findings.push(
      `Blind recognizability confidence ${report.recognizabilityConfidence.toFixed(2)} is below ${thresholds.recognizabilityConfidence.toFixed(2)}.`,
    )
  }
  if (report.silhouetteCoherence < thresholds.minimumSilhouetteCoherence) {
    findings.push(`Blind silhouette coherence ${report.silhouetteCoherence}/5 is below ${thresholds.minimumSilhouetteCoherence}/5.`)
  }
  if (report.sceneCoherence < thresholds.minimumSceneCoherence) {
    findings.push(`Blind scene coherence ${report.sceneCoherence}/5 is below ${thresholds.minimumSceneCoherence}/5.`)
  }

  const elementById = new Map(adjudication.elementChecks.map((check) => [check.id, check]))
  for (const id of requiredElements) {
    const check = elementById.get(id)
    if (check && (!check.recognized || check.confidence < thresholds.elementConfidence)) {
      findings.push(`Required element "${id}" is not independently recognizable at the required confidence.`)
    }
  }
  const relationshipById = new Map(adjudication.relationshipChecks.map((check) => [check.id, check]))
  for (const id of relationshipIds) {
    const check = relationshipById.get(id)
    if (check && (!check.visible || check.confidence < thresholds.relationshipConfidence)) {
      findings.push(`Committed relationship "${id}" is not independently legible at the required confidence.`)
    }
  }
  if (!adjudication.focalMatched || adjudication.focalConfidence < thresholds.focalConfidence) {
    findings.push('The blind focal point does not match the committed focal subject.')
  }
  if (!adjudication.conceptMatched || adjudication.conceptConfidence < thresholds.conceptConfidence) {
    findings.push('The blind one-sentence reading does not match the committed concept.')
  }

  return Object.freeze({
    schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
    evidenceId: report.evidenceId,
    accepted: findings.length === 0,
    findings: Object.freeze(findings),
    requiredElementIds: Object.freeze(requiredElements),
    relationshipIds: Object.freeze(relationshipIds),
  })
}

export function buildBlindRepairDirective(
  plan: CompositionPlan,
  decision: BlindCompositionDecision,
  maxRepairAttempts = 2,
): Readonly<{
  schemaVersion: typeof BLIND_COMPOSITION_SCHEMA_VERSION
  evidenceId: string
  planSha256: string
  maxRepairAttempts: number
  preserveElementIds: readonly string[]
  preserveRelationshipIds: readonly string[]
  findings: readonly string[]
}> {
  if (decision.accepted) throw new Error('An accepted composition does not need a repair directive.')
  if (!Number.isInteger(maxRepairAttempts) || maxRepairAttempts < 1 || maxRepairAttempts > 3) {
    throw new Error('maxRepairAttempts must be an integer from 1 to 3.')
  }
  return Object.freeze({
    schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
    evidenceId: decision.evidenceId,
    planSha256: compositionPlanSha256(plan),
    maxRepairAttempts,
    preserveElementIds: Object.freeze(plan.elements.map((element) => element.id)),
    preserveRelationshipIds: Object.freeze(plan.relationships.map((relationship) => relationship.id)),
    findings: decision.findings,
  })
}

/** Prompt for a fresh vision session. It is intentionally compiled from the anonymous packet only. */
export function compileBlindViewerPrompt(evidenceInput: BlindCompositionEvidence): string {
  const evidence = BlindCompositionEvidenceSchema.parse(evidenceInput)
  return [
    'Act as an isolated blind visual evaluator. Judge only the supplied anonymous raster images.',
    'Do not infer a hidden prompt, intended family, register, composition plan, or object identity.',
    'Report only what the pixels independently communicate at primary and thumbnail sizes.',
    `Evidence id: ${evidence.evidenceId}`,
    `Images: ${evidence.images.map((image) => `${image.filename} (${image.width}x${image.height})`).join(', ')}`,
    'Return strict JSON with: schemaVersion, evidenceId, primarySubject, secondarySubjects, action,',
    'relationships[{from,to,type,confidence,evidence}], focalPoint, silhouetteCoherence (1-5),',
    'sceneCoherence (1-5), recognizabilityConfidence (0-1), visibleDefects, and oneSentenceReading.',
    'Low confidence is correct when identity or relationships are ambiguous. Do not guess the brief.',
  ].join('\n')
}

/** Prompt for a separate text-only adjudicator after the blind view is irreversibly recorded. */
export function compileBlindAdjudicatorPrompt(
  plan: CompositionPlan,
  reportInput: BlindVisualReport,
): string {
  const report = BlindVisualReportSchema.parse(reportInput)
  return [
    'Act as an independent composition adjudicator. Do not inspect the image or authoring artifact.',
    'Compare the committed plan with the already-recorded blind visual report.',
    'Absence from the blind report is not recognition. Generic overlap is not containment, support, or emergence.',
    `Plan SHA-256: ${compositionPlanSha256(plan)}`,
    `Blind-report SHA-256: ${blindVisualReportSha256(report)}`,
    `Canonical plan SHA-256: ${canonicalCompositionPlanSha256(plan)}`,
    `Canonical blind-report SHA-256: ${canonicalBlindVisualReportSha256(report)}`,
    'Return one check for every plan element and relationship. The engine, not you, derives acceptance.',
    'Return strict JSON with no additional keys: schemaVersion, evidenceId, planSha256, blindReportSha256,',
    'canonicalPlanSha256, canonicalBlindReportSha256,',
    'elementChecks[{id,recognized,confidence,evidence}],',
    'relationshipChecks[{id,visible,confidence,evidence}], focalMatched, focalConfidence,',
    'conceptMatched, conceptConfidence, and notes. Confidence values are 0-1.',
    'COMMITTED PLAN:',
    JSON.stringify(plan),
    'BLIND REPORT:',
    JSON.stringify(report),
  ].join('\n')
}

/** Feedback for the original author session; it preserves the plan and requests edits to durable IR. */
export function compileBlindRepairPrompt(
  plan: CompositionPlan,
  reportInput: BlindVisualReport,
  directive: ReturnType<typeof buildBlindRepairDirective>,
): string {
  const report = BlindVisualReportSchema.parse(reportInput)
  if (directive.planSha256 !== compositionPlanSha256(plan)) {
    throw new Error('Repair directive does not match the committed composition.')
  }
  return [
    'Repair the current durable illustration; do not restart from a new asset or change the committed concept.',
    `Use at most ${directive.maxRepairAttempts} focused repair attempt(s).`,
    `Preserve exact semantic ids: ${directive.preserveElementIds.join(', ')}.`,
    `Preserve promised relationships: ${directive.preserveRelationshipIds.join(', ')}.`,
    `Blind reading: ${report.oneSentenceReading}`,
    `Blind recognizability confidence: ${report.recognizabilityConfidence.toFixed(2)}.`,
    `Visible defects: ${report.visibleDefects.join(' | ') || 'none reported'}`,
    `Gate findings: ${directive.findings.join(' | ')}`,
    'Patch named elements in the existing document, render a new revision, and stop for a fresh anonymous review.',
  ].join('\n')
}
