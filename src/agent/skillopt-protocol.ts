import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { canonicalJsonSha256 } from './canonical-json'

export const SKILLOPT_COMPOSITION_PROTOCOL_SCHEMA_VERSION = 1 as const
export const SKILLOPT_COMPOSITION_PROTOCOL_ID = 'bench-composition-skillopt-v1' as const

const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export const SkillOptProtocolTaskSchema = z.object({
  taskId: id,
  split: z.enum(['train', 'validation', 'test']),
  visibility: z.enum(['optimizer', 'orchestrator-only', 'sealed']),
  familyId: id,
  registerId: id,
  compositionObjectiveId: id,
  difficultyClass: z.enum(['anchor', 'mixed', 'challenge']),
  controlRole: z.enum(['none', 'positive-control', 'structural-control']),
  rootLineageId: sha256,
  familyCellKey: z.string().min(12),
  briefSha256: sha256,
  compositionSha256: sha256,
  artStyleSha256: sha256,
  designXmlSha256: sha256,
  irSha256: sha256,
  svgSha256: sha256,
  externalAssetSha256s: z.array(sha256),
}).strict()

export const SkillOptCompositionProtocolSchema = z.object({
  schemaVersion: z.literal(SKILLOPT_COMPOSITION_PROTOCOL_SCHEMA_VERSION),
  protocolId: z.literal(SKILLOPT_COMPOSITION_PROTOCOL_ID),
  manifestVersion: z.literal('1.0.0'),
  decisionGradeSubjectGeneralization: z.literal(false),
  studyConcept: z.object({
    id: z.literal('seed-courier-field-station-v1'),
    briefTemplateId: z.literal('composition-canary-seed-courier-v1'),
    allowedSharedFacts: z.array(z.string()).length(4),
  }).strict(),
  splitPolicy: z.object({
    trainFamilies: z.literal(4),
    validationFamilies: z.literal(2),
    lockedTestFamilies: z.literal(2),
    validationFeedback: z.literal('aggregate-only'),
    testReleaseCount: z.literal(0),
  }).strict(),
  tasks: z.array(SkillOptProtocolTaskSchema).length(8),
  protocolSha256: sha256,
}).strict()

export type SkillOptCompositionProtocol = z.infer<typeof SkillOptCompositionProtocolSchema>
export type SkillOptProtocolTask = z.infer<typeof SkillOptProtocolTaskSchema>

const ASSIGNMENT = [
  ['surreal-assemblage', 'collage-counterculture', 'train', 'impossible-object-containment', 'challenge', 'none'],
  ['y2k', 'digital-nostalgia', 'train', 'interface-preserved-action', 'challenge', 'none'],
  ['steampunk', 'mechanical-retrofuture', 'train', 'mechanical-working-instrument', 'mixed', 'none'],
  ['monoline', 'printmaking-ink', 'train', 'narrative-arrival-path', 'anchor', 'none'],
  ['rubber-hose', 'character-cartoon', 'validation', 'character-carry-read', 'anchor', 'positive-control'],
  ['art-nouveau', 'organic-decorative', 'validation', 'organic-emergence-integration', 'challenge', 'none'],
  ['blueprint', 'technical-information', 'test', 'technical-leader-measurement', 'anchor', 'structural-control'],
  ['baroque-drama', 'historical-ornament', 'test', 'ornament-subordinate-emblem', 'challenge', 'none'],
] as const

function bytesSha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function lineageId(key: string): string {
  return createHash('sha256').update(`bench-task-lineage-v1\0${key}`).digest('hex')
}

