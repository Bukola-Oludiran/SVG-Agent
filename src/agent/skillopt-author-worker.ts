import { createHash } from 'node:crypto'
import { z } from 'zod'
import { zodToJsonSchema } from 'zod-to-json-schema'
import { compileToSvg } from '../compile/resolve'
import { applyPatch, type PatchOp } from '../ir/patch'
import { validateDocument } from '../ir/schema'
import type { Document } from '../ir/types'
import { rasterize } from '../raster/rasterize'
import { canonicalJsonSha256 } from './canonical-json'
import {
  CompositionPlanSchema,
  inspectSemanticComposition,
  type CompositionPlan,
  type SemanticCompositionReport,
} from './composition'

export const SKILLOPT_AUTHOR_PROPOSAL_SCHEMA_VERSION = 1 as const
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const vec2 = z.object({ x: z.number().finite(), y: z.number().finite() }).strict()
const transform = z.object({
  translate: vec2.optional(),
  rotate: z.number().finite().optional(),
  scale: z.union([z.number().finite(), vec2]).optional(),
}).strict()
const shape = z.record(z.unknown())

const AuthorPatchOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('setAttr'),
    id: z.string().min(1),
    path: z.array(z.string().min(1)).min(1).max(8),
    value: z.union([z.string(), z.number().finite(), z.boolean()]),
  }).strict(),
  z.object({ op: z.literal('setTransform'), id: z.string().min(1), transform }).strict(),
  z.object({ op: z.literal('remove'), id: z.string().min(1) }).strict(),
  z.object({ op: z.literal('replace'), id: z.string().min(1), shape }).strict(),
  z.object({
    op: z.literal('insert'),
    parentId: z.string().min(1),
    shape,
    index: z.number().int().min(0).max(10_000).optional(),
  }).strict(),
  z.object({
    op: z.literal('addBoolean'),
    ids: z.array(z.string().min(1)).min(2).max(16),
    booleanOp: z.enum(['union', 'intersect', 'subtract', 'exclude']),
    flattenTol: z.number().positive().max(1).optional(),
  }).strict(),
  z.object({
    op: z.literal('addOffset'),
    id: z.string().min(1),
    by: z.number().finite().min(-2).max(2),
    join: z.enum(['round', 'miter', 'bevel']).optional(),
    flattenTol: z.number().positive().max(1).optional(),
  }).strict(),
])

export const SkillOptAuthorPatchProposalSchema = z.object({
  schemaVersion: z.literal(SKILLOPT_AUTHOR_PROPOSAL_SCHEMA_VERSION),
  jobId: id,
  iteration: z.number().int().min(1).max(2),
  candidateSkillSha256: sha256,
  planSha256: sha256,
  baseDocumentSha256: sha256,
  rationale: z.string().min(1).max(2_000),
  operations: z.array(AuthorPatchOpSchema).min(1).max(64),
}).strict()

export function skillOptAuthorProposalJsonSchema(): Readonly<Record<string, unknown>> {
  return Object.freeze(JSON.parse(JSON.stringify(
    zodToJsonSchema(SkillOptAuthorPatchProposalSchema, {
      name: 'SkillOptAuthorPatchProposal',
      $refStrategy: 'none',
    }),
  )) as Record<string, unknown>)
}

export const SkillOptAuthorPacketSchema = z.object({
  schemaVersion: z.literal(SKILLOPT_AUTHOR_PROPOSAL_SCHEMA_VERSION),
  jobId: id,
  iteration: z.number().int().min(1).max(2),
  candidateSkill: z.string().min(1).max(32_000),
  candidateSkillSha256: sha256,
  plan: CompositionPlanSchema,
  planSha256: sha256,
  baseDocument: z.unknown(),
  baseDocumentSha256: sha256,
  proposalContract: z.object({
    jsonSchema: z.record(z.unknown()),
    jsonSchemaSha256: sha256,
    outputMode: z.literal('json-only'),
  }).strict(),
  constraints: z.object({
    durablePatchOnly: z.literal(true),
    maxOperations: z.number().int().min(1).max(64),
    preserveSemanticIds: z.literal(true),
    noNetwork: z.literal(true),
    noPromotionAuthority: z.literal(true),
  }).strict(),
}).strict()

export type SkillOptAuthorPacket = z.infer<typeof SkillOptAuthorPacketSchema>
export type SkillOptAuthorPatchProposal = z.infer<typeof SkillOptAuthorPatchProposalSchema>

