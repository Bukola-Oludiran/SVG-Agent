import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileToSvg } from '../src/compile/resolve'
import { rasterize } from '../src/raster/rasterize'
import {
  BENCH_ENGINE_CAPABILITIES,
  BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION,
  auditBenchRegisterReadiness,
  validateBenchEngineCapabilityContract,
} from '../src/skills/engine-capabilities'
import {
  BENCH_POSITIVE_CONTROLS,
  BENCH_POSITIVE_CONTROL_TARGETS,
  inspectBenchPositiveControlSvg,
  projectBenchPositiveControlSvg,
} from '../src/skills/positive-controls'
import { BENCH_GENERATED_POSITIVE_CONTROLS } from '../src/skills/positive-control-documents'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const positiveControlOutput = resolve(root, 'output/bench-art-families-v1/positive-controls')
const issues = validateBenchEngineCapabilityContract()
if (issues.length > 0) throw new Error(`Invalid Bench engine capability contract:\n${issues.join('\n')}`)

const registers = auditBenchRegisterReadiness()
function writeControlEvidence(id: string, svg: string): void {
  mkdirSync(positiveControlOutput, { recursive: true })
  writeFileSync(resolve(positiveControlOutput, `${id}.svg`), svg)
  writeFileSync(resolve(positiveControlOutput, `${id}.png`), rasterize(svg, { width: 512 }))
  for (const target of BENCH_POSITIVE_CONTROL_TARGETS) {
    const projected = projectBenchPositiveControlSvg(svg, target)
    writeFileSync(resolve(positiveControlOutput, `${id}--${target.id}.svg`), projected)
    writeFileSync(resolve(positiveControlOutput, `${id}--${target.id}.png`), rasterize(projected, { width: target.width }))
  }
}

const controls = BENCH_POSITIVE_CONTROLS.map((spec) => {
  if (!spec.relativeSvgPath) throw new Error(`File-backed positive control ${spec.id} has no relativeSvgPath.`)
  const svg = readFileSync(resolve(root, spec.relativeSvgPath), 'utf8')
  writeControlEvidence(spec.id, svg)
  return inspectBenchPositiveControlSvg(svg, spec)
})
for (const control of BENCH_GENERATED_POSITIVE_CONTROLS) {
  const first = compileToSvg(control.build())
  const second = compileToSvg(control.build())
  if (first.warnings.length > 0 || second.warnings.length > 0) {
    throw new Error(`Positive control ${control.spec.id} compiled with warnings:\n${[...first.warnings, ...second.warnings].join('\n')}`)
  }
  if (first.svg !== second.svg) throw new Error(`Positive control ${control.spec.id} is not source deterministic.`)
  writeControlEvidence(control.spec.id, first.svg)
  controls.push(inspectBenchPositiveControlSvg(first.svg, control.spec))
}
const report = {
  schemaVersion: BENCH_ENGINE_CAPABILITY_SCHEMA_VERSION,
  generatedBy: 'npm run bench:art-audit',
  capabilities: BENCH_ENGINE_CAPABILITIES,
  summary: {
    registers: registers.length,
    ready: registers.filter((item) => item.ready).length,
    blocked: registers.filter((item) => !item.ready).length,
    acceptedPositiveControls: controls.filter((item) => item.accepted).length,
    positiveControls: controls.length,
  },
  registers,
  positiveControls: controls,
}

const outputPath = resolve(root, 'output/bench-art-families-v1/capability-audit.json')
mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`)
console.log(`Bench capability audit: ${report.summary.ready}/${report.summary.registers} registers ready; ${report.summary.blocked} blocked.`)
console.log(`Positive controls: ${report.summary.acceptedPositiveControls}/${report.summary.positiveControls} accepted.`)
console.log(outputPath)
if (controls.some((control) => !control.accepted)) process.exitCode = 1