export function buildSkillOptCompositionProtocol(rootInput: string): SkillOptCompositionProtocol {
  const root = resolve(rootInput)
  const canary = JSON.parse(readFileSync(resolve(root, 'output/bench-art-composition-canary-v1/plan.json'), 'utf8')) as {
    cells: { registerId: string; brief: string }[]
  }
  const tasks = ASSIGNMENT.map(([registerId, familyId, split, objective, difficulty, control]) => {
    const cell = canary.cells.find((item) => item.registerId === registerId)
    if (!cell) throw new Error(`Composition canary is missing ${registerId}.`)
    const candidate = resolve(root, 'output/bench-art-composition-canary-v1/candidates', registerId)
    const familyCellKey = `seed-courier-field-station-v1::${familyId}::${registerId}::${objective}`
    return {
      taskId: `skillopt-${registerId}`,
      split,
      visibility: split === 'train' ? 'optimizer' : split === 'validation' ? 'orchestrator-only' : 'sealed',
      familyId,
      registerId,
      compositionObjectiveId: objective,
      difficultyClass: difficulty,
      controlRole: control,
      rootLineageId: lineageId(familyCellKey),
      familyCellKey,
      briefSha256: createHash('sha256').update(cell.brief).digest('hex'),
      compositionSha256: bytesSha256(resolve(candidate, 'composition.json')),
      artStyleSha256: bytesSha256(resolve(candidate, 'art-style.json')),
      designXmlSha256: bytesSha256(resolve(candidate, 'design.xml')),
      irSha256: bytesSha256(resolve(candidate, 'ir.json')),
      svgSha256: bytesSha256(resolve(candidate, 'logo.svg')),
      externalAssetSha256s: [],
    } satisfies SkillOptProtocolTask
  })
  const body = {
    schemaVersion: SKILLOPT_COMPOSITION_PROTOCOL_SCHEMA_VERSION,
    protocolId: SKILLOPT_COMPOSITION_PROTOCOL_ID,
    manifestVersion: '1.0.0' as const,
    decisionGradeSubjectGeneralization: false as const,
    studyConcept: {
      id: 'seed-courier-field-station-v1' as const,
      briefTemplateId: 'composition-canary-seed-courier-v1' as const,
      allowedSharedFacts: [
        'compact wind-powered field station',
        'seed cataloguing',
        'weather observation',
        'migratory routes',
      ],
    },
    splitPolicy: {
      trainFamilies: 4 as const,
      validationFamilies: 2 as const,
      lockedTestFamilies: 2 as const,
      validationFeedback: 'aggregate-only' as const,
      testReleaseCount: 0 as const,
    },
    tasks,
  }
  return SkillOptCompositionProtocolSchema.parse({
    ...body,
    protocolSha256: canonicalJsonSha256(body),
  })
}

export function validateSkillOptCompositionProtocol(protocol: SkillOptCompositionProtocol): readonly string[] {
  const findings: string[] = []
  const counts = new Map<string, number>()
  for (const task of protocol.tasks) counts.set(task.split, (counts.get(task.split) ?? 0) + 1)
  if (counts.get('train') !== 4 || counts.get('validation') !== 2 || counts.get('test') !== 2) {
    findings.push('Protocol must contain a 4/2/2 family split.')
  }
  for (const field of ['familyId', 'registerId', 'rootLineageId', 'taskId'] as const) {
    if (new Set(protocol.tasks.map((task) => task[field])).size !== protocol.tasks.length) {
      findings.push(`Protocol ${field} values must be unique across partitions.`)
    }
  }
  const expected = new Map<string, {
    familyId: string
    split: string
    objective: string
    difficulty: string
    control: string
  }>(ASSIGNMENT.map(
    ([registerId, familyId, split, objective, difficulty, control]) => [
      registerId,
      { familyId, split, objective, difficulty, control },
    ],
  ))
  for (const task of protocol.tasks) {
    const assignment = expected.get(task.registerId)
    if (!assignment
      || task.familyId !== assignment.familyId
      || task.split !== assignment.split
      || task.compositionObjectiveId !== assignment.objective
      || task.difficultyClass !== assignment.difficulty
      || task.controlRole !== assignment.control) {
      findings.push(`Task ${task.taskId} does not match the frozen family assignment.`)
    }
    const expectedKey = `${protocol.studyConcept.id}::${task.familyId}::${task.registerId}::${task.compositionObjectiveId}`
    if (task.familyCellKey !== expectedKey || task.rootLineageId !== lineageId(expectedKey)) {
      findings.push(`Task ${task.taskId} has invalid lineage identity.`)
    }
  }
  const sourceFields = [
    'briefSha256',
    'compositionSha256',
    'artStyleSha256',
    'designXmlSha256',
    'irSha256',
    'svgSha256',
  ] as const
  for (const field of sourceFields) {
    const owners = new Map<string, string>()
    for (const task of protocol.tasks) {
      const prior = owners.get(task[field])
      if (prior && prior !== task.split) findings.push(`${field} is reused across ${prior} and ${task.split}.`)
      owners.set(task[field], task.split)
    }
  }
  if (protocol.tasks.some((task) => task.split === 'test' && task.visibility !== 'sealed')) {
    findings.push('Every locked-test task must be sealed.')
  }
  if (protocol.tasks.some((task) => task.split === 'validation' && task.visibility !== 'orchestrator-only')) {
    findings.push('Validation task details must remain orchestrator-only.')
  }
  const { protocolSha256: _digest, ...body } = protocol
  if (protocol.protocolSha256 !== canonicalJsonSha256(body)) findings.push('Protocol canonical digest is invalid.')
  return Object.freeze(findings)
}

