import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  buildBenchCompositionCanaryPlan,
  inspectBenchPositiveControlSvg,
} from '../src/skills'
import {
  inspectSemanticComposition,
  parseCompositionPlan,
} from '../src/agent/composition'

function requiredOption(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
  if (!value) throw new Error(`--${name} is required`)
  return value
}

const registerId = requiredOption('register')
const candidatesDirectory = resolve(requiredOption('candidate-directory'))
const cell = buildBenchCompositionCanaryPlan().cells.find((candidate) => candidate.registerId === registerId)
if (!cell) throw new Error(`Unknown composition canary register "${registerId}"`)
const directory = resolve(candidatesDirectory, registerId)
const svg = readFileSync(resolve(directory, 'logo.svg'), 'utf8')
const doc = JSON.parse(readFileSync(resolve(directory, 'ir.json'), 'utf8'))
const style = JSON.parse(readFileSync(resolve(directory, 'art-style.json'), 'utf8'))
const run = JSON.parse(readFileSync(resolve(directory, 'run.json'), 'utf8'))
const plan = parseCompositionPlan(JSON.parse(readFileSync(resolve(directory, 'composition.json'), 'utf8')))
const findings: string[] = []
if (style.familyId !== cell.familyId || style.registerId !== cell.registerId) findings.push('Style commitment does not match the immutable cell.')
if (plan.registerId !== cell.registerId) findings.push('Composition plan register does not match the immutable cell.')
if (run.briefSha256 !== createHash('sha256').update(cell.brief).digest('hex')) findings.push('Run brief digest does not match the immutable cell.')
if (run.finalized !== true || run.compositionApproved !== true) findings.push('Run did not finalize with composition approval.')
if (run.authored < 2 || run.rendered < 2 || run.compositionInspections < 2) findings.push('Run lacks two mutations, renders, or composition inspections.')
if (new Set(plan.relationships.map((relationship) => relationship.type)).size < 2) {
  findings.push('Composition plan must use at least two distinct relationship types.')
}
const semantic = inspectSemanticComposition(plan, doc)
findings.push(...semantic.findings)
const mechanical = inspectBenchPositiveControlSvg(svg, {
  id: cell.cellId,
  familyId: cell.familyId,
  registerId: cell.registerId,
  minimumPaths: 1,
  cropSafeRegion: [0.28, 0.28, 0.44, 0.44],
})
findings.push(...mechanical.findings.filter((finding) => finding.severity === 'error').map((finding) => finding.message))
process.stdout.write(JSON.stringify({
  cellId: cell.cellId,
  familyId: cell.familyId,
  registerId: cell.registerId,
  accepted: findings.length === 0,
  findings,
  semantic,
  mechanical,
  run: {
    authored: run.authored,
    rendered: run.rendered,
    compositionInspections: run.compositionInspections,
    compositionApproved: run.compositionApproved,
    finalized: run.finalized,
  },
}))
