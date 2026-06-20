import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Document, Shape } from '../src/ir/types'
import type { DesignSpec, Critique } from '../src/llm/schemas'

// Mock the three LLM stages so we can drive the orchestration deterministically
// (no network, no key). This verifies the full pipeline: plan -> compose ->
// critique -> REVISE (patch application) -> best-IR retention -> finalize.
vi.mock('../src/llm/plan', () => ({ planBrief: vi.fn() }))
vi.mock('../src/llm/compose', () => ({ compose: vi.fn() }))
vi.mock('../src/llm/critic', () => ({ critique: vi.fn() }))

import { planBrief } from '../src/llm/plan'
import { compose } from '../src/llm/compose'
import { critique } from '../src/llm/critic'
import { generate } from '../src/pipeline/generate'

const SPEC: DesignSpec = {
  concept: 'two beans, one moon',
  rationale: 'cozy',
  palette: [{ name: 'ink', hex: '#10203a' }],
  iconIdea: 'a circle and a pip',
  symmetryPlan: 'mirror',
  background: '#ffffff',
}

// An intentionally ASYMMETRIC starting design: a single off-center pip.
const ASYMMETRIC: Document = {
  size: 512,
  background: { kind: 'hex', value: '#ffffff' },
  root: {
    kind: 'group',
    children: [
      { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'hex', value: '#10203a' } } },
      { kind: 'circle', id: 'pip', center: { x: 0.3, y: 0.1 }, r: 0.08, paint: { fill: { kind: 'hex', value: '#f4b942' } } },
    ],
  },
}

function findKind(s: Shape, kind: string, acc: Shape[] = []): Shape[] {
  if (s.kind === kind) acc.push(s)
  if (s.kind === 'group') s.children.forEach((c) => findKind(c, kind, acc))
  if (s.kind === 'symmetry') findKind(s.child, kind, acc)
  return acc
}

beforeEach(() => {
  vi.mocked(planBrief).mockReset()
  vi.mocked(compose).mockReset()
  vi.mocked(critique).mockReset()
})

describe('pipeline orchestration (mocked LLM)', () => {
  it('runs plan -> compose -> critique -> revise, keeps best IR, finalizes', async () => {
    vi.mocked(planBrief).mockResolvedValue(SPEC)
    vi.mocked(compose).mockResolvedValue(structuredClone(ASYMMETRIC))

    // Round 1: low score, proposes promoting the lone pip into a vertical mirror.
    // Round 2: high score, pass.
    const r1: Critique = {
      score: 60,
      pass: false,
      summary: 'pip is asymmetric',
      issues: [{ severity: 'high', area: 'symmetry', detail: 'pip has no mirror' }],
      edits: [{ op: 'addSymmetry', id: 'pip', symmetry: { op: 'mirror', axis: 'vertical' } }],
    }
    const r2: Critique = { score: 92, pass: true, summary: 'balanced', issues: [], edits: [] }
    vi.mocked(critique).mockResolvedValueOnce(r1).mockResolvedValueOnce(r2)

    const result = await generate('a coffee logo', { rounds: 2 })

    // Orchestration ran both rounds and recorded them.
    expect(result.critiqueLog.map((r) => r.score)).toEqual([60, 92])
    expect(result.critiqueLog[0]!.appliedEdits).toBe(1) // the mirror edit applied
    expect(result.bestScore).toBe(92)

    // REVISE actually promoted the pip into a symmetry node (the discriminating step).
    expect(findKind(ASYMMETRIC.root, 'symmetry').length).toBe(0) // original untouched
    expect(findKind(result.ir.root, 'symmetry').length).toBe(1) // best IR gained the mirror

    // Finalize produced SVG + the five variations (duotone is additive, Slice 8b).
    expect(result.svg).toContain('<svg')
    expect(result.variations.map((v) => v.name).sort()).toEqual(['dark', 'duotone', 'favicon', 'light', 'mono'])
  })

  it('stops early when a round passes and keeps the highest-scored IR', async () => {
    vi.mocked(planBrief).mockResolvedValue(SPEC)
    vi.mocked(compose).mockResolvedValue(structuredClone(ASYMMETRIC))
    vi.mocked(critique).mockResolvedValueOnce({
      score: 95,
      pass: true,
      summary: 'great',
      issues: [],
      edits: [],
    })

    const result = await generate('x', { rounds: 3 })
    expect(result.rounds).toBe(1) // stopped after the passing round
    expect(result.bestScore).toBe(95)
    expect(vi.mocked(critique)).toHaveBeenCalledTimes(1)
  })
})
