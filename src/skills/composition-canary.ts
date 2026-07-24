import { buildBenchRegisterCanaryPlan } from './register-canary'
import type { CompositionPlan } from '../agent/composition'

export const BENCH_COMPOSITION_CANARY_SCHEMA_VERSION = 1 as const
export const BENCH_COMPOSITION_CANARY_ID = 'bench-art-composition-canary-v1' as const

const SELECTED_REGISTERS = [
  'rubber-hose',
  'monoline',
  'blueprint',
  'steampunk',
  'baroque-drama',
  'art-nouveau',
  'y2k',
  'surreal-assemblage',
] as const

const FAMILY_COMPOSITION_TEST: Readonly<Record<string, {
  question: string
  relationshipTypeExamples: CompositionPlan['relationships'][number]['type'][]
}>> = Object.freeze({
  'character-cartoon': {
    question: 'Does the Courier visibly carry the pod while reading the station vane?',
    relationshipTypeExamples: ['holds', 'faces'],
  },
  'printmaking-ink': {
    question: 'Does the arrival gesture connect Courier, route, station, and evidence markers in one reading path?',
    relationshipTypeExamples: ['follows', 'points-to'],
  },
  'technical-information': {
    question: 'Do leaders and measurement logic attach the three markers to named station functions?',
    relationshipTypeExamples: ['measures', 'points-to'],
  },
  'mechanical-retrofuture': {
    question: 'Do the vane, seed chamber, and readouts form one plausible working instrument?',
    relationshipTypeExamples: ['attached-to', 'contains'],
  },
  'historical-ornament': {
    question: 'Does ornament frame and subordinate itself to one coherent ceremonial station emblem?',
    relationshipTypeExamples: ['frames', 'supports'],
  },
  'organic-decorative': {
    question: 'Do the germinating seed and wind-shaped leaves visibly emerge from and explain the station?',
    relationshipTypeExamples: ['emerges-from', 'attached-to'],
  },
  'digital-nostalgia': {
    question: 'Does the era-specific interface preserve one clear station action instead of becoming decorative UI noise?',
    relationshipTypeExamples: ['contains', 'points-to'],
  },
  'collage-counterculture': {
    question: 'Can the impossible relationship between two recognizable objects be stated and seen in one sentence?',
    relationshipTypeExamples: ['contains', 'holds'],
  },
})

export interface BenchCompositionCanaryCell {
  schemaVersion: typeof BENCH_COMPOSITION_CANARY_SCHEMA_VERSION
  cellId: string
  familyId: string
  registerId: string
  brief: string
  question: string
  relationshipTypeExamples: readonly CompositionPlan['relationships'][number]['type'][]
}

export interface BenchCompositionCanaryPlan {
  schemaVersion: typeof BENCH_COMPOSITION_CANARY_SCHEMA_VERSION
  canaryId: typeof BENCH_COMPOSITION_CANARY_ID
  externalApiCalls: 0
  cells: readonly BenchCompositionCanaryCell[]
  acceptance: {
    requiredCells: 8
    compositionPlanBeforeAuthoring: true
    minimumAuthorOperations: 2
    minimumRenders: 2
    minimumCompositionInspections: 2
    exactSemanticIdBinding: true
    explicitRelationshipEvidence: true
    independentReviewers: 2
  }
}

export function buildBenchCompositionCanaryPlan(): BenchCompositionCanaryPlan {
  const registerPlan = buildBenchRegisterCanaryPlan()
  const cells = SELECTED_REGISTERS.map((registerId) => {
    const source = registerPlan.cells.find((cell) => cell.registerId === registerId)
    if (!source) throw new Error(`Composition canary register "${registerId}" is unavailable`)
    const test = FAMILY_COMPOSITION_TEST[source.familyId]
    if (!test) throw new Error(`Composition canary family "${source.familyId}" has no semantic test`)
    return Object.freeze({
      schemaVersion: BENCH_COMPOSITION_CANARY_SCHEMA_VERSION,
      cellId: `${BENCH_COMPOSITION_CANARY_ID}--${registerId}`,
      familyId: source.familyId,
      registerId,
      brief: `${source.brief} Composition test: ${test.question}`,
      question: test.question,
      relationshipTypeExamples: Object.freeze([...test.relationshipTypeExamples]),
    })
  })
  return Object.freeze({
    schemaVersion: BENCH_COMPOSITION_CANARY_SCHEMA_VERSION,
    canaryId: BENCH_COMPOSITION_CANARY_ID,
    externalApiCalls: 0,
    cells: Object.freeze(cells),
    acceptance: Object.freeze({
      requiredCells: 8,
      compositionPlanBeforeAuthoring: true,
      minimumAuthorOperations: 2,
      minimumRenders: 2,
      minimumCompositionInspections: 2,
      exactSemanticIdBinding: true,
      explicitRelationshipEvidence: true,
      independentReviewers: 2,
    }),
  })
}

export function validateBenchCompositionCanaryPlan(
  plan = buildBenchCompositionCanaryPlan(),
): readonly string[] {
  const findings: string[] = []
  if (plan.cells.length !== 8) findings.push(`Expected 8 cells; received ${plan.cells.length}.`)
  if (new Set(plan.cells.map((cell) => cell.familyId)).size !== 8) findings.push('Each art family must appear exactly once.')
  if (new Set(plan.cells.map((cell) => cell.registerId)).size !== 8) findings.push('Composition canary register ids must be unique.')
  for (const cell of plan.cells) {
    if (cell.relationshipTypeExamples.length < 2) findings.push(`${cell.registerId} needs at least two falsifiable relationship examples.`)
  }
  return Object.freeze(findings)
}
