import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import {
  BENCH_GENERATED_POSITIVE_CONTROLS,
  BENCH_POSITIVE_CONTROLS,
} from '../src/skills'

const EXPECTED_FAMILIES = [
  'character-cartoon',
  'collage-counterculture',
  'digital-nostalgia',
  'historical-ornament',
  'mechanical-retrofuture',
  'organic-decorative',
  'printmaking-ink',
  'technical-information',
]

describe('Bench generated positive-control documents', () => {
  it('provides one immutable, deterministic owned control for every family', () => {
    expect(BENCH_GENERATED_POSITIVE_CONTROLS).toHaveLength(7)
    const allSpecs = [
      ...BENCH_POSITIVE_CONTROLS,
      ...BENCH_GENERATED_POSITIVE_CONTROLS.map((item) => item.spec),
    ]
    expect(allSpecs.map((item) => item.familyId).sort()).toEqual(EXPECTED_FAMILIES)

    for (const control of BENCH_GENERATED_POSITIVE_CONTROLS) {
      const first = compileToSvg(control.build())
      const second = compileToSvg(control.build())
      expect(first.warnings, control.spec.id).toEqual([])
      expect(second.warnings, control.spec.id).toEqual([])
      expect(first.svg, control.spec.id).toBe(second.svg)
      expect(createHash('sha256').update(first.svg).digest('hex'), control.spec.id)
        .toBe(control.spec.expectedSvgSha256)
      expect(control.spec.cropSafeRegion).toEqual([0.28, 0.28, 0.44, 0.44])
    }
  })
})
