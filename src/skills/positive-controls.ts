import { createHash } from 'node:crypto'
import { rasterize, type RasterizeOptions } from '../raster/rasterize'
import { vendoredFontFiles } from '../type/glyphs'

export const BENCH_POSITIVE_CONTROL_SCHEMA_VERSION = 2 as const

export interface BenchPositiveControlSpec {
  id: string
  familyId: string
  registerId: string
  relativeSvgPath?: string
  generatorId?: string
  expectedSvgSha256?: string
  minimumPaths?: number
  minimumFilters?: number
  /** Normalized source-space region that must survive every governed cover projection. */
  cropSafeRegion?: readonly [x: number, y: number, width: number, height: number]
}

export interface BenchPositiveControlTarget {
  id: 'icon-square' | 'editorial-landscape' | 'hero-landscape' | 'editorial-portrait'
  width: number
  height: number
  mode: 'contain' | 'cover'
}

export const BENCH_POSITIVE_CONTROL_TARGETS: readonly BenchPositiveControlTarget[] = Object.freeze([
  Object.freeze({ id: 'icon-square', width: 128, height: 128, mode: 'contain' }),
  Object.freeze({ id: 'editorial-landscape', width: 640, height: 360, mode: 'cover' }),
  Object.freeze({ id: 'hero-landscape', width: 960, height: 540, mode: 'cover' }),
  Object.freeze({ id: 'editorial-portrait', width: 360, height: 640, mode: 'cover' }),
])

export interface BenchPositiveControlFinding {
  severity: 'error' | 'warning'
  code: string
  message: string
}

export interface BenchPositiveControlReport {
  schemaVersion: typeof BENCH_POSITIVE_CONTROL_SCHEMA_VERSION
  controlId: string
  familyId: string
  registerId: string
  accepted: boolean
  svg: {
    sha256: string
    bytes: number
    width: number
    height: number
    viewBox: readonly [number, number, number, number]
    elements: number
    paths: number
    groups: number
    filters: number
    gradients: number
    liveText: number
  }
  rasters: readonly {
    width: number
    height: number
    bytes: number
    sha256: string
    repeatSha256: string
    deterministic: boolean
  }[]
  projections: readonly {
    targetId: BenchPositiveControlTarget['id']
    mode: BenchPositiveControlTarget['mode']
    width: number
    height: number
    bytes: number
    sha256: string
    repeatSha256: string
    deterministic: boolean
    cropSafeRegionVisible: boolean
  }[]
  findings: readonly BenchPositiveControlFinding[]
}

export const BENCH_POSITIVE_CONTROLS: readonly BenchPositiveControlSpec[] = Object.freeze([
  Object.freeze({
    id: 'mechanical-retrofuture-brass-compass',
    familyId: 'mechanical-retrofuture',
    registerId: 'steampunk',
    relativeSvgPath: 'dist-opus-illus/brass_compass.svg',
    expectedSvgSha256: '0be7703bf4c2494874bf2056f877659dd098a6fe22f0ea3665067538c740f7b3',
    minimumPaths: 80,
    minimumFilters: 20,
    cropSafeRegion: [0.28, 0.28, 0.44, 0.44] as const,
  }),
])

function digest(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex')
}

function count(svg: string, element: string): number {
  return [...svg.matchAll(new RegExp(`<${element}\\b`, 'gi'))].length
}

function numberAttr(svg: string, name: string): number | undefined {
  const match = svg.match(new RegExp(`\\b${name}=["']([0-9.]+)(?:px)?["']`, 'i'))
  if (!match) return undefined
  const value = Number(match[1])
  return Number.isFinite(value) ? value : undefined
}

