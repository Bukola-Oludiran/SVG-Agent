import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { rasterize } from '../src/raster/rasterize'
import {
  BENCH_POSITIVE_CONTROLS,
  BENCH_POSITIVE_CONTROL_TARGETS,
  inspectBenchPositiveControlSvg,
  projectBenchPositiveControlSvg,
  rasterizeBenchPositiveControlProjection,
} from '../src/skills'

describe('Bench owned positive controls', () => {
  it('accepts the brass compass with deterministic vendored-font raster evidence', () => {
    const spec = BENCH_POSITIVE_CONTROLS[0]!
    const svg = readFileSync(new URL(`../${spec.relativeSvgPath}`, import.meta.url), 'utf8')
    const report = inspectBenchPositiveControlSvg(svg, spec, [128])
    expect(report.accepted).toBe(true)
    expect(report.controlId).toBe('mechanical-retrofuture-brass-compass')
    expect(report.svg).toMatchObject({ width: 512, height: 512, paths: 100, groups: 34, filters: 30, liveText: 4 })
    expect(report.rasters).toHaveLength(1)
    expect(report.rasters[0]).toMatchObject({ width: 128, height: 128, deterministic: true })
    expect(report.rasters[0]?.sha256).toBe(report.rasters[0]?.repeatSha256)
    expect(report.projections).toHaveLength(BENCH_POSITIVE_CONTROL_TARGETS.length)
    expect(report.projections.every((item) => item.deterministic && item.cropSafeRegionVisible)).toBe(true)
    expect(report.findings).toEqual([
      expect.objectContaining({ severity: 'warning', code: 'live-text' }),
    ])
  })

  it('rejects active or external SVG content without sending it to the rasterizer', () => {
    const svg = '<svg width="10" height="10" viewBox="0 0 10 10"><script>alert(1)</script><image href="https://example.com/x.png"/></svg>'
    const report = inspectBenchPositiveControlSvg(svg, {
      id: 'unsafe', familyId: 'test', registerId: 'test', relativeSvgPath: 'none', minimumPaths: 0,
    })
    expect(report.accepted).toBe(false)
    expect(report.rasters).toEqual([])
    expect(report.findings.map((item) => item.code)).toEqual(expect.arrayContaining(['active-content', 'external-reference']))
  })

  it('detects immutable positive-control source drift', () => {
    const svg = '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0h1v1z"/></svg>'
    const report = inspectBenchPositiveControlSvg(svg, {
      id: 'drift', familyId: 'test', registerId: 'test', relativeSvgPath: 'none', expectedSvgSha256: 'wrong',
    })
    expect(report.accepted).toBe(false)
    expect(report.findings).toContainEqual(expect.objectContaining({ code: 'source-drift' }))
  })

  it('allows only governed PNG data hrefs and still rejects other data payloads', () => {
    const png = Buffer.from(rasterize('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2" viewBox="0 0 2 2"><rect width="2" height="2" fill="#f00"/></svg>', { width: 2 })).toString('base64')
    const owned = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><image href="data:image/png;base64,${png}" width="10" height="10"/></svg>`
    expect(inspectBenchPositiveControlSvg(owned, {
      id: 'owned-png', familyId: 'test', registerId: 'test', minimumPaths: 0,
    }, [16], []).accepted).toBe(true)

    const ungoverned = '<svg width="10" height="10" viewBox="0 0 10 10"><image href="data:image/svg+xml;base64,PHN2Zy8+"/></svg>'
    const report = inspectBenchPositiveControlSvg(ungoverned, {
      id: 'embedded-svg', familyId: 'test', registerId: 'test', minimumPaths: 0,
    }, [], [])
    expect(report.accepted).toBe(false)
    expect(report.rasters).toEqual([])
    expect(report.projections).toEqual([])
    expect(report.findings).toContainEqual(expect.objectContaining({ code: 'external-reference' }))

    const fakePng = '<svg width="10" height="10" viewBox="0 0 10 10"><image href="data:image/png;base64,QUFBQQ=="/></svg>'
    expect(inspectBenchPositiveControlSvg(fakePng, {
      id: 'fake-png', familyId: 'test', registerId: 'test', minimumPaths: 0,
    }, [], []).findings).toContainEqual(expect.objectContaining({ code: 'external-reference' }))
  })

  it('projects filtered SVGs with an explicit matrix instead of a nested SVG viewport', () => {
    const source = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><filter id="blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation=".02"/></filter></defs><g transform="matrix(64 0 0 -64 64 64)"><g filter="url(#blur)"><rect x="-1" y="-1" width="2" height="2" fill="#48a"/></g></g></svg>'
    const target = BENCH_POSITIVE_CONTROL_TARGETS.find((item) => item.id === 'editorial-landscape')!
    const projected = projectBenchPositiveControlSvg(source, target)

    expect(projected.match(/<svg\b/g)).toHaveLength(1)
    expect(projected).toContain('viewBox="0 28 128 72"')
    expect(() => rasterize(projected, { width: target.width })).not.toThrow()
  })

  it('rasterizes portrait cover projections from the canonical poster before cropping filters', () => {
    const source = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><filter id="blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur in="SourceGraphic" stdDeviation=".02"/></filter></defs><g transform="matrix(256 0 0 -256 256 256)"><g filter="url(#blur)"><g id="field" opacity=".5"><rect x="-1.1" y="-1.1" width="2.2" height="2.2" fill="#a8c0d8"/><circle cx="-.76" cy=".76" r=".01" fill="#fff"/></g></g></g></svg>'
    const target = BENCH_POSITIVE_CONTROL_TARGETS.find((item) => item.id === 'editorial-portrait')!
    const first = rasterizeBenchPositiveControlProjection(source, target)
    const second = rasterizeBenchPositiveControlProjection(source, target)

    expect(first).toEqual(second)
    expect(new DataView(first.buffer, first.byteOffset, first.byteLength).getUint32(16)).toBe(360)
    expect(new DataView(first.buffer, first.byteOffset, first.byteLength).getUint32(20)).toBe(640)
  })
})
