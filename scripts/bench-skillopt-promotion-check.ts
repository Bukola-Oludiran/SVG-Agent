import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  evaluateSkillOptPromotionEligibility,
  SkillOptCompositionProtocolSchema,
  SkillOptPromotionEvidenceSchema,
} from '../src/agent/skillopt-protocol'

const [protocolPath, evidencePath, candidateSkillPath, outputPath] = process.argv.slice(2)
if (!protocolPath || !evidencePath || !candidateSkillPath || !outputPath) {
  throw new Error(
    'Usage: bench-skillopt-promotion-check <protocol.json> <evidence.json> <candidate-skill.md> <decision.json>',
  )
}
const protocol = SkillOptCompositionProtocolSchema.parse(JSON.parse(readFileSync(resolve(protocolPath), 'utf8')))
const evidence = SkillOptPromotionEvidenceSchema.parse(JSON.parse(readFileSync(resolve(evidencePath), 'utf8')))
const candidateSkill = readFileSync(resolve(candidateSkillPath), 'utf8')
const decision = evaluateSkillOptPromotionEligibility(protocol, evidence, candidateSkill)
writeFileSync(resolve(outputPath), `${JSON.stringify({
  schemaVersion: 1,
  protocolSha256: protocol.protocolSha256,
  candidateSkillSha256: evidence.candidateSkillSha256,
  ...decision,
  canonicalWritePerformed: false,
}, null, 2)}\n`)
if (!decision.eligible) process.exitCode = 2
