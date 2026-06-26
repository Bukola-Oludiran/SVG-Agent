// Schemas for the three LLM stages. Each stage forces a tool-call against the
// JSON Schema derived here, then we re-validate with zod and retry on mismatch
// (non-strict tool use, so the recursive IR's $ref is allowed).

import { z } from 'zod'
import { zodToJsonSchema } from 'zod-to-json-schema'

// ---- Plan stage: DesignSpec ----------------------------------------------

export const DesignSpecSchema = z.object({
  concept: z.string().describe('the core visual idea in one or two sentences'),
  rationale: z.string().describe('why this fits the brand'),
  palette: z
    .array(z.object({ name: z.string(), hex: z.string() }))
    .min(1)
    .max(6)
    .describe('named brand colors as hex'),
  iconIdea: z.string().describe('the mark/icon described concretely as shapes'),
  symmetryPlan: z
    .string()
    .describe('which symmetry to use (mirror/radial/none) and why'),
  wordmark: z.string().optional().describe('text to set, if any'),
  typography: z.string().optional(),
  background: z.string().describe('background color as hex'),
})
export type DesignSpec = z.infer<typeof DesignSpecSchema>

// ---- Critique stage ------------------------------------------------------

// Color/paint kept compact for the critic's edits.
const Color = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hex'), value: z.string() }),
  z.object({ kind: z.literal('hsl'), h: z.number(), s: z.number(), l: z.number() }),
  z.object({ kind: z.literal('ref'), ref: z.string() }),
  z.object({ kind: z.literal('none') }),
])

const Vec2 = z.object({ x: z.number(), y: z.number() })

const Paint = z.object({
  fill: Color.optional(),
  stroke: Color.optional(),
  strokeWidth: z.number().optional(),
  opacity: z.number().optional(),
  strokeDasharray: z.array(z.number()).optional(),
  strokeLinecap: z.enum(['butt', 'round', 'square']).optional(),
})

const SymmetryOp = z.discriminatedUnion('op', [
  z.object({ op: z.literal('mirror'), axis: z.enum(['vertical', 'horizontal', 'both']) }),
  z.object({ op: z.literal('radial'), count: z.number().int().min(2), around: Vec2.optional() }),
])

// The critic refines an existing design: it adjusts, removes, or symmetrizes —
// it does NOT add brand-new shapes (that would need recursion + a fresh compose).
const PatchOp = z.discriminatedUnion('op', [
  z.object({ op: z.literal('restyle'), id: z.string(), paint: Paint }),
  // value widened to string|number so the critic can flip discriminants (op/join).
  z.object({ op: z.literal('setAttr'), id: z.string(), path: z.array(z.string()).min(1), value: z.union([z.number(), z.string()]) }),
  z.object({
    op: z.literal('setTransform'),
    id: z.string(),
    transform: z.object({
      translate: Vec2.optional(),
      rotate: z.number().optional(),
      scale: z.union([z.number(), Vec2]).optional(),
    }),
  }),
  z.object({ op: z.literal('remove'), id: z.string() }),
  z.object({ op: z.literal('addSymmetry'), id: z.string(), symmetry: SymmetryOp, includeOriginal: z.boolean().optional() }),
  // Geometric construction (Slice F): shallow — ids + scalars only, no embedded
  // recursive Shape (the critic schema uses $refStrategy:'none'). The resolver's
  // applyConstruction pass lowers the resulting Boolean/Offset to one path.
  z.object({
    op: z.literal('addBoolean'),
    ids: z.array(z.string()).min(2),
    booleanOp: z.enum(['union', 'intersect', 'subtract', 'exclude']),
    flattenTol: z.number().positive().optional(),
  }),
  z.object({
    op: z.literal('addOffset'),
    id: z.string(),
    by: z.number(),
    join: z.enum(['round', 'miter', 'bevel']).optional(),
    flattenTol: z.number().positive().optional(),
  }),
])

export const CritiqueSchema = z.object({
  score: z.number().min(0).max(100).describe('overall quality 0-100'),
  pass: z.boolean().describe('true if this is shippable as-is'),
  summary: z.string(),
  issues: z
    .array(
      z.object({
        severity: z.enum(['low', 'med', 'high']),
        area: z.string().describe('e.g. symmetry, balance, legibility, color'),
        detail: z.string(),
      }),
    )
    .describe('what is wrong, judged against the construction guides'),
  edits: z
    .array(PatchOp)
    .describe('concrete edits (by node id) that would raise the score'),
})
export type Critique = z.infer<typeof CritiqueSchema>

// ---- JSON Schemas for tool input_schema ----------------------------------

export function designSpecJsonSchema(): Record<string, unknown> {
  return zodToJsonSchema(DesignSpecSchema, { $refStrategy: 'none' }) as Record<string, unknown>
}
export function critiqueJsonSchema(): Record<string, unknown> {
  return zodToJsonSchema(CritiqueSchema, { $refStrategy: 'none' }) as Record<string, unknown>
}