export interface SkillOptAuthorWorkerResult {
  readonly document: Document
  readonly documentSha256: string
  readonly svg: string
  readonly svgSha256: string
  readonly png: Uint8Array
  readonly composition: SemanticCompositionReport
  readonly warnings: readonly string[]
}

export function createSkillOptAuthorPacket(input: {
  jobId: string
  iteration: 1 | 2
  candidateSkill: string
  plan: CompositionPlan
  baseDocument: Document
  maxOperations?: number
}): SkillOptAuthorPacket {
  const candidateSkillSha256 = canonicalJsonSha256(input.candidateSkill)
  const planSha256 = canonicalJsonSha256(input.plan)
  const baseDocumentSha256 = canonicalJsonSha256(input.baseDocument)
  const proposalJsonSchema = skillOptAuthorProposalJsonSchema()
  return SkillOptAuthorPacketSchema.parse({
    schemaVersion: SKILLOPT_AUTHOR_PROPOSAL_SCHEMA_VERSION,
    jobId: input.jobId,
    iteration: input.iteration,
    candidateSkill: input.candidateSkill,
    candidateSkillSha256,
    plan: input.plan,
    planSha256,
    baseDocument: input.baseDocument,
    baseDocumentSha256,
    proposalContract: {
      jsonSchema: proposalJsonSchema,
      jsonSchemaSha256: canonicalJsonSha256(proposalJsonSchema),
      outputMode: 'json-only',
    },
    constraints: {
      durablePatchOnly: true,
      maxOperations: input.maxOperations ?? 32,
      preserveSemanticIds: true,
      noNetwork: true,
      noPromotionAuthority: true,
    },
  })
}

export function executeSkillOptAuthorProposal(
  packetInput: SkillOptAuthorPacket,
  proposalInput: SkillOptAuthorPatchProposal,
): SkillOptAuthorWorkerResult {
  const packet = SkillOptAuthorPacketSchema.parse(packetInput)
  const proposal = SkillOptAuthorPatchProposalSchema.parse(proposalInput)
  if (proposal.jobId !== packet.jobId || proposal.iteration !== packet.iteration) {
    throw new Error('Author proposal is bound to another job or iteration.')
  }
  if (proposal.candidateSkillSha256 !== packet.candidateSkillSha256) {
    throw new Error('Author proposal is bound to another candidate skill.')
  }
  if (proposal.planSha256 !== packet.planSha256) {
    throw new Error('Author proposal is bound to another composition plan.')
  }
  if (proposal.baseDocumentSha256 !== packet.baseDocumentSha256) {
    throw new Error('Author proposal is bound to another base document.')
  }
  if (canonicalJsonSha256(packet.candidateSkill) !== packet.candidateSkillSha256
    || canonicalJsonSha256(packet.plan) !== packet.planSha256
    || canonicalJsonSha256(packet.baseDocument) !== packet.baseDocumentSha256
    || canonicalJsonSha256(packet.proposalContract.jsonSchema) !== packet.proposalContract.jsonSchemaSha256) {
    throw new Error('Author packet content does not match its canonical digests.')
  }
  if (proposal.operations.length > packet.constraints.maxOperations) {
    throw new Error(`Author proposal exceeds the ${packet.constraints.maxOperations}-operation budget.`)
  }
  const validated = validateDocument(packet.baseDocument)
  if (!validated.ok || !validated.doc) throw new Error(`Base authoring document is invalid: ${validated.error}`)
  const patched = applyPatch(validated.doc, proposal.operations as PatchOp[])
  if (patched.errors.length || patched.applied !== proposal.operations.length) {
    throw new Error(`Author patch was rejected: ${patched.errors.join(' ')}`)
  }
  const composition = inspectSemanticComposition(packet.plan, patched.doc)
  if (!composition.acceptable) {
    throw new Error(`Author patch broke semantic commitments: ${composition.findings.join(' ')}`)
  }
  const compiled = compileToSvg(patched.doc)
  const png = rasterize(compiled.svg, { width: 1024 })
  return Object.freeze({
    document: patched.doc,
    documentSha256: canonicalJsonSha256(patched.doc),
    svg: compiled.svg,
    svgSha256: createHash('sha256').update(compiled.svg).digest('hex'),
    png,
    composition,
    warnings: Object.freeze(compiled.warnings),
  })
}
