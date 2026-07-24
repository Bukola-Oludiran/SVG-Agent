import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createSkillOptSubagentJob,
  prepareSkillOptBlindEvidence,
  recordSkillOptAdjudication,
  recordSkillOptBlindReport,
} from '../src/agent/skillopt-subagent-bridge'
import { canonicalJsonSha256 } from '../src/agent/canonical-json'

const ROOT = resolve(import.meta.dirname, '..')
const SOURCE = resolve(ROOT, 'output/bench-art-composition-repair-v1/candidates/surreal-assemblage')
const SKILL = resolve(ROOT, 'skillopt_bench/skills/quarantined/composition-author-v1.md')

describe('SkillOpt subagent live bridge', () => {
  it('uses fresh evidence, binds immutable pixels, and emits quarantined rollout authority', () => {
    const job = mkdtempSync(resolve(tmpdir(), 'bench-skillopt-job-'))
    const canonicalSkillBefore = readFileSync(SKILL, 'utf8')
    const created = createSkillOptSubagentJob({
      jobDirectory: job,
      sourceCandidateDirectory: SOURCE,
      skillPath: SKILL,
      taskId: 'live-smoke',
      taskDescription: 'Repair semantic containment without losing object recognition.',
    })
    expect(created.state).toBe('awaiting-author')
    writeFileSync(resolve(job, 'private/author-workspace/author-result.json'), JSON.stringify({ completed: true }))
    const evidence = prepareSkillOptBlindEvidence(job)
    expect(evidence.state).toBe('awaiting-viewer')
    expect(evidence.evidenceId).toMatch(/^blind-[a-f0-9]{32}$/)
    expect(evidence.evidenceId).not.toBe('blind-b0661086bde02bc0')
    const review = resolve(job, 'review', evidence.evidenceId!)
    const exposed = readFileSync(resolve(review, 'evidence.json'), 'utf8')
      + readFileSync(resolve(review, 'viewer-request.md'), 'utf8')
    expect(exposed).not.toMatch(/surreal|seed-pod|station-assembly|candidate-skill|composition\.json/i)

    const sourceReport = JSON.parse(readFileSync(
      resolve(ROOT, 'output/bench-blind-composition-v1/reports/blind-b0661086bde02bc0.json'), 'utf8',
    ))
    sourceReport.evidenceId = evidence.evidenceId
    const report = resolve(job, 'viewer-report.json')
    writeFileSync(report, JSON.stringify(sourceReport))
    expect(recordSkillOptBlindReport(job, report).state).toBe('awaiting-adjudicator')

    const sourceAdjudication = JSON.parse(readFileSync(
      resolve(ROOT, 'output/bench-blind-composition-v1/adjudications/blind-b0661086bde02bc0.json'), 'utf8',
    ))
    sourceAdjudication.evidenceId = evidence.evidenceId
    // Report digest changes because the live evidence id is fresh.
    sourceAdjudication.blindReportSha256 = createHash('sha256').update(JSON.stringify(sourceReport)).digest('hex')
    sourceAdjudication.canonicalBlindReportSha256 = canonicalJsonSha256(sourceReport)
    sourceAdjudication.canonicalPlanSha256 = canonicalJsonSha256(JSON.parse(
      readFileSync(resolve(job, 'private/pinned-plan.json'), 'utf8'),
    ))
    const adjudication = resolve(job, 'adjudication.json')
    writeFileSync(adjudication, JSON.stringify(sourceAdjudication))
    expect(recordSkillOptAdjudication(job, adjudication).state).toBe('complete')
    const rollout = JSON.parse(readFileSync(resolve(job, 'result/skillopt-rollout.json'), 'utf8'))
    expect(rollout).toMatchObject({ hard: 0, authority: 'quarantined-evidence-only', liveRollout: true })
    expect(readFileSync(SKILL, 'utf8')).toBe(canonicalSkillBefore)
  })

  it('rejects a viewer report after captured pixels are modified', () => {
    const job = mkdtempSync(resolve(tmpdir(), 'bench-skillopt-tamper-'))
    createSkillOptSubagentJob({
      jobDirectory: job,
      sourceCandidateDirectory: SOURCE,
      skillPath: SKILL,
      taskId: 'tamper-smoke',
      taskDescription: 'Tamper test.',
    })
    writeFileSync(resolve(job, 'private/author-workspace/author-result.json'), JSON.stringify({ completed: true }))
    const evidence = prepareSkillOptBlindEvidence(job)
    const image = resolve(job, 'review', evidence.evidenceId!, 'frame-thumbnail.png')
    writeFileSync(image, Buffer.from('not the captured PNG'))
    const report = resolve(job, 'report.json')
    writeFileSync(report, JSON.stringify({
      schemaVersion: 1,
      evidenceId: evidence.evidenceId,
      primarySubject: 'x',
      secondarySubjects: [],
      action: 'x',
      relationships: [],
      focalPoint: 'x',
      silhouetteCoherence: 1,
      sceneCoherence: 1,
      recognizabilityConfidence: 0,
      visibleDefects: [],
      oneSentenceReading: 'x',
    }))
    expect(() => recordSkillOptBlindReport(job, report)).toThrow(/changed after capture/)
  })
})
