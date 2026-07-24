import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runAgent } from '../src/agent/run'
import { documentToXml } from '../src/ir/xml'
import { optimizeToSourceBudget } from '../src/finalize/optimize'
import {
  BENCH_GENERATED_POSITIVE_CONTROLS,
  buildBenchCompositionCanaryPlan,
  buildBenchRegisterCanaryPlan,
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
  const line = readFileSync(path, 'utf8').split(/\r?\n/).find((candidate) => candidate.trim().startsWith(`${key}=`))
  return line?.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')
}
const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex')

interface SpendTurn {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  promptTokens: number
  standardCostUsd: number
  longContext: boolean
  accountedCostUsd: number
}
interface Attempt {
  registerId: string
  startedAt: string
  completedAt?: string
  status: 'running' | 'accepted-for-intake' | 'incomplete' | 'failed'
  turns: SpendTurn[]
  error?: string
}
interface Ledger {
  schemaVersion: 1
  canaryId: 'bench-art-composition-canary-v1'
  provider: 'xai'
  model: 'grok-4.5'
  authorizedBudgetUsd: number
  authorizationSource: string
  hardStopReserveUsd: number
  accountedCostUsd: number
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
  attempts: Attempt[]
  updatedAt: string
}

const root = resolve(import.meta.dirname, '..')
const outputDirectory = resolve(root, option('output') ?? 'output/bench-art-composition-canary-v1')
const candidatesDirectory = resolve(outputDirectory, 'candidates')
const ledgerPath = resolve(outputDirectory, 'spend-ledger.json')
const budget = positiveNumber('budget')
const reserve = positiveNumber('reserve', 0.1)
const perCellCeiling = positiveNumber('per-cell-ceiling', 0.3)
const envFile = resolve(root, option('env-file') ?? '../ASA_UI_UX/asa/.env')
const key = loadEnvValue(envFile, 'XAI_API_KEY') ?? loadEnvValue(envFile, 'GROK_API_KEY')
if (!key) throw new Error(`No XAI_API_KEY or GROK_API_KEY found in ${envFile}`)
process.env.XAI_API_KEY = key
process.env.LLM_BACKEND = 'xai'
process.env.PI_PROVIDER = 'xai'
process.env.PI_MODEL = 'grok-4.5'
process.env.PI_BASE_URL = 'https://api.x.ai/v1'
process.env.PI_API = 'openai-completions'
process.env.PI_VISION = '1'

mkdirSync(candidatesDirectory, { recursive: true })
const ledger: Ledger = existsSync(ledgerPath)
  ? JSON.parse(readFileSync(ledgerPath, 'utf8'))
  : {
      schemaVersion: 1,
      canaryId: 'bench-art-composition-canary-v1',
      provider: 'xai',
      model: 'grok-4.5',
      authorizedBudgetUsd: budget,
      authorizationSource: 'Unspent balance of the user-approved $4 Grok tranche',
      hardStopReserveUsd: reserve,
      accountedCostUsd: 0,
      tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      attempts: [],
      updatedAt: new Date().toISOString(),
    }
