// The vtracer Tracer backend — a higher-fidelity alternative to the reference median-cut tracer
// (trace.ts). VTracer (visioncortex, via @neplex/vectorizer) does hierarchical color clustering + region
// detection that beats flat median-cut on color-rich subjects. We run it in POLYGON mode (so the output
// is straight-line contours) and feed those through the SAME downstream curve-fit as the reference
// tracer — so this backend only swaps the COLOR-LAYERING + boundary detection, keeping one smoothing path.
//
// @neplex/vectorizer is a native (napi) module → NODE-ONLY (the reference tracer stays the browser/default
// path). It loads lazily and FAILS LOUD (MissingVtracerError) if unavailable, so a missing/native-incompat
// install never silently degrades. The SVG→ColorLayer parser is pure + deterministic (fixture-tested).

import { createRequire } from 'node:module'
import type { ColorLayer, Pt, Tracer } from './types'

export class MissingVtracerError extends Error {
  constructor(cause?: unknown) {
    super('@neplex/vectorizer could not be loaded (it is a native node-only module). Install it, or use the reference tracer (layeredTracer).')
    this.name = 'MissingVtracerError'
    if (cause instanceof Error) this.cause = cause
  }
}

type VtracerModule = {
  vectorizeRawSync: (source: Buffer, args: { width: number; height: number }, config?: unknown) => string
  ColorMode: { Color: number; Binary: number }
  Hierarchical: { Stacked: number; Cutout: number }
  PathSimplifyMode: { Polygon: number; Spline: number; None: number }
}

let cached: VtracerModule | null | undefined
function loadVtracer(): VtracerModule {
  if (cached === null) throw new MissingVtracerError()
  if (cached) return cached
  try {
    cached = createRequire(import.meta.url)('@neplex/vectorizer') as VtracerModule
    return cached
  } catch (e) {
    cached = null
    throw new MissingVtracerError(e)
  }
}

/** Parse ONE `d` attribute (polygon mode: only M/L/Z) into closed contours, applying a translate offset.
 *  Each `M…Z` (or `M…M…`) starts a new contour; coords may be comma- or space-separated. Curves (C) are
 *  not expected in polygon mode and are ignored defensively. */
export function parsePolygonPath(d: string, ox: number, oy: number): Pt[][] {
  const contours: Pt[][] = []
  let cur: Pt[] = []
  const tokens = d.match(/[MLZmlz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? []
  let i = 0
  while (i < tokens.length) {
    const t = tokens[i++]!
    const cmd = t.toUpperCase()
    if (cmd === 'M' || cmd === 'L') {
      const x = Number(tokens[i++]) + ox
      const y = Number(tokens[i++]) + oy
      if (cmd === 'M') {
        if (cur.length) contours.push(cur)
        cur = []
      }
      if (Number.isFinite(x) && Number.isFinite(y)) cur.push({ x, y })
    } else if (cmd === 'Z') {
      if (cur.length) contours.push(cur)
      cur = []
    }
  }
  if (cur.length) contours.push(cur)
  // drop degenerate (<3-vertex) contours — they can't enclose area.
  return contours.filter((c) => c.length >= 3)
}

/** Parse a vtracer SVG into back-to-front color layers (emission order = paint order). Pure + deterministic. */
export function parseVtracerSvg(svg: string): ColorLayer[] {
  const layers: ColorLayer[] = []
  for (const m of svg.matchAll(/<path\b[^>]*?>/g)) {
    const tag = m[0]
    const fill = (tag.match(/fill="(#[0-9A-Fa-f]{6})"/)?.[1] ?? '#000000').toUpperCase()
    const tr = tag.match(/translate\(\s*(-?\d*\.?\d+)\s*[ ,]\s*(-?\d*\.?\d+)\s*\)/)
    const ox = tr ? Number(tr[1]) : 0
    const oy = tr ? Number(tr[2]) : 0
    const d = tag.match(/\bd="([^"]*)"/)?.[1] ?? ''
    const contours = parsePolygonPath(d, ox, oy)
    if (contours.length) layers.push({ fill, contours })
  }
  return layers
}

/** Build the vtracer config from our VectorizeOptions (the knobs that map cleanly; the rest use VTracer's
 *  defaults). minRegionPx → filterSpeckle (≈ side length of the speckle area). */
function vtracerConfig(vt: VtracerModule, opts: { minRegionPx?: number }): Record<string, unknown> {
  const filterSpeckle = Math.max(0, Math.round(Math.sqrt(opts.minRegionPx ?? 6)))
  return {
    colorMode: vt.ColorMode.Color,
    hierarchical: vt.Hierarchical.Stacked,
    mode: vt.PathSimplifyMode.Polygon, // straight-line contours → our curve-fit smooths them downstream
    filterSpeckle,
    colorPrecision: 8,
    layerDifference: 12,
    cornerThreshold: 60,
    lengthThreshold: 4,
    spliceThreshold: 45,
    maxIterations: 10,
    pathPrecision: 2,
  }
}

/** The vtracer-backed Tracer (node-only). Higher-fidelity color layering; the contours are polygon loops
 *  that the existing curve-fit smooths. Throws MissingVtracerError if the native module is unavailable. */
export const vtracerTracer: Tracer = (cutout, opts) => {
  const vt = loadVtracer()
  const { data, width, height } = cutout
  const src = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  const svg = vt.vectorizeRawSync(src, { width, height }, vtracerConfig(vt, opts))
  return parseVtracerSvg(svg)
}