function pngDimensions(png: Uint8Array): { width: number; height: number } {
  if (png.byteLength < 24 || String.fromCharCode(...png.slice(1, 4)) !== 'PNG') {
    throw new Error('Rasterizer did not return a valid PNG')
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

function hasUnsafeExternalReference(svg: string): boolean {
  const hrefs = [...svg.matchAll(/\b(?:href|xlink:href)=["']([^"']+)["']/gi)].map((match) => match[1]!)
  const safePngData = (href: string): boolean => {
    const match = href.match(/^data:image\/png;base64,([a-z0-9+/]+={0,2})$/i)
    if (!match) return false
    const bytes = Buffer.from(match[1]!, 'base64')
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    return bytes.byteLength >= 24 && signature.every((byte, index) => bytes[index] === byte)
  }
  return hrefs.some((href) => !href.startsWith('#') && !safePngData(href))
    || /url\(\s*["']?(?:https?:|file:|\/\/)/i.test(svg)
}

function sourceViewBox(svg: string): readonly [number, number, number, number] {
  const match = svg.match(/\bviewBox=["']\s*(-?[0-9.]+)[ ,]+(-?[0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)\s*["']/i)
  if (!match) throw new Error('Cannot project an SVG without a positive viewBox.')
  const viewBox = match.slice(1, 5).map(Number) as [number, number, number, number]
  if (!viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0) {
    throw new Error('Cannot project an SVG without a positive viewBox.')
  }
  return viewBox
}

/** Wrap a canonical SVG in a deterministic target canvas without mutating its source geometry. */
export function projectBenchPositiveControlSvg(svg: string, target: BenchPositiveControlTarget): string {
  if (!Number.isInteger(target.width) || !Number.isInteger(target.height) || target.width <= 0 || target.height <= 0) {
    throw new Error('Positive-control projection dimensions must be positive integers.')
  }
  const viewBox = sourceViewBox(svg)
  const open = svg.indexOf('>')
  const close = svg.toLowerCase().lastIndexOf('</svg>')
  if (open < 0 || close <= open) throw new Error('Cannot project malformed SVG source.')
  const inner = svg.slice(open + 1, close)
  const sourceRatio = viewBox[2] / viewBox[3]
  const targetRatio = target.width / target.height
  let projectedViewBox: [number, number, number, number] = [...viewBox]
  if (target.mode === 'cover') {
    if (targetRatio > sourceRatio) {
      const height = viewBox[2] / targetRatio
      projectedViewBox = [viewBox[0], viewBox[1] + (viewBox[3] - height) / 2, viewBox[2], height]
    } else {
      const width = viewBox[3] * targetRatio
      projectedViewBox = [viewBox[0] + (viewBox[2] - width) / 2, viewBox[1], width, viewBox[3]]
    }
  } else if (targetRatio > sourceRatio) {
    const width = viewBox[3] * targetRatio
    projectedViewBox = [viewBox[0] - (width - viewBox[2]) / 2, viewBox[1], width, viewBox[3]]
  } else {
    const height = viewBox[2] / targetRatio
    projectedViewBox = [viewBox[0], viewBox[1] - (height - viewBox[3]) / 2, viewBox[2], height]
  }
  const number = (value: number): string => String(Number(value.toFixed(8)))
  // Express meet/slice as an aspect-correct source-space viewBox. This keeps filters in their
  // authored coordinate system and avoids both nested SVG viewports and translated filtered groups,
  // two native resvg failure surfaces found by the register canary.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${target.width}" height="${target.height}" viewBox="${projectedViewBox.map(number).join(' ')}" overflow="hidden">${inner}</svg>`
}

/**
 * Rasterize a governed projection without asking resvg to crop filtered SVG geometry.
 *
 * resvg 2.6.2 has a native panic surface when a cover viewBox intersects a group-level Gaussian
 * filter. Render the canonical SVG first, at enough resolution that the target never upscales it,
 * then let a trivial SVG image viewport perform the governed meet/slice operation. This preserves
 * the canonical source and its filter semantics while keeping the inspection worker crash-safe.
 */
export function rasterizeBenchPositiveControlProjection(
  svg: string,
  target: BenchPositiveControlTarget,
  opts: Omit<RasterizeOptions, 'width'> = {},
): Uint8Array {
  const viewBox = sourceViewBox(svg)
  const sourceRatio = viewBox[2] / viewBox[3]
  const sourceWidth = Math.ceil(Math.max(target.width, target.height * sourceRatio))
  const sourcePng = rasterize(svg, { ...opts, width: sourceWidth })
  const href = `data:image/png;base64,${Buffer.from(sourcePng).toString('base64')}`
  const preserveAspectRatio = target.mode === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'
  const projection = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${target.width}" height="${target.height}" viewBox="0 0 ${target.width} ${target.height}" overflow="hidden">`,
    `<image href="${href}" x="0" y="0" width="${target.width}" height="${target.height}" preserveAspectRatio="${preserveAspectRatio}"/>`,
    '</svg>',
  ].join('')
  return rasterize(projection, { ...opts, width: target.width })
}

function isCropSafeRegionVisible(
  region: readonly [number, number, number, number],
  source: readonly [number, number, number, number],
  target: BenchPositiveControlTarget,
): boolean {
  const [x, y, width, height] = region
  if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1 || y + height > 1) return false
  if (target.mode === 'contain') return true
  const sourceRatio = source[2] / source[3]
  const targetRatio = target.width / target.height
  let visibleX = 0
  let visibleY = 0
  let visibleWidth = 1
  let visibleHeight = 1
  if (targetRatio > sourceRatio) {
    visibleHeight = sourceRatio / targetRatio
    visibleY = (1 - visibleHeight) / 2
  } else {
    visibleWidth = targetRatio / sourceRatio
    visibleX = (1 - visibleWidth) / 2
  }
  const epsilon = 1e-9
  return x + epsilon >= visibleX
    && y + epsilon >= visibleY
    && x + width <= visibleX + visibleWidth + epsilon
    && y + height <= visibleY + visibleHeight + epsilon
}

/**
 * Validate an owned SVG control without a browser or provider. The same SVG is rasterized twice at
 * each size with system fonts disabled and only vendored fonts available; mismatched hashes are a
 * release-blocking determinism failure.
 */
export function inspectBenchPositiveControlSvg(
  svg: string,
  spec: BenchPositiveControlSpec,
  rasterWidths: readonly number[] = [128, 256, 512],
  projectionTargets: readonly BenchPositiveControlTarget[] = BENCH_POSITIVE_CONTROL_TARGETS,
): BenchPositiveControlReport {
  const findings: BenchPositiveControlFinding[] = []
  const sha256 = digest(svg)
  const viewBoxMatch = svg.match(/\bviewBox=["']\s*(-?[0-9.]+)[ ,]+(-?[0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)\s*["']/i)
  const viewBox = viewBoxMatch
    ? viewBoxMatch.slice(1, 5).map(Number) as [number, number, number, number]
    : [0, 0, 0, 0] as [number, number, number, number]
  const width = numberAttr(svg, 'width') ?? viewBox[2]
  const height = numberAttr(svg, 'height') ?? viewBox[3]
  const paths = count(svg, 'path')
  const groups = count(svg, 'g')
  const filters = count(svg, 'filter')
  const gradients = count(svg, 'linearGradient') + count(svg, 'radialGradient')
  const liveText = count(svg, 'text')
  const elements = [...svg.matchAll(/<(?!\/|!|\?)[a-z][a-z0-9:-]*\b/gi)].length

  if (!/^\s*<svg\b/i.test(svg)) findings.push({ severity: 'error', code: 'not-svg', message: 'Control is not an SVG document.' })
  if (viewBox[2] <= 0 || viewBox[3] <= 0) findings.push({ severity: 'error', code: 'missing-viewbox', message: 'Control must declare a positive viewBox.' })
  if (svg.length > 256_000) findings.push({ severity: 'error', code: 'byte-budget', message: 'Control exceeds the 256 KB source budget.' })
  if (elements > 5_000) findings.push({ severity: 'error', code: 'element-budget', message: 'Control exceeds the 5,000-element budget.' })
  if (/<(?:script|foreignObject)\b/i.test(svg)) findings.push({ severity: 'error', code: 'active-content', message: 'Control contains forbidden active or foreign content.' })
  if (/\son[a-z]+\s*=/i.test(svg)) findings.push({ severity: 'error', code: 'event-handler', message: 'Control contains an inline event handler.' })
  if (hasUnsafeExternalReference(svg)) {
    findings.push({ severity: 'error', code: 'external-reference', message: 'Control references an external resource.' })
  }
  const ids = [...svg.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]!)
  if (new Set(ids).size !== ids.length) findings.push({ severity: 'error', code: 'duplicate-id', message: 'Control contains duplicate SVG ids.' })
  if (spec.expectedSvgSha256 && sha256 !== spec.expectedSvgSha256) findings.push({ severity: 'error', code: 'source-drift', message: 'Control source hash differs from the approved digest.' })
  if (paths < (spec.minimumPaths ?? 1)) findings.push({ severity: 'error', code: 'path-evidence', message: `Control has ${paths} paths; expected at least ${spec.minimumPaths ?? 1}.` })
  if (filters < (spec.minimumFilters ?? 0)) findings.push({ severity: 'error', code: 'filter-evidence', message: `Control has ${filters} filters; expected at least ${spec.minimumFilters ?? 0}.` })
  if (liveText > 0) findings.push({ severity: 'warning', code: 'live-text', message: `${liveText} live text nodes require the vendored-font raster policy.` })

  const fonts = { loadSystemFonts: false, fontFiles: vendoredFontFiles(), defaultFontFamily: 'Inter' }
  // Do not hand an unsafe or drifted document to the rasterizer. This keeps validation itself from
  // becoming the external-resource fetch surface it is meant to prevent.
  const structurallyAccepted = !findings.some((finding) => finding.severity === 'error')
  const rasters = structurallyAccepted ? rasterWidths.map((rasterWidth) => {
    const first = rasterize(svg, { width: rasterWidth, fonts })
    const second = rasterize(svg, { width: rasterWidth, fonts })
    const firstDigest = digest(first)
    const repeatSha256 = digest(second)
    const dimensions = pngDimensions(first)
    const deterministic = firstDigest === repeatSha256
    if (!deterministic) findings.push({ severity: 'error', code: 'raster-nondeterminism', message: `Repeated ${rasterWidth}px rasters differ.` })
    if (dimensions.width !== rasterWidth) findings.push({ severity: 'error', code: 'raster-width', message: `Requested ${rasterWidth}px but received ${dimensions.width}px.` })
    return Object.freeze({ width: dimensions.width, height: dimensions.height, bytes: first.byteLength, sha256: firstDigest, repeatSha256, deterministic })
  }) : []
  const cropSafeRegion = spec.cropSafeRegion ?? [0.28, 0.28, 0.44, 0.44] as const
  const projections = structurallyAccepted ? projectionTargets.map((target) => {
    const cropSafeRegionVisible = isCropSafeRegionVisible(cropSafeRegion, viewBox, target)
    if (!cropSafeRegionVisible) findings.push({ severity: 'error', code: 'unsafe-crop', message: `${target.id} crops the declared safe region.` })
    const first = rasterizeBenchPositiveControlProjection(svg, target, { fonts })
    const second = rasterizeBenchPositiveControlProjection(svg, target, { fonts })
    const firstDigest = digest(first)
    const repeatSha256 = digest(second)
    const dimensions = pngDimensions(first)
    const deterministic = firstDigest === repeatSha256
    if (!deterministic) findings.push({ severity: 'error', code: 'projection-nondeterminism', message: `Repeated ${target.id} projections differ.` })
    if (dimensions.width !== target.width || dimensions.height !== target.height) {
      findings.push({ severity: 'error', code: 'projection-dimensions', message: `${target.id} produced ${dimensions.width}x${dimensions.height}; expected ${target.width}x${target.height}.` })
    }
    return Object.freeze({
      targetId: target.id,
      mode: target.mode,
      width: dimensions.width,
      height: dimensions.height,
      bytes: first.byteLength,
      sha256: firstDigest,
      repeatSha256,
      deterministic,
      cropSafeRegionVisible,
    })
  }) : []

  return Object.freeze({
    schemaVersion: BENCH_POSITIVE_CONTROL_SCHEMA_VERSION,
    controlId: spec.id,
    familyId: spec.familyId,
    registerId: spec.registerId,
    accepted: !findings.some((finding) => finding.severity === 'error'),
    svg: Object.freeze({ sha256, bytes: Buffer.byteLength(svg), width, height, viewBox: Object.freeze(viewBox), elements, paths, groups, filters, gradients, liveText }),
    rasters: Object.freeze(rasters),
    projections: Object.freeze(projections),
    findings: Object.freeze(findings),
  })
}
