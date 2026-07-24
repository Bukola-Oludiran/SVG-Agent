import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { runAgent } from '../src/agent/run'
import {
  BENCH_ART_REGISTERS,
  BENCH_ENGINE_CAPABILITIES,
  BENCH_REGISTER_CAPABILITY_REQUIREMENTS,
  assertBenchArtRegisterReady,
  auditBenchRegisterReadiness,
  compileBenchEngineCapabilityPrompt,
  getBenchRegisterReadiness,
  validateBenchEngineCapabilityContract,
} from '../src/skills'

describe('Bench engine capability gate', () => {
  it('covers every register with valid, evidenced capabilities', () => {
    expect(validateBenchEngineCapabilityContract()).toEqual([])
    expect(Object.keys(BENCH_REGISTER_CAPABILITY_REQUIREMENTS).sort()).toEqual(
      BENCH_ART_REGISTERS.map((item) => item.id).sort(),
    )
    for (const capability of BENCH_ENGINE_CAPABILITIES) {
      if (capability.status === 'missing') expect(capability.evidence).toEqual([])
      else {
        expect(capability.evidence.length).toBeGreaterThan(0)
        for (const evidence of capability.evidence) expect(existsSync(resolve(process.cwd(), evidence))).toBe(true)
      }
    }
  })

  it('reports the current ready and blocked register set deterministically', () => {
    const first = auditBenchRegisterReadiness()
    const second = auditBenchRegisterReadiness()
    expect(first).toEqual(second)
    expect(first).toHaveLength(32)
    expect(first.filter((item) => item.ready)).toHaveLength(32)
    expect(first.filter((item) => !item.ready)).toEqual([])
  })

  it('admits the brass-compass register and exposes only declared construction evidence', () => {
    expect(assertBenchArtRegisterReady('steampunk').ready).toBe(true)
    const prompt = compileBenchEngineCapabilityPrompt('steampunk')
    expect(prompt).toContain('Engine capability commitment v1')
    expect(prompt).toContain('material-lighting')
    expect(prompt).toContain('Governed compositions')
    expect(prompt).toContain('Do not simulate or claim an unavailable process primitive')
  })

  it('admits collage registers only after their engine capabilities exist', () => {
    const readiness = getBenchRegisterReadiness('scrapbook')
    expect(readiness.ready).toBe(true)
    expect(readiness.missing).toEqual([])
    expect(readiness.native).toEqual(expect.arrayContaining(['governed-raster-fragments', 'torn-paper-edge']))
  })

  it('requires a caller-approved raster slot before collage authoring resolves a provider', async () => {
    await expect(runAgent('A comic impact portrait', {
      mode: 'illustration',
      artStyle: { registerId: 'scrapbook' },
    })).rejects.toThrow(/requires at least one caller-approved governed raster asset/)
  })
})
