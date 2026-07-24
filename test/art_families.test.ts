import { describe, expect, it } from 'vitest'
import {
  BENCH_ART_FAMILIES,
  BENCH_ART_FAMILY_IDS,
  BENCH_ART_REGISTERS,
  commitBenchArtStyle,
  compileBenchArtStylePrompt,
  shortlistBenchArtStyles,
  validateBenchArtCatalog,
} from '../src/skills'

describe('governed Bench art families', () => {
  it('ships the approved eight families and exactly four registers per family', () => {
    expect(validateBenchArtCatalog()).toEqual([])
    expect(BENCH_ART_FAMILIES.map((family) => family.id)).toEqual(BENCH_ART_FAMILY_IDS)
    expect(BENCH_ART_FAMILIES).toHaveLength(8)
    expect(BENCH_ART_REGISTERS).toHaveLength(32)
    for (const family of BENCH_ART_FAMILIES) expect(family.registers).toHaveLength(4)
  })

  it('has unique stable ids, signatures, and complete construction contracts', () => {
    expect(new Set(BENCH_ART_REGISTERS.map((item) => item.id)).size).toBe(32)
    expect(new Set(BENCH_ART_REGISTERS.map((item) => item.signature)).size).toBe(32)
    for (const family of BENCH_ART_FAMILIES) {
      expect(family.grammar.length).toBeGreaterThanOrEqual(3)
      expect(family.constraints.length).toBeGreaterThanOrEqual(2)
      for (const item of family.registers) {
        expect(item.familyId).toBe(family.id)
        expect(item.promptSignals.length).toBeGreaterThanOrEqual(4)
        expect(item.compatibleRoles.length).toBeGreaterThan(0)
        expect(item.construction.length).toBeGreaterThanOrEqual(3)
        expect(item.techniques.length).toBeGreaterThanOrEqual(4)
        expect(item.constraints.length).toBeGreaterThanOrEqual(2)
        expect(item.critic.length).toBeGreaterThanOrEqual(2)
        for (const [axis, value] of Object.entries(item.defaults)) {
          expect(family.axisAllowlist[axis as keyof typeof family.axisAllowlist]).toContain(value)
        }
      }
    }
  })

  it('uses canonical corrected vocabulary rather than transcript errors', () => {
    const ids = BENCH_ART_REGISTERS.map((item) => item.id)
    expect(ids).toContain('risograph')
    expect(ids).toContain('pointillist-stipple')
    expect(ids).toContain('surreal-assemblage')
    expect(ids.join(' ')).not.toMatch(/rzzograph|tener|coet|wazeri/)
  })

  it('shortlists deterministically from prompt signals and semantic role', () => {
    const input = { prompt: 'A riveted diesel engine with oil-dark service panels', role: 'hero-object' as const }
    const first = shortlistBenchArtStyles(input)
    const second = shortlistBenchArtStyles(input)
    expect(first).toEqual(second)
    expect(first).toHaveLength(2)
    expect(first[0]?.registerId).toBe('dieselpunk')
    expect(first[0]?.evidence).toContain('signal:diesel')
  })

  it('uses governed semantic-role defaults instead of an alphabetical tie', () => {
    expect(shortlistBenchArtStyles({ prompt: 'An object for the page', role: 'hero-object' })[0]?.registerId).toBe('isometric')
    expect(shortlistBenchArtStyles({ prompt: 'A supporting drawing', role: 'editorial-illustration' })[0]?.registerId).toBe('monoline')
    expect(shortlistBenchArtStyles({
      prompt: 'A supporting drawing', role: 'editorial-illustration', intent: { familyId: 'organic-decorative' },
    })[0]?.registerId).toBe('art-nouveau')
  })

  it('treats an explicit register as exact and rejects a family mismatch', () => {
    const commitment = commitBenchArtStyle({
      prompt: 'A compass for an expedition archive',
      role: 'hero-object',
      intent: { familyId: 'mechanical-retrofuture', registerId: 'steampunk' },
    })
    expect(commitment.selectionSource).toBe('register')
    expect(commitment.familyId).toBe('mechanical-retrofuture')
    expect(commitment.registerId).toBe('steampunk')
    expect(commitment.shortlist[0]?.registerId).toBe('steampunk')

    expect(() => commitBenchArtStyle({
      prompt: 'A compass',
      role: 'hero-object',
      intent: { familyId: 'technical-information', registerId: 'steampunk' },
    })).toThrow(/belongs to "mechanical-retrofuture"/)
  })

  it('resolves preferences to the nearest family-bounded axes', () => {
    const commitment = commitBenchArtStyle({
      prompt: 'A brass compass',
      role: 'hero-object',
      intent: {
        registerId: 'steampunk',
        axes: { representation: 'symbolic', materiality: 'clean', lighting: 'flat', texture: 'pixel' },
      },
    })
    expect(commitment.axes).toMatchObject({
      representation: 'stylized',
      materiality: 'tactile',
      lighting: 'studio',
      texture: 'grain',
    })
  })

  it('compiles construction guidance and provenance-worthy commitment evidence', () => {
    const commitment = commitBenchArtStyle({
      prompt: 'A measured patent diagram', role: 'diagram', intent: { registerId: 'blueprint' },
    })
    const prompt = compileBenchArtStylePrompt(commitment)
    expect(prompt).toContain('Committed Bench art style blueprint@1.0.0')
    expect(prompt).toContain('SIGNATURE MOVE')
    expect(prompt).toContain('REGISTER CONSTRUCTION')
    expect(prompt).toContain('Do not decorate a vague drawing with arbitrary numbers')
    expect(prompt).toContain('not a palette preset')
  })
})
