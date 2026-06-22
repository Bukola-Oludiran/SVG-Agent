// The reference tracer: a cutout → back-to-front colour LAYERS. Opaque pixels are quantized (median-cut)
// into a small palette; each palette colour's coverage is crack-traced into hole-aware contours and
// simplified. Layers are ordered largest-area-first so small detail colours paint OVER big regions —
// a flat-design illustration made of named, editable vector parts. Deterministic; no model / key / GPU.

import { medianCut, nearest, rgbToHex, type RGB } from './quantize'
import { simplifyClosed, signedArea, traceContours } from './raster-trace'
import type { ColorLayer, PixelSource, Tracer } from './types'

const PALETTE_SAMPLE_CAP = 4096 // subsample opaque pixels for the palette (full image still gets assigned)

/** Collect opaque-pixel RGB samples (subsampled to a cap) for the palette. */
function sampleOpaque(cutout: PixelSource, aThresh: number): RGB[] {
  const { data, width, height } = cutout
  const n = width * height
  const opaque: number[] = []
  for (let i = 0; i < n; i++) if ((data[i * 4 + 3] ?? 0) / 255 >= aThresh) opaque.push(i)
  const step = Math.max(1, Math.floor(opaque.length / PALETTE_SAMPLE_CAP))
  const samples: RGB[] = []
  for (let s = 0; s < opaque.length; s += step) {
    const j = opaque[s]! * 4
    samples.push([data[j]!, data[j + 1]!, data[j + 2]!])
  }
  return samples
}

/** The deterministic reference Tracer (median-cut colour layers + crack-traced contours). */
export const layeredTracer: Tracer = (cutout, opts) => {
  const { data, width, height } = cutout
  const aThresh = opts.alphaThreshold ?? 0.5
  const k = Math.max(1, opts.colors ?? 5)
  const tol = opts.simplifyTol ?? 1
  const minArea = opts.minRegionPx ?? 6

  const palette = medianCut(sampleOpaque(cutout, aThresh), k)
  if (palette.length === 0) return []

  // assign every opaque pixel to its nearest palette colour
  const labels = new Int16Array(width * height).fill(-1)
  for (let i = 0; i < width * height; i++) {
    const a = (data[i * 4 + 3] ?? 0) / 255
    if (a < aThresh) continue
    labels[i] = nearest(palette, data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!)
  }

  const built: { layer: ColorLayer; area: number }[] = []
  const mask = new Uint8Array(width * height)
  for (let c = 0; c < palette.length; c++) {
    for (let i = 0; i < mask.length; i++) mask[i] = labels[i] === c ? 1 : 0
    const loops = traceContours(mask, width, height)
      .map((loop) => simplifyClosed(loop, tol))
      .filter((loop) => Math.abs(signedArea(loop)) >= minArea)
    if (loops.length === 0) continue
    const area = loops.reduce((s, loop) => s + Math.abs(signedArea(loop)), 0)
    built.push({ layer: { fill: rgbToHex(palette[c]!), contours: loops }, area })
  }
  // largest area first → small detail colours composite on top
  built.sort((a, b) => b.area - a.area)
  return built.map((b) => b.layer)
}
