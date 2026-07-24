import { createHash, randomBytes } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { rasterize } from '../raster/rasterize'
import {
  BLIND_COMPOSITION_SCHEMA_VERSION,
  BlindCompositionAdjudicationSchema,
  BlindCompositionEvidenceSchema,
  BlindVisualReportSchema,
  DEFAULT_BLIND_COMPOSITION_THRESHOLDS,
  blindVisualReportSha256,
  canonicalBlindVisualReportSha256,
  canonicalCompositionPlanSha256,
  buildBlindRepairDirective,
  compileBlindAdjudicatorPrompt,
  compileBlindViewerPrompt,
  decideBlindComposition,
} from './blind-composition'
import {
  compositionPlanSha256,
  inspectSemanticComposition,
  parseCompositionPlan,
} from './composition'

export const SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION = 2 as const
export const SKILLOPT_SUBAGENT_JOB_STATES = [
  'awaiting-author',
  'awaiting-viewer',
  'awaiting-adjudicator',
  'complete',
] as const

export const SkillOptSubagentJobStateSchema = z.object({
  schemaVersion: z.literal(SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION),
  jobId: z.string().regex(/^job-[a-f0-9]{16}$/),
  state: z.enum(SKILLOPT_SUBAGENT_JOB_STATES),
  evidenceId: z.string().regex(/^blind-(?:[a-f0-9]{16}|[a-f0-9]{32})$/).optional(),
  liveRollout: z.literal(true),
  authority: z.literal('quarantined-evidence-only'),
}).strict()

export type SkillOptSubagentJobState = z.infer<typeof SkillOptSubagentJobStateSchema>

function sha(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex')
}

