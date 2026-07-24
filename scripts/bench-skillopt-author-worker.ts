import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  executeSkillOptAuthorProposal,
  SkillOptAuthorPacketSchema,
  SkillOptAuthorPatchProposalSchema,
} from '../src/agent/skillopt-author-worker'

const [packetPath, proposalPath, outputInput] = process.argv.slice(2)
if (!packetPath || !proposalPath || !outputInput) {
  throw new Error('Usage: bench-skillopt-author-worker <packet.json> <proposal.json> <output-directory>')
}
const packet = SkillOptAuthorPacketSchema.parse(JSON.parse(readFileSync(resolve(packetPath), 'utf8')))
const proposal = SkillOptAuthorPatchProposalSchema.parse(JSON.parse(readFileSync(resolve(proposalPath), 'utf8')))
const result = executeSkillOptAuthorProposal(packet, proposal)
const output = resolve(outputInput)
mkdirSync(output, { recursive: true })
writeFileSync(resolve(output, 'ir.json'), `${JSON.stringify(result.document, null, 2)}\n`)
writeFileSync(resolve(output, 'logo.svg'), result.svg)
writeFileSync(resolve(output, 'logo.png'), result.png)
writeFileSync(resolve(output, 'worker-result.json'), `${JSON.stringify({
  schemaVersion: 1,
  jobId: packet.jobId,
  iteration: packet.iteration,
  proposalSha256s: {
    candidateSkill: proposal.candidateSkillSha256,
    plan: proposal.planSha256,
    baseDocument: proposal.baseDocumentSha256,
  },
  documentSha256: result.documentSha256,
  svgSha256: result.svgSha256,
  composition: result.composition,
  warnings: result.warnings,
  authority: 'quarantined-evidence-only',
}, null, 2)}\n`)