if (ledger.authorizedBudgetUsd !== budget) throw new Error(`Existing ledger authorizes $${ledger.authorizedBudgetUsd}; refusing requested $${budget}`)
const persist = (): void => {
  ledger.updatedAt = new Date().toISOString()
  writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`)
}
const collageAssets = (): readonly GovernedRasterAsset[] => {
  const source = BENCH_GENERATED_POSITIVE_CONTROLS.find((control) => control.spec.registerId === 'scrapbook')
  const asset = source?.build().rasterAssets?.[0]
  if (!asset) throw new Error('Owned collage raster slot is unavailable')
  return [asset]
}

const plan = buildBenchCompositionCanaryPlan()
const registerPlan = buildBenchRegisterCanaryPlan()
const attempted: string[] = []
const isCompleted = (registerId: string): boolean => {
  const path = resolve(candidatesDirectory, registerId, 'run.json')
  if (!existsSync(path)) return false
  try {
    const run = JSON.parse(readFileSync(path, 'utf8'))
    return run.finalized === true && run.compositionApproved === true &&
      run.authored >= 2 && run.rendered >= 2 && run.compositionInspections >= 2
  } catch {
    return false
  }
}
for (const cell of plan.cells) {
  const directory = resolve(candidatesDirectory, cell.registerId)
  if (isCompleted(cell.registerId)) continue
  const remaining = budget - ledger.accountedCostUsd
  if (remaining - reserve < 0.08) break
  const attempt: Attempt = { registerId: cell.registerId, startedAt: new Date().toISOString(), status: 'running', turns: [] }
  ledger.attempts.push(attempt)
  attempted.push(cell.registerId)
  persist()
  mkdirSync(directory, { recursive: true })
  const source = registerPlan.cells.find((candidate) => candidate.registerId === cell.registerId)!
  const cellCeiling = Math.min(perCellCeiling, remaining - reserve)
  console.error(`\n[${attempted.length}/${plan.cells.length}] ${cell.familyId}/${cell.registerId}; remaining $${remaining.toFixed(4)}, ceiling $${cellCeiling.toFixed(4)}`)
  try {
    const result = await runAgent(cell.brief, {
      mode: 'illustration',
      artStyle: { familyId: cell.familyId as never, registerId: cell.registerId },
      assetRole: source.role,
      rasterAssets: cell.familyId === 'collage-counterculture' ? collageAssets() : undefined,
      maxCostUsd: cellCeiling,
      maxPromptTokens: 150000,
      maxAuthorOperations: 3,
      maxRenders: 3,
      onEvent: (event) => {
        if (event.type === 'tool_execution_start') console.error(`· ${event.toolName}`)
      },
      onUsage: (delta) => {
        const promptTokens = delta.input + delta.cacheRead + delta.cacheWrite
        const longContext = promptTokens > 200000
        const standardCostUsd = delta.cost.total
        const accountedCostUsd = standardCostUsd * (longContext ? 2 : 1)
        attempt.turns.push({
          input: delta.input, output: delta.output, cacheRead: delta.cacheRead, cacheWrite: delta.cacheWrite,
          promptTokens, standardCostUsd, longContext, accountedCostUsd,
        })
        ledger.tokens.input += delta.input
        ledger.tokens.output += delta.output
        ledger.tokens.cacheRead += delta.cacheRead
        ledger.tokens.cacheWrite += delta.cacheWrite
        ledger.accountedCostUsd += accountedCostUsd
        persist()
        console.error(`· usage $${accountedCostUsd.toFixed(4)}; tranche total $${ledger.accountedCostUsd.toFixed(4)}`)
      },
    })
    attempt.completedAt = new Date().toISOString()
    attempt.status = result.svg && result.ir && result.artStyle && result.compositionPlan &&
      result.compositionApproved && result.compositionInspections >= 2 &&
      result.authored >= 2 && result.rendered >= 2 && result.finalized
      ? 'accepted-for-intake' : 'incomplete'
    if (result.svg) writeFileSync(resolve(directory, 'logo.svg'), optimizeToSourceBudget(result.svg, 256_000))
    if (result.ir) {
      writeFileSync(resolve(directory, 'ir.json'), `${JSON.stringify(result.ir, null, 2)}\n`)
      writeFileSync(resolve(directory, 'design.xml'), documentToXml(result.ir))
    }
    if (result.artStyle) writeFileSync(resolve(directory, 'art-style.json'), `${JSON.stringify(result.artStyle, null, 2)}\n`)
    if (result.compositionPlan) writeFileSync(resolve(directory, 'composition.json'), `${JSON.stringify(result.compositionPlan, null, 2)}\n`)
    writeFileSync(resolve(directory, 'run.json'), `${JSON.stringify({
      schemaVersion: 2,
      briefSha256: sha256(cell.brief),
      model: result.model,
      authored: result.authored,
      rendered: result.rendered,
      finalized: result.finalized,
      compositionInspections: result.compositionInspections,
      compositionApproved: result.compositionApproved,
      budgetAborted: result.budgetAborted,
      usage: result.usage,
    }, null, 2)}\n`)
  } catch (error) {
    attempt.completedAt = new Date().toISOString()
    attempt.status = 'failed'
    attempt.error = error instanceof Error ? error.message : String(error)
    console.error(`× ${attempt.error}`)
  }
  persist()
}

console.log(JSON.stringify({
  provider: ledger.provider,
  model: ledger.model,
  authorizedBudgetUsd: budget,
  accountedCostUsd: Number(ledger.accountedCostUsd.toFixed(6)),
  remainingAuthorizedUsd: Number((budget - ledger.accountedCostUsd).toFixed(6)),
  attempted,
  completed: plan.cells.filter((cell) => isCompleted(cell.registerId)).length,
  ledgerPath,
}, null, 2))
