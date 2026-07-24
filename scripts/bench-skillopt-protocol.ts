import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  buildSkillOptCompositionProtocol,
  optimizerViewOfSkillOptProtocol,
  validateSkillOptCompositionProtocol,
} from '../src/agent/skillopt-protocol'

const root = resolve(import.meta.dirname, '..')
const output = resolve(root, 'output/skillopt-composition-protocol-v1')
const protocol = buildSkillOptCompositionProtocol(root)
const findings = validateSkillOptCompositionProtocol(protocol)
if (findings.length) throw new Error(findings.join(' '))
mkdirSync(resolve(output, 'locked'), { recursive: true })
writeFileSync(resolve(output, 'full-freeze.json'), `${JSON.stringify(protocol, null, 2)}\n`)
writeFileSync(resolve(output, 'optimizer-manifest.json'), `${JSON.stringify(optimizerViewOfSkillOptProtocol(protocol), null, 2)}\n`)
writeFileSync(resolve(output, 'locked/test-manifest.json'), `${JSON.stringify({
  protocolSha256: protocol.protocolSha256,
  releaseCount: 0,
  tasks: protocol.tasks.filter((task) => task.split === 'test'),
}, null, 2)}\n`)
console.log(JSON.stringify({
  protocolId: protocol.protocolId,
  protocolSha256: protocol.protocolSha256,
  train: 4,
  validation: 2,
  lockedTest: 2,
  decisionGradeSubjectGeneralization: false,
}, null, 2))
