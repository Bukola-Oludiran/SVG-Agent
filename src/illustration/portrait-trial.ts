import { z } from 'zod'
import { benchmarkPlan, compareReview, type Box, type BenchmarkPlan } from './benchmark'

type Pair = { plan: BenchmarkPlan; reference: string; candidate: string }
export function portraitTrial(
  fixed: unknown,
  crops: unknown,
  order: unknown,
  solar: string,
  control: string,
  finish: string,
) {
  const plan = benchmarkPlan.parse(fixed)
  const positions = z
    .array(z.tuple([z.number(), z.number(), z.number(), z.number()]))
    .length(plan.criteria.length)
    .parse(crops)
  if (order !== 0 && order !== 1) throw Error('Choose a fixed A/B order')
  const remap = (i: number): Box => positions[i]!
  const anonymous = benchmarkPlan.parse({
    ...plan,
    title: 'Meridian · A and B',
    reference: 'Portrait A',
    candidate: 'Portrait B',
    criteria: plan.criteria.map((row, i) => ({ ...row, reference: remap(i), candidate: remap(i) })),
  })
  const comparison = benchmarkPlan.parse({
    ...plan,
    candidate: 'Meridian',
    criteria: plan.criteria.map((row, i) => ({ ...row, candidate: remap(i) })),
  })
  return {
    anonymous: { plan: anonymous, reference: order ? finish : control, candidate: order ? control : finish },
    comparison: { plan: comparison, reference: solar, candidate: finish },
    reveal: order ? ['Phase 6', 'M72'] : ['M72', 'Phase 6'],
  }
}

const rank = z
  .object({
    pair: z.string().length(64),
    reviewer: z.string().trim().min(1),
    kind: z.enum(['artist', 'model']),
    decisions: z.array(
      z
        .object({ id: z.string(), choice: z.enum(['A', 'B', 'tie']), evidence: z.string().trim().min(1) })
        .strict(),
    ),
  })
  .strict()
export function rankPortraits({ plan, reference, candidate }: Pair, input: unknown) {
  const { pair } = compareReview(plan, reference, candidate).review
  const review = rank.parse(input)
  if (review.pair !== pair) throw Error('Stale A/B ranking')
  if (
    review.decisions.length !== plan.criteria.length ||
    review.decisions.some((d, i) => d.id !== plan.criteria[i]?.id)
  )
    throw Error('Rank each criterion once in display order')
  const totals = { A: 0, B: 0, tie: 0 }
  for (const { choice } of review.decisions) totals[choice]++
  return { review, totals }
}
