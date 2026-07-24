import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import {
  buildBenchCompositionCanaryPlan,
  validateBenchCompositionCanaryPlan,
} from '../src/skills'

const root = resolve(import.meta.dirname, '..')
const outputDirectory = resolve(root, 'output/bench-art-composition-canary-v1')
mkdirSync(outputDirectory, { recursive: true })

const plan = buildBenchCompositionCanaryPlan()
const findings = validateBenchCompositionCanaryPlan(plan)
if (findings.length) throw new Error(findings.join(' '))

writeFileSync(resolve(outputDirectory, 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`)
const candidatesDirectory = resolve(outputDirectory, 'candidates')
const inspectorPath = resolve(root, 'scripts/bench-composition-canary-inspect.ts')
const candidates: unknown[] = []
const missing: string[] = []
for (const cell of plan.cells) {
  const directory = resolve(candidatesDirectory, cell.registerId)
  const required = ['logo.svg', 'ir.json', 'composition.json', 'art-style.json', 'run.json']
  if (!required.every((name) => existsSync(resolve(directory, name)))) {
    missing.push(cell.registerId)
    continue
  }
  const inspected = spawnSync(process.execPath, [
    '--import', 'tsx', inspectorPath,
    `--register=${cell.registerId}`,
    `--candidate-directory=${candidatesDirectory}`,
  ], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (inspected.status !== 0 || !inspected.stdout.trim()) {
    candidates.push({
      cellId: cell.cellId,
      familyId: cell.familyId,
      registerId: cell.registerId,
      accepted: false,
      findings: [`Isolated inspector failed: ${(inspected.stderr || inspected.signal || inspected.status).toString().slice(0, 1_000)}`],
    })
  } else {
    candidates.push(JSON.parse(inspected.stdout))
  }
}
const accepted = candidates.filter((candidate) =>
  typeof candidate === 'object' && candidate != null && (candidate as { accepted?: boolean }).accepted).length
const complete = candidates.length === plan.cells.length && missing.length === 0
const statusName = candidates.length === 0
  ? 'awaiting-explicit-authoring-budget'
  : complete && accepted === plan.cells.length
    ? 'composition-passed-awaiting-independent-review'
    : 'composition-canary-incomplete'
const status = {
  schemaVersion: 1,
  canaryId: plan.canaryId,
  status: statusName,
  externalApiCalls: 0,
  planned: plan.cells.length,
  received: candidates.length,
  accepted,
  missing,
  candidates,
  authority: statusName === 'composition-passed-awaiting-independent-review'
    ? 'All eight cells passed mechanical and semantic intake.'
    : 'Only cells that pass mechanical, exact semantic binding, and the full two-inspection run contract are credited.',
  nextAuthority: statusName === 'composition-passed-awaiting-independent-review'
    ? 'Two independent blinded reviewers judge subject sense, relationship legibility, register signature, and release worthiness.'
    : 'Repair or complete uncredited cells before independent review.',
}
writeFileSync(resolve(outputDirectory, 'intake-report.json'), `${JSON.stringify(status, null, 2)}\n`)
console.log(JSON.stringify({
  status: status.status,
  externalApiCalls: 0,
  planned: status.planned,
  received: status.received,
  accepted: status.accepted,
  missing: status.missing.length,
  outputDirectory,
}, null, 2))
