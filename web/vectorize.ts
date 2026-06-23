// Vectorize Studio — the Picasso raster→vector lane wired into the web app. A procedural multi-color
// "part" (the kind the ASA-V5 decomposition emits) is traced into editable Sanji IR and compiled to SVG,
// live in the browser. Controls: colour-layer count + smooth (cubic béziers) vs polygon. Uses the
// REFERENCE tracer (deterministic, browser-safe); the higher-fidelity vtracer backend is node-only (CLI /
// agent.vectorize({engine:'vtracer'})). Imports the specific modules directly — NOT the vectorize index,
// which re-exports the native (node-only) vtracer backend. compileToSvg runs in the browser (no resvg).
import { vectorizeParts } from '../src/vectorize/vectorize'
import { compileToSvg } from '../src/compile/resolve'
import type { PixelSource, TracePart } from '../src/vectorize'

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
const stage = $<HTMLDivElement>('stage')
const status = $('status')

/** A procedural multi-colour part: a blue body, a teal belly band, and a warm head accent — distinct
 *  colour regions so the tracer recovers real LAYERS (not a flat silhouette). */
function samplePart(size = 120): PixelSource {
  const data = new Uint8ClampedArray(size * size * 4)
  const c = size / 2
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c
    const r = Math.hypot(dx, dy)
    if (r > c - 4) continue // outside the blob
    const i = (y * size + x) * 4
    let col: [number, number, number] = [60, 110, 210] // body blue
    if (dy < -c * 0.25 && r < c * 0.6) col = [235, 170, 70] // head accent (upper)
    else if (Math.abs(dy - c * 0.25) < c * 0.16) col = [60, 200, 180] // belly band (teal)
    data[i] = col[0]; data[i + 1] = col[1]; data[i + 2] = col[2]; data[i + 3] = 255
  }
  return { data, width: size, height: size }
}

const part = samplePart()

// Draw the source raster to the left canvas for reference.
function paintRaster(): void {
  const cv = $<HTMLCanvasElement>('raster')
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(part.width, part.height)
  img.data.set(part.data)
  ctx.putImageData(img, 0, 0)
}

function revectorize(): void {
  const colors = Number($<HTMLInputElement>('colors').value)
  const smooth = $<HTMLInputElement>('smooth').checked
  const parts: TracePart[] = [{ name: 'critter', drawOrder: 0, cutout: part }]
  const doc = vectorizeParts(parts, { colors, smooth, simplifyTol: 1, minRegionPx: 8 })
  const { svg } = compileToSvg(doc)
  stage.innerHTML = svg // our own deterministic compiler over hardcoded content → trusted
  const paths = stage.querySelectorAll('path').length
  const groups = doc.root.children.length
  status.textContent = `${groups} part group(s) · ${paths} path(s) · ${colors} colours · ${smooth ? 'béziers' : 'polygons'}`
  const w = window as unknown as Record<string, unknown>
  w.__doc = doc
  w.__svg = svg
  w.__pathCount = paths
}

paintRaster()
$<HTMLInputElement>('colors').addEventListener('input', () => { $('colorsV').textContent = $<HTMLInputElement>('colors').value })
$<HTMLInputElement>('colors').addEventListener('change', revectorize)
$<HTMLInputElement>('smooth').addEventListener('change', revectorize)
revectorize()
;(window as unknown as Record<string, unknown>).__revectorize = revectorize
;(window as unknown as Record<string, unknown>).__ready = true
