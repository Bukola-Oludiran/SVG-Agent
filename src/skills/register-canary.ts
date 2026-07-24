import { createHash } from 'node:crypto'
import {
  BENCH_ART_FAMILIES,
  BENCH_ART_REGISTERS,
  BENCH_ART_REGISTER_VERSION,
  commitBenchArtStyle,
  type BenchArtStyleCommitment,
  type BenchAssetRole,
} from './art-families'
import {
  inspectBenchPositiveControlSvg,
  type BenchPositiveControlReport,
} from './positive-controls'

export const BENCH_REGISTER_CANARY_SCHEMA_VERSION = 1 as const
export const BENCH_REGISTER_CANARY_SUBJECT_ID = 'seed-courier-field-station-v1' as const

export interface BenchRegisterCanaryCell {
  schemaVersion: typeof BENCH_REGISTER_CANARY_SCHEMA_VERSION
  cellId: string
  subjectId: typeof BENCH_REGISTER_CANARY_SUBJECT_ID
  familyId: string
  registerId: string
  registerVersion: typeof BENCH_ART_REGISTER_VERSION
  role: BenchAssetRole
  brief: string
  briefSha256: string
  commitment: BenchArtStyleCommitment
  signature: string
  construction: readonly string[]
  critic: readonly string[]
}

export interface BenchRegisterCanaryPlan {
  schemaVersion: typeof BENCH_REGISTER_CANARY_SCHEMA_VERSION
  canaryId: 'bench-art-register-canary-v1'
  subjectId: typeof BENCH_REGISTER_CANARY_SUBJECT_ID
  externalApiCalls: 0
  cells: readonly BenchRegisterCanaryCell[]
  acceptance: {
    requiredCells: 32
    requiredRegistersPerFamily: 4
    mechanicalAcceptanceRate: 1
    uniqueConstructionFingerprintsPerFamily: 4
    humanReviewers: 2
    minimumSignatureLegibility: 4
    maximumGenericity: 2
    minimumReleaseWorthyRate: 0.75
  }
}

export interface BenchRegisterCanaryRunMetadata {
  schemaVersion: 1
  briefSha256: string
  model: string
  authored: number
  rendered: number
  finalized: boolean
}

export interface BenchRegisterCanaryCandidate {
  svg: string
  commitment: BenchArtStyleCommitment
  run: BenchRegisterCanaryRunMetadata
}

export interface BenchRegisterCanaryCandidateReport {
  cellId: string
  familyId: string
  registerId: string
  accepted: boolean
  sourceSha256: string
  constructionSha256: string
  mechanical: BenchPositiveControlReport
  findings: readonly string[]
}

const FAMILY_ROLE: Readonly<Record<string, BenchAssetRole>> = Object.freeze({
  'character-cartoon': 'character',
  'printmaking-ink': 'editorial-illustration',
  'technical-information': 'diagram',
  'mechanical-retrofuture': 'hero-object',
  'historical-ornament': 'hero-object',
  'organic-decorative': 'editorial-illustration',
  'digital-nostalgia': 'editorial-illustration',
  'collage-counterculture': 'editorial-illustration',
})

const FAMILY_FOCUS: Readonly<Record<string, string>> = Object.freeze({
  'character-cartoon': 'Depict the station keeper as the Seed Courier, carrying the seed pod and reading the vane.',
  'printmaking-ink': 'Depict the Seed Courier arriving at the station with the seed pod, vane, and three field markers.',
  'technical-information': 'Explain the station itself, including the seed chamber, directional vane, and three measured field markers.',
  'mechanical-retrofuture': 'Depict the portable station as a plausible working instrument with seed chamber, vane, and three readouts.',
  'historical-ornament': 'Turn the station, seed pod, vane, and three markers into one coherent ceremonial field emblem.',
  'organic-decorative': 'Depict the station integrated with a germinating seed, wind-shaped leaves, and three field markers.',
  'digital-nostalgia': 'Depict the Seed Courier station, seed pod, vane, and three markers as one era-specific digital scene.',
  'collage-counterculture': 'Build a field-report composition from the station, seed pod, vane, route fragment, and three evidence marks.',
})

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function briefFor(familyId: string): string {
  return [
    'Create a square, self-contained SVG illustration of the Seed Courier field station: a compact wind-powered device that catalogs seeds, weather, and migratory routes.',
    FAMILY_FOCUS[familyId],
    'Keep the same subject facts across the study. Do not write the family name, register name, style label, or prompt into the artwork.',
    'The committed register must change composition and construction—not merely palette, typography, texture, or decorative overlay.',
  ].join(' ')
}

export function buildBenchRegisterCanaryPlan(): BenchRegisterCanaryPlan {
  const cells = BENCH_ART_REGISTERS.map((register): BenchRegisterCanaryCell => {
    const role = FAMILY_ROLE[register.familyId]
    if (!role || !register.compatibleRoles.includes(role)) {
      throw new Error(`${register.id} is incompatible with the Phase 4 family role ${role ?? 'missing'}`)
    }
    const brief = briefFor(register.familyId)
    return Object.freeze({
      schemaVersion: BENCH_REGISTER_CANARY_SCHEMA_VERSION,
      cellId: `${BENCH_REGISTER_CANARY_SUBJECT_ID}--${register.id}`,
      subjectId: BENCH_REGISTER_CANARY_SUBJECT_ID,
      familyId: register.familyId,
      registerId: register.id,
      registerVersion: register.version,
      role,
      brief,
      briefSha256: sha256(brief),
      commitment: commitBenchArtStyle({
        prompt: brief,
        role,
        intent: { familyId: register.familyId, registerId: register.id },
      }),
      signature: register.signature,
      construction: Object.freeze([...register.construction]),
      critic: Object.freeze([...register.critic]),
    })
  })
  return Object.freeze({
    schemaVersion: BENCH_REGISTER_CANARY_SCHEMA_VERSION,
    canaryId: 'bench-art-register-canary-v1',
    subjectId: BENCH_REGISTER_CANARY_SUBJECT_ID,
    externalApiCalls: 0,
    cells: Object.freeze(cells),
    acceptance: Object.freeze({
      requiredCells: 32,
      requiredRegistersPerFamily: 4,
      mechanicalAcceptanceRate: 1,
      uniqueConstructionFingerprintsPerFamily: 4,
      humanReviewers: 2,
      minimumSignatureLegibility: 4,
      maximumGenericity: 2,
      minimumReleaseWorthyRate: 0.75,
    }),
  })
}