function json(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function statePath(jobDirectory: string): string {
  return resolve(jobDirectory, 'state.json')
}

function readState(jobDirectory: string): SkillOptSubagentJobState {
  return SkillOptSubagentJobStateSchema.parse(json(statePath(jobDirectory)))
}

function writeState(jobDirectory: string, value: SkillOptSubagentJobState): void {
  writeFileSync(statePath(jobDirectory), `${JSON.stringify(SkillOptSubagentJobStateSchema.parse(value), null, 2)}\n`)
}

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const data = Buffer.from(bytes)
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

function validateLiveEvidenceLinkage(jobDirectory: string, evidenceId: string): void {
  const privateDirectory = resolve(jobDirectory, 'private')
  const linkage = json(resolve(privateDirectory, 'live-evidence-linkage.json')) as {
    evidenceId: string
    manifestSha256: string
    images: { filename: string; sha256: string }[]
  }
  if (linkage.evidenceId !== evidenceId) throw new Error('Private evidence linkage id does not match the live job.')
  const reviewDirectory = resolve(jobDirectory, 'review', evidenceId)
  const manifestText = readFileSync(resolve(reviewDirectory, 'evidence.json'), 'utf8')
  if (sha(manifestText) !== linkage.manifestSha256) throw new Error('Anonymous evidence manifest changed after capture.')
  for (const image of linkage.images) {
    if (sha(readFileSync(resolve(reviewDirectory, image.filename))) !== image.sha256) {
      throw new Error(`Anonymous evidence image ${image.filename} changed after capture.`)
    }
  }
}

export interface CreateSkillOptSubagentJobInput {
  jobDirectory: string
  sourceCandidateDirectory: string
  skillPath: string
  taskId: string
  taskDescription: string
}

export function createSkillOptSubagentJob(input: CreateSkillOptSubagentJobInput): SkillOptSubagentJobState {
  const jobDirectory = resolve(input.jobDirectory)
  if (existsSync(statePath(jobDirectory))) throw new Error('SkillOpt subagent job already exists.')
  const source = resolve(input.sourceCandidateDirectory)
  const required = ['composition.json', 'art-style.json', 'design.xml', 'ir.json', 'logo.svg']
  for (const name of required) {
    if (!existsSync(resolve(source, name))) throw new Error(`Source candidate is missing ${name}.`)
  }
  const skill = readFileSync(resolve(input.skillPath), 'utf8')
  const plan = parseCompositionPlan(json(resolve(source, 'composition.json')))
  const jobId = `job-${randomBytes(8).toString('hex')}`
  const privateDirectory = resolve(jobDirectory, 'private')
  const authorDirectory = resolve(privateDirectory, 'author-workspace')
  mkdirSync(privateDirectory, { recursive: true })
  cpSync(source, authorDirectory, { recursive: true })
  writeFileSync(resolve(privateDirectory, 'candidate-skill.md'), skill)
  writeFileSync(resolve(privateDirectory, 'pinned-plan.json'), `${JSON.stringify(plan, null, 2)}\n`)
  writeFileSync(resolve(privateDirectory, 'linkage.json'), `${JSON.stringify({
    schemaVersion: SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION,
    jobId,
    taskId: input.taskId,
    taskDescription: input.taskDescription,
    skillSha256: sha(skill),
    planSha256: compositionPlanSha256(plan),
    canonicalPlanSha256: canonicalCompositionPlanSha256(plan),
    sourceSvgSha256: sha(readFileSync(resolve(source, 'logo.svg'))),
    sourceCandidateDirectory: source,
  }, null, 2)}\n`)
  writeFileSync(resolve(privateDirectory, 'author-request.md'), [
    '# Isolated Bench author job',
    '',
    input.taskDescription,
    '',
    'Work only in `author-workspace`. Patch its durable `design.xml`; do not alter `pinned-plan.json`,',
    'the blind judge, thresholds, or canonical skills. Preserve every committed semantic ID.',
    'Compile `design.xml` to updated `ir.json` and `logo.svg`, inspect at primary and thumbnail size,',
    'and write `author-result.json`. Do not inspect any reviewer or validation directory.',
    '',
    '## Candidate skill',
    '',
    skill,
  ].join('\n'))
  const state: SkillOptSubagentJobState = {
    schemaVersion: SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION,
    jobId,
    state: 'awaiting-author',
    liveRollout: true,
    authority: 'quarantined-evidence-only',
  }
  writeState(jobDirectory, state)
  return state
}

export function prepareSkillOptBlindEvidence(jobDirectoryInput: string): SkillOptSubagentJobState {
  const jobDirectory = resolve(jobDirectoryInput)
  const state = readState(jobDirectory)
  if (state.state !== 'awaiting-author') throw new Error(`Expected awaiting-author; received ${state.state}.`)
  const privateDirectory = resolve(jobDirectory, 'private')
  const authorDirectory = resolve(privateDirectory, 'author-workspace')
  if (!existsSync(resolve(authorDirectory, 'author-result.json'))) throw new Error('Author result is absent.')
  const pinnedPlan = parseCompositionPlan(json(resolve(privateDirectory, 'pinned-plan.json')))
  const authoredPlan = parseCompositionPlan(json(resolve(authorDirectory, 'composition.json')))
  if (compositionPlanSha256(authoredPlan) !== compositionPlanSha256(pinnedPlan)) {
    throw new Error('Author changed the pinned composition plan.')
  }
  const doc = json(resolve(authorDirectory, 'ir.json')) as Parameters<typeof inspectSemanticComposition>[1]
  const semantic = inspectSemanticComposition(pinnedPlan, doc)
  if (!semantic.acceptable) throw new Error(`Authored IR violates the semantic contract: ${semantic.findings.join(' ')}`)
  const svg = readFileSync(resolve(authorDirectory, 'logo.svg'), 'utf8')
  // Live reviews require a fresh nonce. Content-derived ids allow a prior report to be replayed
  // when the exact SVG appears again; source/image digests remain in the private linkage instead.
  const evidenceId = `blind-${randomBytes(16).toString('hex')}`
  const reviewDirectory = resolve(jobDirectory, 'review', evidenceId)
  mkdirSync(reviewDirectory, { recursive: true })
  const images = [
    { role: 'primary' as const, filename: 'frame-primary.png' as const, width: 768 },
    { role: 'thumbnail' as const, filename: 'frame-thumbnail.png' as const, width: 256 },
  ].map((spec) => {
    const bytes = rasterize(svg, { width: spec.width, background: '#ffffff' })
    writeFileSync(resolve(reviewDirectory, spec.filename), bytes)
    return { role: spec.role, filename: spec.filename, sha256: sha(bytes), ...pngSize(bytes) }
  })
  const evidence = BlindCompositionEvidenceSchema.parse({
    schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION, evidenceId, images,
  })
  const manifestText = `${JSON.stringify(evidence, null, 2)}\n`
  writeFileSync(resolve(reviewDirectory, 'evidence.json'), manifestText)
  const viewerPrompt = compileBlindViewerPrompt(evidence)
  writeFileSync(resolve(reviewDirectory, 'viewer-request.md'), viewerPrompt)
  const jobLinkage = json(resolve(privateDirectory, 'linkage.json')) as { skillSha256: string; sourceSvgSha256: string }
  writeFileSync(resolve(privateDirectory, 'live-evidence-linkage.json'), `${JSON.stringify({
    schemaVersion: SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION,
    jobId: state.jobId,
    evidenceId,
    sourceSvgSha256: sha(svg),
    initialSvgSha256: jobLinkage.sourceSvgSha256,
    finalIrSha256: sha(readFileSync(resolve(authorDirectory, 'ir.json'))),
    authorResultSha256: sha(readFileSync(resolve(authorDirectory, 'author-result.json'))),
    candidateSkillSha256: jobLinkage.skillSha256,
    planSha256: compositionPlanSha256(pinnedPlan),
    canonicalPlanSha256: canonicalCompositionPlanSha256(pinnedPlan),
    manifestSha256: sha(manifestText),
    viewerPromptSha256: sha(viewerPrompt),
    thresholdSetSha256: sha(JSON.stringify(DEFAULT_BLIND_COMPOSITION_THRESHOLDS)),
    renderer: '@resvg/resvg-js@2.6.2',
    renderOptions: { background: '#ffffff', widths: [768, 256] },
    images: evidence.images.map((image) => ({ filename: image.filename, sha256: image.sha256 })),
  }, null, 2)}\n`)
  const next = { ...state, state: 'awaiting-viewer' as const, evidenceId }
  writeState(jobDirectory, next)
  return next
}

export function recordSkillOptBlindReport(jobDirectoryInput: string, reportPath: string): SkillOptSubagentJobState {
  const jobDirectory = resolve(jobDirectoryInput)
  const state = readState(jobDirectory)
  if (state.state !== 'awaiting-viewer' || !state.evidenceId) throw new Error('Job is not awaiting a blind viewer.')
  validateLiveEvidenceLinkage(jobDirectory, state.evidenceId)
  const report = BlindVisualReportSchema.parse(json(resolve(reportPath)))
  if (report.evidenceId !== state.evidenceId) throw new Error('Blind report evidence id does not match the job.')
  const privateDirectory = resolve(jobDirectory, 'private')
  const plan = parseCompositionPlan(json(resolve(privateDirectory, 'pinned-plan.json')))
  writeFileSync(resolve(privateDirectory, 'blind-report.json'), `${JSON.stringify(report, null, 2)}\n`)
  const adjudicatorPrompt = compileBlindAdjudicatorPrompt(plan, report)
  writeFileSync(resolve(privateDirectory, 'adjudicator-request.md'), adjudicatorPrompt)
  writeFileSync(resolve(privateDirectory, 'viewer-submission.json'), `${JSON.stringify({
    evidenceId: state.evidenceId,
    reportSha256: blindVisualReportSha256(report),
    canonicalReportSha256: canonicalBlindVisualReportSha256(report),
    adjudicatorPromptSha256: sha(adjudicatorPrompt),
  }, null, 2)}\n`)
  const next = { ...state, state: 'awaiting-adjudicator' as const }
  writeState(jobDirectory, next)
  return next
}

export function skillOptSoftReward(report: z.infer<typeof BlindVisualReportSchema>, adjudication: z.infer<typeof BlindCompositionAdjudicationSchema>): number {
  const elements = adjudication.elementChecks
  const relationships = adjudication.relationshipChecks
  const elementRatio = elements.reduce((sum, row) => sum + (row.recognized ? row.confidence : 0), 0) / Math.max(elements.length, 1)
  const relationshipRatio = relationships.reduce((sum, row) => sum + (row.visible ? row.confidence : 0), 0) / Math.max(relationships.length, 1)
  return Number((
    0.30 * report.recognizabilityConfidence
    + 0.15 * report.silhouetteCoherence / 5
    + 0.15 * report.sceneCoherence / 5
    + 0.20 * elementRatio
    + 0.20 * relationshipRatio
  ).toFixed(6))
}

export function recordSkillOptAdjudication(jobDirectoryInput: string, adjudicationPath: string): SkillOptSubagentJobState {
  const jobDirectory = resolve(jobDirectoryInput)
  const state = readState(jobDirectory)
  if (state.state !== 'awaiting-adjudicator' || !state.evidenceId) throw new Error('Job is not awaiting adjudication.')
  validateLiveEvidenceLinkage(jobDirectory, state.evidenceId)
  const privateDirectory = resolve(jobDirectory, 'private')
  const plan = parseCompositionPlan(json(resolve(privateDirectory, 'pinned-plan.json')))
  const report = BlindVisualReportSchema.parse(json(resolve(privateDirectory, 'blind-report.json')))
  const adjudication = BlindCompositionAdjudicationSchema.parse(json(resolve(adjudicationPath)))
  if (adjudication.canonicalPlanSha256 !== canonicalCompositionPlanSha256(plan)) {
    throw new Error('Live adjudication is missing or mismatches the canonical plan digest.')
  }
  if (adjudication.canonicalBlindReportSha256 !== canonicalBlindVisualReportSha256(report)) {
    throw new Error('Live adjudication is missing or mismatches the canonical blind-report digest.')
  }
  const decision = decideBlindComposition(plan, report, adjudication)
  const resultDirectory = resolve(jobDirectory, 'result')
  mkdirSync(resultDirectory, { recursive: true })
  writeFileSync(resolve(resultDirectory, 'decision.json'), `${JSON.stringify(decision, null, 2)}\n`)
  if (!decision.accepted) {
    writeFileSync(resolve(resultDirectory, 'repair-directive.json'), `${JSON.stringify(buildBlindRepairDirective(plan, decision), null, 2)}\n`)
  }
  const linkage = json(resolve(privateDirectory, 'linkage.json')) as { taskId: string; taskDescription: string }
  const rollout = {
    id: linkage.taskId,
    hard: Number(decision.accepted),
    soft: skillOptSoftReward(report, adjudication),
    task_type: 'semantic-composition',
    task_description: linkage.taskDescription,
    evidenceId: state.evidenceId,
    decisionFindings: decision.findings,
    blindReportSha256: blindVisualReportSha256(report),
    authority: 'quarantined-evidence-only',
    liveRollout: true,
  }
  writeFileSync(resolve(resultDirectory, 'skillopt-rollout.json'), `${JSON.stringify(rollout, null, 2)}\n`)
  writeFileSync(resolve(resultDirectory, 'immutable-rollout-bundle.json'), `${JSON.stringify({
    schemaVersion: SKILLOPT_SUBAGENT_BRIDGE_SCHEMA_VERSION,
    jobId: state.jobId,
    evidence: json(resolve(privateDirectory, 'live-evidence-linkage.json')),
    viewer: json(resolve(privateDirectory, 'viewer-submission.json')),
    adjudicationSha256: sha(JSON.stringify(adjudication)),
    decisionSha256: sha(JSON.stringify(decision)),
    rolloutSha256: sha(JSON.stringify(rollout)),
    authority: 'quarantined-evidence-only',
  }, null, 2)}\n`)
  const next = { ...state, state: 'complete' as const }
  writeState(jobDirectory, next)
  return next
}
