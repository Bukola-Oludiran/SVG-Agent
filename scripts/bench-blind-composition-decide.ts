import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  BlindCompositionAdjudicationSchema,
  BlindVisualReportSchema,
  buildBlindRepairDirective,
  decideBlindComposition,
} from '../src/agent/blind-composition'
import { parseCompositionPlan } from '../src/agent/composition'

function requiredOption(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
  if (!value) throw new Error(`--${name} is required`)
  return value
}

const plan = parseCompositionPlan(JSON.parse(readFileSync(resolve(requiredOption('plan')), 'utf8')))
const report = BlindVisualReportSchema.parse(
  JSON.parse(readFileSync(resolve(requiredOption('blind-report')), 'utf8')),
)
const adjudication = BlindCompositionAdjudicationSchema.parse(
  JSON.parse(readFileSync(resolve(requiredOption('adjudication')), 'utf8')),
)
const outputDirectory = resolve(requiredOption('output-directory'))
mkdirSync(outputDirectory, { recursive: true })

const decision = decideBlindComposition(plan, report, adjudication)
writeFileSync(resolve(outputDirectory, `${decision.evidenceId}-decision.json`), `${JSON.stringify(decision, null, 2)}\n`)
if (!decision.accepted) {
  const directive = buildBlindRepairDirective(plan, decision)
  writeFileSync(resolve(outputDirectory, `${decision.evidenceId}-repair.json`), `${JSON.stringify(directive, null, 2)}\n`)
}

console.log(JSON.stringify({
  evidenceId: decision.evidenceId,
  accepted: decision.accepted,
  findings: decision.findings.length,
  repairDirectiveWritten: !decision.accepted,
}, null, 2))
