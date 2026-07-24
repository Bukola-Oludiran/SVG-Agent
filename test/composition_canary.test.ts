import { describe, expect, it } from 'vitest'
import {
  BENCH_COMPOSITION_CANARY_ID,
  buildBenchCompositionCanaryPlan,
  validateBenchCompositionCanaryPlan,
} from '../src/skills'

describe('Bench composition canary', () => {
  it('pins one falsifiable semantic-composition cell per art family', () => {
    const plan = buildBenchCompositionCanaryPlan()
    expect(plan.canaryId).toBe(BENCH_COMPOSITION_CANARY_ID)
    expect(plan.externalApiCalls).toBe(0)
    expect(plan.cells).toHaveLength(8)
    expect(new Set(plan.cells.map((cell) => cell.familyId)).size).toBe(8)
    expect(plan.cells.every((cell) => cell.relationshipTypeExamples.length >= 2)).toBe(true)
    expect(validateBenchCompositionCanaryPlan(plan)).toEqual([])
  })

  it('requires durable revision and explicit relationship evidence', () => {
    const acceptance = buildBenchCompositionCanaryPlan().acceptance
    expect(acceptance).toMatchObject({
      compositionPlanBeforeAuthoring: true,
      minimumAuthorOperations: 2,
      minimumRenders: 2,
      minimumCompositionInspections: 2,
      exactSemanticIdBinding: true,
      explicitRelationshipEvidence: true,
      independentReviewers: 2,
    })
  })
})
