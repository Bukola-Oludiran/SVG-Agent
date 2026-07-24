import { describe, expect, it } from 'vitest'
import {
  BENCH_ART_FAMILIES,
  benchSvgConstructionDigest,
  buildBenchRegisterCanaryPlan,
  inspectBenchRegisterCanaryCandidate,
  validateBenchRegisterCanaryPlan,
} from '../src/skills'

const SVG_A = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
  '<title>Seed Courier</title>',
  '<rect id="field-a" class="ink" x="10" y="10" width="80" height="80" fill="#112233"/>',
  '<path id="vane-a" d="M20 70 L50 20 L80 70 Z" fill="#ffcc00" stroke="#000"/>',
  '<text x="50" y="90" fill="#ffffff">ALPHA</text>',
  '</svg>',
].join('')

const SVG_PALETTE_ONLY = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
  '<title>Different accessible title</title>',
  '<rect id="field-b" class="paper" x="10" y="10" width="80" height="80" fill="#f4ead5"/>',
  '<path id="vane-b" d="M20 70 L50 20 L80 70 Z" fill="#771122" stroke="#339955"/>',
  '<text x="50" y="90" fill="#111111">BETA</text>',
  '</svg>',
].join('')

const SVG_GEOMETRY_CHANGE = SVG_PALETTE_ONLY.replace(
  'M20 70 L50 20 L80 70 Z',
  'M15 65 L50 10 L85 65 Z',
)

describe('Bench 32-register canary plan', () => {
  it('covers each register exactly once with exact commitments', () => {
    const plan = buildBenchRegisterCanaryPlan()

    expect(validateBenchRegisterCanaryPlan(plan)).toEqual([])
    expect(plan.cells).toHaveLength(32)
    expect(new Set(plan.cells.map((cell) => cell.cellId))).toHaveLength(32)
    expect(new Set(plan.cells.map((cell) => cell.registerId))).toHaveLength(32)
    expect(plan.externalApiCalls).toBe(0)

    for (const family of BENCH_ART_FAMILIES) {
      const cells = plan.cells.filter((cell) => cell.familyId === family.id)
      expect(cells).toHaveLength(4)
      expect(new Set(cells.map((cell) => cell.briefSha256))).toHaveLength(1)
      expect(cells.every((cell) => cell.commitment.selectionSource === 'register')).toBe(true)
      expect(cells.every((cell) => cell.commitment.registerId === cell.registerId)).toBe(true)
    }
  })

  it('ignores palette, labels, ids, classes, and live text but detects construction changes', () => {
    expect(benchSvgConstructionDigest(SVG_A)).toBe(benchSvgConstructionDigest(SVG_PALETTE_ONLY))
    expect(benchSvgConstructionDigest(SVG_A)).not.toBe(benchSvgConstructionDigest(SVG_GEOMETRY_CHANGE))
  })

  it('accepts a provenance-bound mechanically valid candidate', () => {
    const cell = buildBenchRegisterCanaryPlan().cells[0]!
    const report = inspectBenchRegisterCanaryCandidate(cell, {
      svg: SVG_A,
      commitment: cell.commitment,
      run: {
        schemaVersion: 1,
        briefSha256: cell.briefSha256,
        model: 'test-author',
        authored: 2,
        rendered: 1,
        finalized: true,
      },
    })

    expect(report.accepted).toBe(true)
    expect(report.findings).toEqual([])
    expect(report.sourceSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(report.constructionSha256).toMatch(/^[a-f0-9]{64}$/)
  })

  it('rejects uncommitted, non-iterated, or brief-mismatched evidence', () => {
    const cell = buildBenchRegisterCanaryPlan().cells[0]!
    const sibling = buildBenchRegisterCanaryPlan().cells[1]!
    const report = inspectBenchRegisterCanaryCandidate(cell, {
      svg: SVG_A,
      commitment: sibling.commitment,
      run: {
        schemaVersion: 0 as 1,
        briefSha256: 'wrong',
        model: '',
        authored: 1,
        rendered: 0,
        finalized: false,
      },
    })

    expect(report.accepted).toBe(false)
    expect(report.findings).toEqual(expect.arrayContaining([
      expect.stringContaining('Style commitment'),
      expect.stringContaining('schema version'),
      expect.stringContaining('immutable canary brief'),
      expect.stringContaining('finalize'),
      expect.stringContaining('author and revise'),
      expect.stringContaining('render'),
      expect.stringContaining('authoring model'),
    ]))
  })
})