export function optimizerViewOfSkillOptProtocol(protocol: SkillOptCompositionProtocol): Readonly<Record<string, unknown>> {
  const train = protocol.tasks.filter((task) => task.split === 'train')
  const validation = protocol.tasks.filter((task) => task.split === 'validation')
  const test = protocol.tasks.filter((task) => task.split === 'test')
  return Object.freeze({
    schemaVersion: protocol.schemaVersion,
    protocolId: protocol.protocolId,
    protocolSha256: protocol.protocolSha256,
    studyConcept: protocol.studyConcept,
    train,
    validation: {
      count: validation.length,
      aggregateOnly: true,
      taskSetSha256: canonicalJsonSha256(validation.map((task) => task.rootLineageId).sort()),
    },
    lockedTest: {
      count: test.length,
      released: false,
      taskSetSha256: canonicalJsonSha256(test.map((task) => task.rootLineageId).sort()),
    },
  })
}

export function findSkillOptBenchmarkContamination(skill: string): readonly string[] {
  const forbidden = ['seed courier', 'seed pod', 'field station', 'migratory route']
  return Object.freeze(forbidden.filter((term) => skill.toLowerCase().includes(term)))
}

export const SkillOptPromotionEvidenceSchema = z.object({
  schemaVersion: z.literal(1),
  protocolSha256: sha256,
  candidateSkillSha256: sha256,
  canonicalSkillSha256: sha256,
  useGate: z.literal(true),
  liveEvidenceOnly: z.literal(true),
  validation: z.object({
    baselineHard: z.number().min(0).max(1),
    candidateHard: z.number().min(0).max(1),
    positiveControlNonRegression: z.boolean(),
    taskCount: z.number().int().min(2),
  }).strict(),
  lockedTest: z.object({
    releaseCount: z.literal(1),
    allPassed: z.boolean(),
    taskCount: z.literal(2),
  }).strict(),
  subjectGeneralizationProtocolSha256: sha256.optional(),
  humanApprovals: z.array(z.object({
    reviewerId: id,
    approved: z.literal(true),
    evidenceSha256: sha256,
  }).strict()).max(4),
}).strict()

export type SkillOptPromotionEvidence = z.infer<typeof SkillOptPromotionEvidenceSchema>

export function evaluateSkillOptPromotionEligibility(
  protocol: SkillOptCompositionProtocol,
  evidenceInput: SkillOptPromotionEvidence,
  candidateSkill: string,
): Readonly<{ eligible: false; findings: readonly string[] }> {
  const evidence = SkillOptPromotionEvidenceSchema.parse(evidenceInput)
  const findings = [...validateSkillOptCompositionProtocol(protocol)]
  if (evidence.protocolSha256 !== protocol.protocolSha256) findings.push('Promotion evidence targets another protocol freeze.')
  if (evidence.candidateSkillSha256 === evidence.canonicalSkillSha256) findings.push('Candidate skill is byte-identical to canonical.')
  if (evidence.validation.candidateHard <= evidence.validation.baselineHard) {
    findings.push('Held-out validation hard score did not strictly improve.')
  }
  if (!evidence.validation.positiveControlNonRegression) findings.push('Rubber Hose positive control regressed.')
  if (!evidence.lockedTest.allPassed) findings.push('Locked test did not pass completely.')
  if (!evidence.subjectGeneralizationProtocolSha256) {
    findings.push('A second, unseen-subject protocol is required for canonical promotion.')
  }
  const reviewers = new Set(evidence.humanApprovals.map((approval) => approval.reviewerId))
  if (reviewers.size < 2) findings.push('Two independent human approval signatures are required.')
  const contamination = findSkillOptBenchmarkContamination(candidateSkill)
  if (contamination.length) findings.push(`Candidate skill contains benchmark-specific terms: ${contamination.join(', ')}.`)
  // This service intentionally never returns `eligible: true` in protocol v1. It emits a complete
  // finding set for a future signed promotion-request service after the second subject lineage.
  if (findings.length === 0) findings.push('Protocol v1 is evaluation-only and cannot authorize canonical writes.')
  return Object.freeze({ eligible: false as const, findings: Object.freeze(findings) })
}
