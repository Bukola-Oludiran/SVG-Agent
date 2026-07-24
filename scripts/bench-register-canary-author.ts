import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runAgent } from '../src/agent/run'
import { documentToXml } from '../src/ir/xml'
import { optimizeToSourceBudget } from '../src/finalize/optimize'
import {
  BENCH_GENERATED_POSITIVE_CONTROLS,
  buildBenchRegisterCanaryPlan,
  type BenchRegisterCanaryCell,
} from '../src/skills'
import type { GovernedRasterAsset } from '../src/ir/types'

function option(name: string): string | undefined {
  const prefix = `--${name}=`
  return process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
}

function positiveNumber(name: string, fallback?: number): number {
  const raw = option(name)
  if (raw === undefined && fallback !== undefined) return fallback
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} must be a positive number`)
  return value
}

function loadEnvValue(path: string, key: string): string | undefined {
  const line = readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .find((candidate) => candidate.trim().startsWith(`${key}=`))
  if (!line) return undefined
  return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

interface TurnSpend {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  promptTokens: number
  standardCostUsd: number
  longContext: boolean
  accountedCostUsd: number
}

interface AuthorAttempt {
  registerId: string
  cellId: string
  startedAt: string
  completedAt?: string
  status: 'running' | 'accepted-for-intake' | 'incomplete' | 'failed'
  model?: string
  authored?: number
  rendered?: number
  finalized?: boolean
  budgetAborted?: boolean
  turns: TurnSpend[]
  error?: string
}

interface SpendLedger {
  schemaVersion: 1
  canaryId: 'bench-art-register-canary-v1'
  provider: 'xai'
  model: 'grok-4.5'
  authorizedBudgetUsd: number
  accounting: 'token-exact-standard-rate-with-automatic-2x-long-context-adjustment'
  standardRatesPerMillion: { input: 2; cachedInput: 0.3; output: 6 }
  longContextThresholdTokens: 200000
  hardStopReserveUsd: number
  standardCostUsd: number
  accountedCostUsd: number
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
  attempts: AuthorAttempt[]
  updatedAt: string
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDirectory = resolve(root, option('output') ?? 'output/bench-art-register-canary-v1')
const candidateDirectory = resolve(outputDirectory, 'candidates')
const ledgerPath = resolve(outputDirectory, 'register-spend-ledger.json')
const budget = positiveNumber('budget')
const maxCells = Math.floor(positiveNumber('max-cells', 1))
const hardStopReserveUsd = positiveNumber('reserve', 0.35)
const perCellCeilingUsd = positiveNumber('per-cell-ceiling', 0.45)
const minimumCellBudgetUsd = positiveNumber('minimum-cell-budget', 0.08)
const envFile = resolve(root, option('env-file') ?? '../ASA_UI_UX/asa/.env')
if (!existsSync(envFile)) throw new Error(`xAI environment file does not exist: ${envFile}`)
const xaiKey = loadEnvValue(envFile, 'XAI_API_KEY') ?? loadEnvValue(envFile, 'GROK_API_KEY')
if (!xaiKey) throw new Error(`No XAI_API_KEY or GROK_API_KEY found in ${envFile}`)

process.env.XAI_API_KEY = xaiKey
process.env.LLM_BACKEND = 'xai'
process.env.PI_PROVIDER = 'xai'
process.env.PI_MODEL = 'grok-4.5'
process.env.PI_BASE_URL = 'https://api.x.ai/v1'
process.env.PI_API = 'openai-completions'
process.env.PI_VISION = '1'

mkdirSync(candidateDirectory, { recursive: true })
const ledger: SpendLedger = existsSync(ledgerPath)
  ? JSON.parse(readFileSync(ledgerPath, 'utf8'))
  : {
      schemaVersion: 1,
      canaryId: 'bench-art-register-canary-v1',
      provider: 'xai',
      model: 'grok-4.5',
      authorizedBudgetUsd: budget,
      accounting: 'token-exact-standard-rate-with-automatic-2x-long-context-adjustment',
      standardRatesPerMillion: { input: 2, cachedInput: 0.3, output: 6 },
      longContextThresholdTokens: 200000,
      hardStopReserveUsd,
      standardCostUsd: 0,
      accountedCostUsd: 0,
      tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      attempts: [],
      updatedAt: new Date().toISOString(),
    }
if (ledger.authorizedBudgetUsd !== budget) {
  throw new Error(`Existing ledger authorizes $${ledger.authorizedBudgetUsd}; refusing requested $${budget}`)
}

function persistLedger(): void {
  ledger.updatedAt = new Date().toISOString()
  writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`)
}

function roundRobinCells(cells: readonly BenchRegisterCanaryCell[]): BenchRegisterCanaryCell[] {
  const families = [...new Set(cells.map((cell) => cell.familyId))]
  const ordered: BenchRegisterCanaryCell[] = []
  for (let registerIndex = 0; registerIndex < 4; registerIndex++) {
    for (const familyId of families) {
      const familyCells = cells.filter((cell) => cell.familyId === familyId)
      if (familyCells[registerIndex]) ordered.push(familyCells[registerIndex]!)
    }
  }
  return ordered
}

function collageRasterAssets(cell: BenchRegisterCanaryCell): readonly GovernedRasterAsset[] | undefined {
  if (cell.familyId !== 'collage-counterculture') return undefined
  const source = BENCH_GENERATED_POSITIVE_CONTROLS.find((control) => control.spec.registerId === 'scrapbook')
  const asset = source?.build().rasterAssets?.[0]
  if (!asset) throw new Error('The owned Bench collage source slot is unavailable')
  return [asset]
}

