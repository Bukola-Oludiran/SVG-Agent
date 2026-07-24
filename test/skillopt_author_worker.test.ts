import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createSkillOptAuthorPacket,
  executeSkillOptAuthorProposal,
  type SkillOptAuthorPatchProposal,
} from '../src/agent/skillopt-author-worker'
import { parseCompositionPlan } from '../src/agent/composition'
import { validateDocument } from '../src/ir/schema'

const ROOT = resolve(import.meta.dirname, '..')
const SOURCE = resolve(ROOT, 'output/bench-art-composition-repair-v1/candidates/surreal-assemblage')

function fixture() {
  const parsed = validateDocument(JSON.parse(readFileSync(resolve(SOURCE, 'ir.json'), 'utf8')))
  if (!parsed.ok || !parsed.doc) throw new Error(parsed.error)
  const packet = createSkillOptAuthorPacket({
    jobId: 'author-worker-smoke',
    iteration: 1,
    candidateSkill: readFileSync(
      resolve(ROOT, 'skillopt_bench/skills/quarantined/composition-author-v1.md'),
      'utf8',
    ),
    plan: parseCompositionPlan(JSON.parse(readFileSync(resolve(SOURCE, 'composition.json'), 'utf8'))),
    baseDocument: parsed.doc,
    maxOperations: 2,
  })
  const proposal: SkillOptAuthorPatchProposal = {
    schemaVersion: 1,
    jobId: packet.jobId,
    iteration: packet.iteration,
    candidateSkillSha256: packet.candidateSkillSha256,
    planSha256: packet.planSha256,
    baseDocumentSha256: packet.baseDocumentSha256,
    rationale: 'Preserve the durable illustration while exercising the governed patch channel.',
    operations: [{
      op: 'setTransform',
      id: 'evidence-marks',
      transform: { translate: { x: 0, y: 0 } },
    }],
  }
  return { packet, proposal }
}

describe('SkillOpt untrusted-author worker', () => {
  it('applies a hash-bound durable patch and produces fresh pixels', () => {
    const { packet, proposal } = fixture()
    const result = executeSkillOptAuthorProposal(packet, proposal)
    expect(result.composition.acceptable).toBe(true)
    expect(result.documentSha256).not.toBe(packet.baseDocumentSha256)
    expect(result.svg).toContain('<svg')
    expect(result.svgSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(Array.from(result.png.slice(1, 4))).toEqual([80, 78, 71])
  })

  it('rejects cross-job, cross-document, and tampered packet replay', () => {
    const { packet, proposal } = fixture()
    expect(() => executeSkillOptAuthorProposal(packet, { ...proposal, jobId: 'another-job' }))
      .toThrow(/another job or iteration/)
    expect(() => executeSkillOptAuthorProposal(packet, { ...proposal, baseDocumentSha256: '0'.repeat(64) }))
      .toThrow(/another base document/)
    const tampered = structuredClone(packet)
    ;(tampered.baseDocument as { meta?: unknown }).meta = { injected: true }
    expect(() => executeSkillOptAuthorProposal(tampered, proposal)).toThrow(/does not match its canonical digests/)
    const contractTamper = structuredClone(packet)
    contractTamper.proposalContract.jsonSchema = { type: 'string' }
    expect(() => executeSkillOptAuthorProposal(contractTamper, proposal)).toThrow(/does not match its canonical digests/)
  })

  it('rejects patches that remove committed semantic elements', () => {
    const { packet, proposal } = fixture()
    const broken = {
      ...proposal,
      operations: [{ op: 'remove' as const, id: 'vane' }],
    }
    expect(() => executeSkillOptAuthorProposal(packet, broken)).toThrow(/broke semantic commitments/)
  })

  it('rejects operation-budget overflow and prototype mutation attempts', () => {
    const { packet, proposal } = fixture()
    expect(() => executeSkillOptAuthorProposal(packet, {
      ...proposal,
      operations: [...proposal.operations, ...proposal.operations, ...proposal.operations],
    })).toThrow(/exceeds the 2-operation budget/)
    expect(() => executeSkillOptAuthorProposal(packet, {
      ...proposal,
      operations: [{
        op: 'setAttr',
        id: 'evidence-marks',
        path: ['__proto__', 'polluted'],
        value: true,
      }],
    })).toThrow(/unsafe key/)
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
  })
})
