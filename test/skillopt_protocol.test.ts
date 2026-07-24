import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildSkillOptCompositionProtocol,
  evaluateSkillOptPromotionEligibility,
  findSkillOptBenchmarkContamination,
  optimizerViewOfSkillOptProtocol,
  validateSkillOptCompositionProtocol,
  type SkillOptCompositionProtocol,
} from '../src/agent/skillopt-protocol'

const ROOT = resolve(import.meta.dirname, '..')
const CANDIDATE = resolve(ROOT, 'skillopt_bench/skills/quarantined/composition-author-v1.md')
const hex = (value: string) => createHash('sha256').update(value).digest('hex')

describe('SkillOpt composition protocol', () => {
  it('freezes eight independent family cells into the governed 4/2/2 split', () => {
    const protocol = buildSkillOptCompositionProtocol(ROOT)
    expect(validateSkillOptCompositionProtocol(protocol)).toEqual([])
    expect(protocol.tasks.filter((task) => task.split === 'train').map((task) => task.registerId)).toEqual([
      'surreal-assemblage',
      'y2k',
      'steampunk',
      'monoline',
    ])
    expect(protocol.tasks.filter((task) => task.split === 'validation').map((task) => task.registerId)).toEqual([
      'rubber-hose',
      'art-nouveau',
    ])
    expect(protocol.tasks.filter((task) => task.split === 'test').map((task) => task.registerId)).toEqual([
      'blueprint',
      'baroque-drama',
    ])
    expect(new Set(protocol.tasks.map((task) => task.rootLineageId))).toHaveProperty('size', 8)
    expect(protocol.decisionGradeSubjectGeneralization).toBe(false)
  })

  it('does not expose held-out task identities or source hashes to the optimizer', () => {
    const protocol = buildSkillOptCompositionProtocol(ROOT)
    const view = optimizerViewOfSkillOptProtocol(protocol)
    const exposed = JSON.stringify(view)
    for (const task of protocol.tasks.filter((item) => item.split !== 'train')) {
      expect(exposed).not.toContain(task.taskId)
      expect(exposed).not.toContain(task.familyId)
      expect(exposed).not.toContain(task.registerId)
      expect(exposed).not.toContain(task.briefSha256)
      expect(exposed).not.toContain(task.svgSha256)
    }
    expect(view.validation).toMatchObject({ count: 2, aggregateOnly: true })
    expect(view.lockedTest).toMatchObject({ count: 2, released: false })
  })

  it('detects split leakage and canonical-manifest tampering', () => {
    const protocol = buildSkillOptCompositionProtocol(ROOT)
    const tampered = structuredClone(protocol)
    tampered.tasks[6]!.visibility = 'optimizer'
    tampered.tasks[6]!.svgSha256 = tampered.tasks[0]!.svgSha256
    tampered.tasks[6]!.rootLineageId = tampered.tasks[0]!.rootLineageId
    tampered.tasks[6]!.familyId = 'wrong-family'
    const findings = validateSkillOptCompositionProtocol(tampered as SkillOptCompositionProtocol)
    expect(findings).toContain('Every locked-test task must be sealed.')
    expect(findings).toContain('Protocol rootLineageId values must be unique across partitions.')
    expect(findings).toContain('Task skillopt-blueprint does not match the frozen family assignment.')
    expect(findings).toContain('Task skillopt-blueprint has invalid lineage identity.')
    expect(findings).toContain('svgSha256 is reused across train and test.')
    expect(findings).toContain('Protocol canonical digest is invalid.')
  })

  it('keeps the generalized candidate free of benchmark-answer terms', () => {
    const skill = readFileSync(CANDIDATE, 'utf8')
    expect(findSkillOptBenchmarkContamination(skill)).toEqual([])
    expect(findSkillOptBenchmarkContamination('Repair the Seed Courier field station.')).toEqual([
      'seed courier',
      'field station',
    ])
  })

  it('fails promotion closed even when v1 mechanical evidence otherwise passes', () => {
    const protocol = buildSkillOptCompositionProtocol(ROOT)
    const candidate = readFileSync(CANDIDATE, 'utf8')
    const decision = evaluateSkillOptPromotionEligibility(protocol, {
      schemaVersion: 1,
      protocolSha256: protocol.protocolSha256,
      candidateSkillSha256: hex(candidate),
      canonicalSkillSha256: hex('canonical baseline'),
      useGate: true,
      liveEvidenceOnly: true,
      validation: {
        baselineHard: 0.3,
        candidateHard: 0.7,
        positiveControlNonRegression: true,
        taskCount: 2,
      },
      lockedTest: { releaseCount: 1, allPassed: true, taskCount: 2 },
      subjectGeneralizationProtocolSha256: hex('independent subject'),
      humanApprovals: [
        { reviewerId: 'reviewer-a', approved: true, evidenceSha256: hex('a') },
        { reviewerId: 'reviewer-b', approved: true, evidenceSha256: hex('b') },
      ],
    }, candidate)
    expect(decision.eligible).toBe(false)
    expect(decision.findings).toEqual([
      'Protocol v1 is evaluation-only and cannot authorize canonical writes.',
    ])
  })
})