const plan = buildBenchRegisterCanaryPlan()
const completed = new Set(plan.cells
  .filter((cell) => ['logo.svg', 'art-style.json', 'run.json'].every((name) =>
    existsSync(resolve(candidateDirectory, cell.registerId, name))))
  .map((cell) => cell.registerId))
const attemptedThisInvocation: string[] = []

for (const cell of roundRobinCells(plan.cells)) {
  if (attemptedThisInvocation.length >= maxCells) break
  if (completed.has(cell.registerId)) continue
  const remaining = budget - ledger.accountedCostUsd
  if (remaining <= hardStopReserveUsd) break
  if (Math.min(perCellCeilingUsd, remaining - hardStopReserveUsd) < minimumCellBudgetUsd) break

  const attempt: AuthorAttempt = {
    registerId: cell.registerId,
    cellId: cell.cellId,
    startedAt: new Date().toISOString(),
    status: 'running',
    turns: [],
  }
  ledger.attempts.push(attempt)
  attemptedThisInvocation.push(cell.registerId)
  persistLedger()

  const directory = resolve(candidateDirectory, cell.registerId)
  mkdirSync(directory, { recursive: true })
  const cellCeiling = Math.min(perCellCeilingUsd, remaining - hardStopReserveUsd)
  console.error(`\n[${attemptedThisInvocation.length}/${maxCells}] ${cell.familyId}/${cell.registerId}; remaining $${remaining.toFixed(4)}, cell ceiling $${cellCeiling.toFixed(4)}`)

  try {
    const result = await runAgent(cell.brief, {
      mode: 'illustration',
      artStyle: { familyId: cell.familyId as never, registerId: cell.registerId },
      assetRole: cell.role,
      rasterAssets: collageRasterAssets(cell),
      maxCostUsd: cellCeiling,
      maxPromptTokens: 150000,
      maxAuthorOperations: 2,
      maxRenders: 2,
      onEvent: (event) => {
        if (event.type === 'tool_execution_start') console.error(`· ${event.toolName}`)
      },
      onUsage: (delta) => {
        const promptTokens = delta.input + delta.cacheRead + delta.cacheWrite
        const longContext = promptTokens > ledger.longContextThresholdTokens
        const standardCostUsd = delta.cost.total
        const accountedCostUsd = standardCostUsd * (longContext ? 2 : 1)
        attempt.turns.push({
          input: delta.input,
          output: delta.output,
          cacheRead: delta.cacheRead,
          cacheWrite: delta.cacheWrite,
          promptTokens,
          standardCostUsd,
          longContext,
          accountedCostUsd,
        })
        ledger.tokens.input += delta.input
        ledger.tokens.output += delta.output
        ledger.tokens.cacheRead += delta.cacheRead
        ledger.tokens.cacheWrite += delta.cacheWrite
        ledger.standardCostUsd += standardCostUsd
        ledger.accountedCostUsd += accountedCostUsd
        persistLedger()
        console.error(`· usage $${standardCostUsd.toFixed(4)}; accounted total $${ledger.accountedCostUsd.toFixed(4)}`)
      },
    })

    attempt.completedAt = new Date().toISOString()
    attempt.model = result.model
    attempt.authored = result.authored
    attempt.rendered = result.rendered
    attempt.finalized = result.finalized
    attempt.budgetAborted = result.budgetAborted
    attempt.status = result.svg && result.artStyle && result.compositionPlan &&
      result.compositionApproved && result.compositionInspections >= 1 &&
      result.authored >= 2 && result.rendered >= 1 && result.finalized
      ? 'accepted-for-intake'
      : 'incomplete'

    if (result.svg) {
      writeFileSync(resolve(directory, 'logo.svg'), optimizeToSourceBudget(result.svg, 256_000))
    }
    if (result.ir) {
      writeFileSync(resolve(directory, 'ir.json'), `${JSON.stringify(result.ir, null, 2)}\n`)
      writeFileSync(resolve(directory, 'design.xml'), documentToXml(result.ir))
    }
    if (result.artStyle) writeFileSync(resolve(directory, 'art-style.json'), `${JSON.stringify(result.artStyle, null, 2)}\n`)
    if (result.compositionPlan) {
      writeFileSync(resolve(directory, 'composition.json'), `${JSON.stringify(result.compositionPlan, null, 2)}\n`)
    }
    writeFileSync(resolve(directory, 'run.json'), `${JSON.stringify({
      schemaVersion: 1,
      briefSha256: sha256(cell.brief),
      model: result.model,
      authored: result.authored,
      rendered: result.rendered,
      finalized: result.finalized,
      budgetAborted: result.budgetAborted,
      compositionInspections: result.compositionInspections,
      compositionApproved: result.compositionApproved,
      usage: result.usage,
    }, null, 2)}\n`)
  } catch (error) {
    attempt.completedAt = new Date().toISOString()
    attempt.status = 'failed'
    attempt.error = error instanceof Error ? error.message : String(error)
    console.error(`× ${attempt.error}`)
  }
  persistLedger()
}

const summary = {
  provider: ledger.provider,
  model: ledger.model,
  authorizedBudgetUsd: ledger.authorizedBudgetUsd,
  standardCostUsd: Number(ledger.standardCostUsd.toFixed(6)),
  accountedCostUsd: Number(ledger.accountedCostUsd.toFixed(6)),
  remainingAuthorizedUsd: Number((budget - ledger.accountedCostUsd).toFixed(6)),
  attemptedThisInvocation,
  completedCandidateDirectories: plan.cells.filter((cell) =>
    ['logo.svg', 'art-style.json', 'run.json'].every((name) =>
      existsSync(resolve(candidateDirectory, cell.registerId, name)))).length,
  ledgerPath,
}
console.log(JSON.stringify(summary, null, 2))
