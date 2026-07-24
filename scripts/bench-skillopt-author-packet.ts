import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createSkillOptAuthorPacket } from '../src/agent/skillopt-author-worker'
import { parseCompositionPlan } from '../src/agent/composition'
import { validateDocument } from '../src/ir/schema'

const [sourceInput, skillInput, outputInput, jobId, iterationInput = '1'] = process.argv.slice(2)
if (!sourceInput || !skillInput || !outputInput || !jobId) {
  throw new Error(
    'Usage: bench-skillopt-author-packet <candidate-directory> <skill.md> <packet.json> <job-id> [iteration]',
  )
}
const source = resolve(sourceInput)
const document = validateDocument(JSON.parse(readFileSync(resolve(source, 'ir.json'), 'utf8')))
if (!document.ok || !document.doc) throw new Error(`Source IR is invalid: ${document.error}`)
const iteration = Number(iterationInput)
if (iteration !== 1 && iteration !== 2) throw new Error('Iteration must be 1 or 2.')
const packet = createSkillOptAuthorPacket({
  jobId,
  iteration,
  candidateSkill: readFileSync(resolve(skillInput), 'utf8'),
  plan: parseCompositionPlan(JSON.parse(readFileSync(resolve(source, 'composition.json'), 'utf8'))),
  baseDocument: document.doc,
})
const output = resolve(outputInput)
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, `${JSON.stringify(packet, null, 2)}\n`)
