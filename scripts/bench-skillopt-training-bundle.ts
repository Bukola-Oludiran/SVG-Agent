import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  BlindCompositionAdjudicationSchema,
  BlindVisualReportSchema,
} from '../src/agent/blind-composition'
import { canonicalJsonSha256 } from '../src/agent/canonical-json'
import { parseCompositionPlan } from '../src/agent/composition'
import { skillOptSoftReward } from '../src/agent/skillopt-subagent-bridge'

const root = resolve(import.meta.dirname, '..')
const candidateSkillPath = resolve(root, 'skillopt_bench/skills/quarantined/composition-author-v1.md')
const candidateSkill = readFileSync(candidateSkillPath, 'utf8')
const cells = [
  {
    taskId: 'skillopt-surreal-assemblage',
    registerId: 'surreal-assemblage',
    plan: 'output/bench-art-composition-repair-v1/candidates/surreal-assemblage/composition.json',
    evidence: 'output/skillopt-subagent-proposal-smoke-v2/evidence',
  },
  ...['y2k', 'steampunk', 'monoline'].map((registerId) => ({
    taskId: `skillopt-${registerId}`,
    registerId,
    plan: `output/bench-art-composition-canary-v1/candidates/${registerId}/composition.json`,
    evidence: `output/skillopt-training-v1/${registerId}/evidence`,
  })),
]

const trajectories = cells.map((cell) => {
  const evidence = resolve(root, cell.evidence)
  const report = BlindVisualReportSchema.parse(JSON.parse(readFileSync(resolve(evidence, 'viewer-report.json'), 'utf8')))
  const adjudication = BlindCompositionAdjudicationSchema.parse(
    JSON.parse(readFileSync(resolve(evidence, 'adjudication.json'), 'utf8')),
  )
  const decision = JSON.parse(readFileSync(resolve(evidence, 'result', `${report.evidenceId}-decision.json`), 'utf8')) as {
    accepted: boolean
    findings: string[]
  }
  const plan = parseCompositionPlan(JSON.parse(readFileSync(resolve(root, cell.plan), 'utf8')))
  return {
    taskId: cell.taskId,
    registerId: cell.registerId,
    compositionObjective: {
      concept: plan.concept,
      focalElementId: plan.focalElementId,
      action: plan.action,
      signatureMove: plan.signatureMove,
      requiredElements: plan.elements.map((item) => ({ id: item.id, label: item.label, purpose: item.purpose })),
      requiredRelationships: plan.relationships.map((item) => ({
        id: item.id,
        type: item.type,
        description: item.description,
      })),
    },
    blindReading: report.oneSentenceReading,
    recognizabilityConfidence: report.recognizabilityConfidence,
    visibleDefects: report.visibleDefects,
    elementChecks: adjudication.elementChecks,
    relationshipChecks: adjudication.relationshipChecks,
    hard: Number(decision.accepted),
    soft: skillOptSoftReward(report, adjudication),
    findings: decision.findings,
  }
})

const protocol = JSON.parse(
  readFileSync(resolve(root, 'output/skillopt-composition-protocol-v1/optimizer-manifest.json'), 'utf8'),
) as { protocolId: string; protocolSha256: string }
const bundle = {
  schemaVersion: 1,
  protocolId: protocol.protocolId,
  protocolSha256: protocol.protocolSha256,
  authority: 'quarantined-training-only',
  validationExposed: false,
  lockedTestExposed: false,
  candidateSkill,
  candidateSkillSha256: canonicalJsonSha256(candidateSkill),
  optimizerContract: {
    output: 'complete replacement Markdown skill',
    maximumWords: 800,
    generalizableInstructionsOnly: true,
    forbiddenBenchmarkTerms: ['seed courier', 'seed pod', 'field station', 'migratory route'],
    mayNotChange: ['compiler', 'schemas', 'judges', 'thresholds', 'protocol', 'canonical skills'],
  },
  trajectories,
}
const output = resolve(root, 'output/skillopt-training-v1/optimizer-packet.json')
writeFileSync(output, `${JSON.stringify(bundle, null, 2)}\n`)
console.log(JSON.stringify({
  output,
  candidateSkillSha256: bundle.candidateSkillSha256,
  trajectories: trajectories.map((item) => ({
    registerId: item.registerId,
    hard: item.hard,
    soft: item.soft,
    findings: item.findings.length,
  })),
}, null, 2))
