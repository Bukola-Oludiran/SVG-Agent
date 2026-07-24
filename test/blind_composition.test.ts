import { describe, expect, it } from 'vitest'
import {
  BLIND_COMPOSITION_SCHEMA_VERSION,
  BlindCompositionEvidenceSchema,
  BlindVisualReportSchema,
  blindEvidenceIdForSvg,
  blindVisualReportSha256,
  buildBlindRepairDirective,
  compileBlindAdjudicatorPrompt,
  compileBlindRepairPrompt,
  compileBlindViewerPrompt,
  decideBlindComposition,
} from '../src/agent/blind-composition'
import { compositionPlanSha256, parseCompositionPlan } from '../src/agent/composition'

const plan = parseCompositionPlan({
  schemaVersion: 1,
  registerId: 'surreal-assemblage',
  concept: 'A brass field station visibly emerges from inside a split seed pod.',
  focalElementId: 'station',
  action: 'The station grows through the open pod seam.',
  viewpoint: 'three-quarter',
  readingPath: ['pod', 'station', 'vane'],
  negativeSpace: 'Open space around the vane preserves its silhouette.',
  signatureMove: 'A mechanical weather station is impossibly contained by an organic pod.',
  elements: [
    { id: 'pod', label: 'Split pod', role: 'supporting', layer: 'middle', purpose: 'Recognizable organic container.' },
    { id: 'station', label: 'Field station', role: 'focal', layer: 'middle', purpose: 'Recognizable brass instrument.' },
    { id: 'vane', label: 'Wind vane', role: 'evidence', layer: 'foreground', purpose: 'Shows the station measures wind.' },
  ],
  relationships: [
    { id: 'pod-contains-station', from: 'pod', to: 'station', type: 'contains', description: 'The pod visibly encloses the station base.' },
    { id: 'station-bears-vane', from: 'station', to: 'vane', type: 'attached-to', description: 'The vane visibly mounts to the station.' },
  ],
})

const evidenceId = blindEvidenceIdForSvg('<svg/>')
const report = BlindVisualReportSchema.parse({
  schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
  evidenceId,
  primarySubject: 'A brass weather instrument',
  secondarySubjects: ['A split seed pod', 'A wind vane'],
  action: 'The instrument emerges through the split pod.',
  relationships: [
    { from: 'pod', to: 'instrument', type: 'contains', confidence: 0.9, evidence: 'The open husk encloses its base.' },
    { from: 'instrument', to: 'vane', type: 'attached above', confidence: 0.9, evidence: 'A mast visibly joins them.' },
  ],
  focalPoint: 'The brass field station',
  silhouetteCoherence: 4,
  sceneCoherence: 4,
  recognizabilityConfidence: 0.88,
  visibleDefects: [],
  oneSentenceReading: 'A brass field station grows from a split seed pod.',
})

function adjudication(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
    evidenceId,
    planSha256: compositionPlanSha256(plan),
    blindReportSha256: blindVisualReportSha256(report),
    elementChecks: [
      { id: 'pod', recognized: true, confidence: 0.9, evidence: 'Named as a split seed pod.' },
      { id: 'station', recognized: true, confidence: 0.9, evidence: 'Named as a brass field station.' },
      { id: 'vane', recognized: true, confidence: 0.9, evidence: 'Named as a wind vane.' },
    ],
    relationshipChecks: [
      { id: 'pod-contains-station', visible: true, confidence: 0.9, evidence: 'Blind report says the pod encloses the base.' },
      { id: 'station-bears-vane', visible: true, confidence: 0.9, evidence: 'Blind report sees a joined mast.' },
    ],
    focalMatched: true,
    focalConfidence: 0.9,
    conceptMatched: true,
    conceptConfidence: 0.9,
    notes: 'Blind report independently recovers the promised scene.',
    ...overrides,
  }
}

describe('blind composition contracts', () => {
  it('keeps the reviewer evidence packet free of semantic source metadata', () => {
    const packet = BlindCompositionEvidenceSchema.parse({
      schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
      evidenceId,
      images: [
        { role: 'primary', filename: 'frame-primary.png', sha256: 'a'.repeat(64), width: 768, height: 768 },
        { role: 'thumbnail', filename: 'frame-thumbnail.png', sha256: 'b'.repeat(64), width: 256, height: 256 },
      ],
    })
    expect(JSON.stringify(packet)).not.toMatch(/register|family|prompt|composition|source/i)
    const prompt = compileBlindViewerPrompt(packet)
    expect(prompt).toContain(evidenceId)
    expect(prompt).toContain('frame-primary.png')
    expect(prompt).not.toContain(plan.registerId)
    expect(prompt).not.toContain(plan.concept)
  })

  it('accepts only a complete independent match at fixed thresholds', () => {
    expect(decideBlindComposition(plan, report, adjudication()).accepted).toBe(true)
  })

  it('rejects low blind recognizability even when an adjudicator claims a match', () => {
    const weak = BlindVisualReportSchema.parse({ ...report, recognizabilityConfidence: 0.39 })
    const result = decideBlindComposition(plan, weak, {
      ...adjudication(),
      blindReportSha256: blindVisualReportSha256(weak),
    })
    expect(result.accepted).toBe(false)
    expect(result.findings.join(' ')).toMatch(/0\.39.*below 0\.65/)
  })

  it('rejects missing subjects and relationships and emits a bounded durable-repair directive', () => {
    const result = decideBlindComposition(plan, report, adjudication({
      elementChecks: [
        { id: 'pod', recognized: false, confidence: 0.2, evidence: 'Seen only as a brown disc.' },
        { id: 'station', recognized: false, confidence: 0.4, evidence: 'Seen as an abstract gray totem.' },
        { id: 'vane', recognized: false, confidence: 0.3, evidence: 'Seen as a disconnected arrowhead.' },
      ],
      relationshipChecks: [
        { id: 'pod-contains-station', visible: false, confidence: 0.2, evidence: 'Only foreground overlap is visible.' },
        { id: 'station-bears-vane', visible: false, confidence: 0.4, evidence: 'The top seems disconnected.' },
      ],
      focalMatched: false,
      focalConfidence: 0.3,
      conceptMatched: false,
      conceptConfidence: 0.1,
    }))
    expect(result.accepted).toBe(false)
    expect(result.findings).toContain('Required element "pod" is not independently recognizable at the required confidence.')
    expect(result.findings).toContain('Committed relationship "pod-contains-station" is not independently legible at the required confidence.')
    const directive = buildBlindRepairDirective(plan, result, 2)
    expect(directive.maxRepairAttempts).toBe(2)
    expect(directive.preserveElementIds).toEqual(['pod', 'station', 'vane'])
    expect(compileBlindRepairPrompt(plan, report, directive)).toContain('current durable illustration')
    const adjudicatorPrompt = compileBlindAdjudicatorPrompt(plan, report)
    expect(adjudicatorPrompt).toContain(compositionPlanSha256(plan))
    expect(adjudicatorPrompt).toContain('canonicalBlindReportSha256')
    expect(adjudicatorPrompt).toContain('elementChecks[{id,recognized,confidence,evidence}]')
    expect(() => buildBlindRepairDirective(plan, result, 4)).toThrow(/1 to 3/)
  })

  it('rejects incomplete or digest-mismatched adjudication evidence', () => {
    const result = decideBlindComposition(plan, report, adjudication({
      planSha256: '0'.repeat(64),
      elementChecks: adjudication().elementChecks.slice(0, 2),
    }))
    expect(result.accepted).toBe(false)
    expect(result.findings.join(' ')).toMatch(/plan digest.*Element "vane" was not adjudicated/)
  })
})