/** Normalize presentation-only SVG differences while retaining element order and geometry. */
export function benchSvgConstructionDigest(svg: string): string {
  const structural = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\b(?:id|class)=["'][^"']*["']/gi, '')
    .replace(/\b(?:fill|stroke|color|flood-color|stop-color|lighting-color)=["'][^"']*["']/gi, '')
    .replace(/\b(?:opacity|fill-opacity|stroke-opacity)=["'][^"']*["']/gi, '')
    .replace(/<(title|desc)\b[^>]*>[\s\S]*?<\/\1>/gi, '<$1/>')
    .replace(/<text\b[^>]*>[\s\S]*?<\/text>/gi, '<text/>')
    .replace(/\s+/g, ' ')
    .replace(/\s+\/>/g, '/>')
    .trim()
  return sha256(structural)
}

export function inspectBenchRegisterCanaryCandidate(
  cell: BenchRegisterCanaryCell,
  candidate: BenchRegisterCanaryCandidate,
): BenchRegisterCanaryCandidateReport {
  const findings: string[] = []
  if (candidate.commitment.schemaVersion !== cell.commitment.schemaVersion) findings.push('Style commitment schema version does not match the canary contract.')
  if (candidate.commitment.familyId !== cell.familyId || candidate.commitment.registerId !== cell.registerId) {
    findings.push(`Style commitment is ${candidate.commitment.familyId}/${candidate.commitment.registerId}; expected ${cell.familyId}/${cell.registerId}.`)
  }
  if (candidate.commitment.registerVersion !== cell.registerVersion) findings.push('Style commitment register version does not match the canary contract.')
  if (candidate.commitment.selectionSource !== 'register') findings.push('Canary style commitment must be an exact register selection.')
  if (Object.entries(cell.commitment.axes).some(([axis, value]) =>
    candidate.commitment.axes?.[axis as keyof BenchArtStyleCommitment['axes']] !== value)) {
    findings.push('Resolved style axes differ from the immutable canary commitment.')
  }
  if (candidate.run.schemaVersion !== 1) findings.push('Run metadata schema version is unsupported.')
  if (candidate.run.briefSha256 !== cell.briefSha256) findings.push('Run metadata does not match the immutable canary brief.')
  if (!candidate.run.finalized) findings.push('Agent did not finalize the candidate.')
  if (!Number.isInteger(candidate.run.authored) || candidate.run.authored < 2) findings.push('Agent must author and revise at least once.')
  if (!Number.isInteger(candidate.run.rendered) || candidate.run.rendered < 1) findings.push('Agent must render before finalization.')
  if (typeof candidate.run.model !== 'string' || !candidate.run.model.trim()) findings.push('Run metadata is missing the authoring model.')
  const mechanical = inspectBenchPositiveControlSvg(candidate.svg, {
    id: cell.cellId,
    familyId: cell.familyId,
    registerId: cell.registerId,
    minimumPaths: 1,
    cropSafeRegion: [0.28, 0.28, 0.44, 0.44],
  })
  if (!mechanical.accepted) findings.push(...mechanical.findings.filter((item) => item.severity === 'error').map((item) => item.message))
  return Object.freeze({
    cellId: cell.cellId,
    familyId: cell.familyId,
    registerId: cell.registerId,
    accepted: findings.length === 0,
    sourceSha256: sha256(candidate.svg),
    constructionSha256: benchSvgConstructionDigest(candidate.svg),
    mechanical,
    findings: Object.freeze(findings),
  })
}

export function validateBenchRegisterCanaryPlan(plan = buildBenchRegisterCanaryPlan()): readonly string[] {
  const issues: string[] = []
  if (plan.cells.length !== 32) issues.push(`Expected 32 cells; received ${plan.cells.length}.`)
  if (new Set(plan.cells.map((cell) => cell.cellId)).size !== plan.cells.length) issues.push('Canary cell ids are not unique.')
  if (new Set(plan.cells.map((cell) => cell.registerId)).size !== BENCH_ART_REGISTERS.length) issues.push('Canary does not cover every register exactly once.')
  for (const family of BENCH_ART_FAMILIES) {
    const familyCells = plan.cells.filter((cell) => cell.familyId === family.id)
    if (familyCells.length !== 4) issues.push(`${family.id} has ${familyCells.length} cells instead of four.`)
  }
  for (const cell of plan.cells) {
    if (cell.commitment.registerId !== cell.registerId || cell.commitment.familyId !== cell.familyId ||
        cell.commitment.selectionSource !== 'register') {
      issues.push(`${cell.cellId} does not have an exact committed register.`)
    }
    if (cell.commitment.registerVersion !== cell.registerVersion) issues.push(`${cell.cellId} version mismatch.`)
    if (sha256(cell.brief) !== cell.briefSha256) issues.push(`${cell.cellId} brief digest mismatch.`)
  }
  return Object.freeze(issues)
}
