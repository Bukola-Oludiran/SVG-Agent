// Deterministic median-cut colour quantization — derive a small palette from a part's opaque pixels so
// the tracer can emit a few colour LAYERS (an actual illustration), not one flat silhouette. No
// randomness: boxes split on their longest channel at the median, so the same cutout always yields the
// same palette (the bench determinism standard). The heavy fidelity tier (vtracer) plugs in elsewhere.

export type RGB = readonly [number, number, number]

interface Box {
  pixels: RGB[]
}

function channelRange(pixels: RGB[]): { ch: 0 | 1 | 2; range: number } {
  let lo = [255, 255, 255], hi = [0, 0, 0]
  for (const p of pixels) {
    for (let c = 0; c < 3; c++) {
      if (p[c]! < lo[c]!) lo[c] = p[c]!
      if (p[c]! > hi[c]!) hi[c] = p[c]!
    }
  }
  let ch: 0 | 1 | 2 = 0, range = -1
  for (let c = 0 as 0 | 1 | 2; c < 3; c = (c + 1) as 0 | 1 | 2) {
    const r = hi[c]! - lo[c]!
    if (r > range) { range = r; ch = c }
  }
  return { ch, range }
}

function averageColor(pixels: RGB[]): RGB {
  let r = 0, g = 0, b = 0
  for (const p of pixels) { r += p[0]; g += p[1]; b += p[2] }
  const n = Math.max(1, pixels.length)
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
}

/** Median-cut a sample set into ≤k average colours. Deterministic (stable sort on the longest channel). */
export function medianCut(samples: RGB[], k: number): RGB[] {
  if (samples.length === 0) return []
  let boxes: Box[] = [{ pixels: samples }]
  while (boxes.length < k) {
    // split the box with the largest single-channel range
    let bi = -1, bestRange = -1
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i]!.pixels.length < 2) continue
      const { range } = channelRange(boxes[i]!.pixels)
      if (range > bestRange) { bestRange = range; bi = i }
    }
    if (bi < 0 || bestRange <= 0) break // every box is uniform / single-pixel — can't split further
    const box = boxes[bi]!
    const { ch } = channelRange(box.pixels)
    const sorted = box.pixels.slice().sort((p, q) => p[ch]! - q[ch]! || p[0]! - q[0]! || p[1]! - q[1]! || p[2]! - q[2]!)
    const mid = sorted.length >> 1
    boxes = boxes.slice(0, bi).concat({ pixels: sorted.slice(0, mid) }, { pixels: sorted.slice(mid) }, boxes.slice(bi + 1))
  }
  return boxes.filter((b) => b.pixels.length > 0).map((b) => averageColor(b.pixels))
}

/** Index of the nearest palette colour (squared L2). */
export function nearest(palette: RGB[], r: number, g: number, b: number): number {
  let bi = 0, best = Infinity
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i]!
    const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2
    if (d < best) { best = d; bi = i }
  }
  return bi
}

export function rgbToHex(c: RGB): string {
  const h = (n: number) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, '0')
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`
}
