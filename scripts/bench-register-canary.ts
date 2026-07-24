import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildBenchRegisterCanaryPlan,
  validateBenchRegisterCanaryPlan,
  type BenchRegisterCanaryCandidateReport,
} from '../src/skills/register-canary'

function option(name: string): string | undefined {
  const prefix = `--${name}=`
  return process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDirectory = resolve(root, option('output') ?? 'output/bench-art-register-canary-v1')
const candidateDirectory = resolve(root, option('input') ?? 'output/bench-art-register-canary-v1/candidates')
const plan = buildBenchRegisterCanaryPlan()
const planIssues = validateBenchRegisterCanaryPlan(plan)
if (planIssues.length > 0) throw new Error(`Invalid Bench register canary plan:\n${planIssues.join('\n')}`)

mkdirSync(outputDirectory, { recursive: true })
mkdirSync(resolve(outputDirectory, 'prompts'), { recursive: true })
writeFileSync(resolve(outputDirectory, 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`)
for (const cell of plan.cells) {
  const prompt = [
    `Cell: ${cell.cellId}`,
    `Family: ${cell.familyId}`,
    `Register: ${cell.registerId}@${cell.registerVersion}`,
    `Role: ${cell.role}`,
    `Brief SHA-256: ${cell.briefSha256}`,
    '',
    cell.brief,
    '',
    `Signature evidence required: ${cell.signature}`,
    ...cell.construction.map((item) => `- ${item}`),
    '',
    'The output is not accepted unless run.json proves at least two author operations, one render, and finalization.',
  ].join('\n')
  writeFileSync(resolve(outputDirectory, 'prompts', `${cell.registerId}.txt`), `${prompt}\n`)
}

const reports: BenchRegisterCanaryCandidateReport[] = []
const missing: string[] = []
const inspectorPath = resolve(root, 'scripts/bench-register-canary-inspect.ts')
for (const cell of plan.cells) {
  const directory = resolve(candidateDirectory, cell.registerId)
  const svgPath = resolve(directory, 'logo.svg')
  const stylePath = resolve(directory, 'art-style.json')
  const runPath = resolve(directory, 'run.json')
  if (![svgPath, stylePath, runPath].every(existsSync)) {
    missing.push(cell.registerId)
    continue
  }
  try {
    const inspected = spawnSync(process.execPath, [
      '--import',
      'tsx',
      inspectorPath,
      `--register=${cell.registerId}`,
      `--candidate-directory=${candidateDirectory}`,
    ], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    })
    if (inspected.status !== 0 || !inspected.stdout.trim()) {
      const detail = (inspected.stderr || `inspector exited ${inspected.status ?? inspected.signal ?? 'without output'}`)
        .trim()
        .slice(0, 1_000)
      throw new Error(`Isolated raster inspector failed: ${detail}`)
    }
    reports.push(JSON.parse(inspected.stdout) as BenchRegisterCanaryCandidateReport)
  } catch (error) {
    reports.push({
      cellId: cell.cellId,
      familyId: cell.familyId,
      registerId: cell.registerId,
      accepted: false,
      sourceSha256: '',
      constructionSha256: '',
      mechanical: {
        schemaVersion: 2,
        controlId: cell.cellId,
        familyId: cell.familyId,
        registerId: cell.registerId,
        accepted: false,
        svg: { sha256: '', bytes: 0, width: 0, height: 0, viewBox: [0, 0, 0, 0], elements: 0, paths: 0, groups: 0, filters: 0, gradients: 0, liveText: 0 },
        rasters: [],
        projections: [],
        findings: [{ severity: 'error', code: 'candidate-read-failure', message: error instanceof Error ? error.message : String(error) }],
      },
      findings: [error instanceof Error ? error.message : String(error)],
    })
  }
}

const families = plan.cells
  .map((cell) => cell.familyId)
  .filter((familyId, index, all) => all.indexOf(familyId) === index)
  .map((familyId) => {
    const familyReports = reports.filter((report) => report.familyId === familyId)
    const accepted = familyReports.filter((report) => report.accepted)
    const fingerprints = new Set(accepted.map((report) => report.constructionSha256))
    return {
      familyId,
      candidateCount: familyReports.length,
      acceptedCount: accepted.length,
      uniqueConstructionFingerprints: fingerprints.size,
      mechanicalReady: accepted.length === 4 && fingerprints.size === 4,
    }
  })

const complete = reports.length === plan.acceptance.requiredCells && missing.length === 0
const mechanicalPassed = complete && reports.every((report) => report.accepted) && families.every((family) => family.mechanicalReady)
const status = reports.length === 0
  ? 'awaiting-authoring-budget'
  : !complete
    ? 'incomplete-candidate-intake'
    : mechanicalPassed
      ? 'mechanical-passed-awaiting-independent-review'
      : 'mechanical-failed'

const intake = {
  schemaVersion: 1,
  canaryId: plan.canaryId,
  status,
  authority: 'provider-free-plan-and-candidate-inspection',
  externalApiCalls: 0,
  candidateDirectory,
  summary: {
    planned: plan.cells.length,
    received: reports.length,
    missing: missing.length,
    accepted: reports.filter((report) => report.accepted).length,
    mechanicallyReadyFamilies: families.filter((family) => family.mechanicalReady).length,
  },
  missingRegisters: missing,
  families,
  candidates: reports,
  nextAuthority: mechanicalPassed
    ? 'Two independent blinded reviewers must label the complete 32-register evidence packet.'
    : reports.length === 0
      ? 'An explicitly budgeted provider run must author the 32 exact-register candidates; deterministic fixtures cannot grant visual authority.'
      : 'Complete or repair candidate authoring before any blinded review.',
}
writeFileSync(resolve(outputDirectory, 'intake-report.json'), `${JSON.stringify(intake, null, 2)}\n`)
console.log(JSON.stringify({
  status,
  externalApiCalls: 0,
  planned: intake.summary.planned,
  received: intake.summary.received,
  accepted: intake.summary.accepted,
  outputDirectory,
}, null, 2))
