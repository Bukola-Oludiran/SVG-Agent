// Run from the repository root with node --import tsx scripts/mesh-study.mts.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from '@playwright/test'
import { compileToSvg } from '../src/compile/resolve'
import { renderIsolated } from '../src/raster/isolated'
import { xmlToDocument } from '../src/ir/xml'
import { compileMesh, type GradientMesh } from '../src/illustration/mesh'
import type { Shape } from '../src/ir/types'

const width = 2048
const source = xmlToDocument(readFileSync('examples/illustration/phase-6/kestrel-light.xml', 'utf8'))
function find(s: Shape): GradientMesh | undefined {
  if (s.kind !== 'group') return
  if (s.id === 'skin-turn') return s.mesh
  for (const child of s.children) {
    const mesh = find(child)
    if (mesh) return mesh
  }
}
const mesh = find(source.root)!
const { columns, rows } = mesh
const { parts, defs, report } = compileMesh('study', mesh)
if (report.mode !== 'mesh') throw Error('Expected the curved mesh')
const { svg } = compileToSvg({ size: width, root: { kind: 'group', children: parts }, defs })
const native = renderIsolated(svg, { width, raw: true })
const browser = await chromium.launch()
const version = browser.version()
const chromiumPixels = await (async () => {
  try {
    const page = await browser.newPage()
    const pixels = await page.evaluate(
      async ({ width, uri }) => {
        const image = new Image()
        image.src = uri
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = width
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, width, width).data
        let bytes = ''
        for (let i = 0; i < data.length; i += 16384)
          bytes += String.fromCharCode(...data.subarray(i, i + 16384))
        return btoa(bytes)
      },
      { width, uri: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') },
    )
    return Buffer.from(pixels, 'base64')
  } finally {
    await browser.close()
  }
})()

// Evaluate Hermite rows directly, without the compiler, SVG gradients or band approximations.
// Each reference pixel covers four independent samples on a 4096 by 4096 grid.
function atX(x: number) {
  const right = columns.findIndex((v) => v >= x),
    left = right - 1
  const h = columns[right]! - columns[left]!,
    t = (x - columns[left]!) / h
  return rows.map((row) => {
    const a = row[left]!,
      b = row[right]!
    const y =
      a.y * (1 - 3 * t * t + 2 * t * t * t) +
      b.y * t * t * (3 - 2 * t) +
      h * t * (1 - t) * ((1 - t) * a.slope - t * b.slope)
    const rgb = [1, 3, 5].map(
      (i) => parseInt(a.color.slice(i, i + 2), 16) * (1 - t) + parseInt(b.color.slice(i, i + 2), 16) * t,
    )
    return { y, rgb }
  })
}
function metrics() {
  let sum = 0,
    worst = 0,
    count = 0,
    seamMax = 0,
    minAlpha = 255
  const histogram = new Uint32Array(256)
  function add(buffer: Buffer, index: number, rgb: number[], seam: boolean) {
    minAlpha = Math.min(minAlpha, buffer[index + 3]!)
    for (let i = 0; i < 3; i++) {
      const e = Math.abs(buffer[index + i]! - Math.round(rgb[i]!))
      sum += e
      count++
      worst = Math.max(worst, e)
      if (seam) seamMax = Math.max(seamMax, e)
      histogram[e] = histogram[e]! + 1
    }
  }
  function finish() {
    let n = 0
    const p99 = histogram.findIndex((v) => (n += v) >= count * 0.99)
    return { mean: sum / count, p99, worst, seamMax, minAlpha, pixels: count / 3 }
  }
  return { add, finish }
}
const a = metrics(),
  b = metrics()
const scale = width / 2
for (let i = 0; i < width; i++) {
  const x = (i + 0.5) / scale - 1
  if (x <= columns[0]! + 2 / scale || x >= columns.at(-1)! - 2 / scale) continue
  const vertical = columns.some((u) => Math.abs(x - u) < 2 / scale)
  const lines = [atX(x - 0.25 / scale), atX(x + 0.25 / scale)]
  for (let j = 0; j < width; j++) {
    const y = 1 - (j + 0.5) / scale
    if (y <= rows[0]![0]!.y + 2 / scale || y >= rows.at(-1)![0]!.y - 2 / scale) continue
    const rgb = [0, 0, 0]
    let seam = vertical
    for (const line of lines) {
      if (line.some((q) => Math.abs(q.y - y) < 2 / scale)) seam = true
      for (const offset of [-0.25, 0.25]) {
        const sample = y + offset / scale
        const k = line.findIndex((p) => p.y >= sample)
        const lo = line[k - 1]!,
          hi = line[k]!,
          t = (sample - lo.y) / (hi.y - lo.y)
        for (let c = 0; c < 3; c++) rgb[c]! += 0.25 * (lo.rgb[c]! * (1 - t) + hi.rgb[c]! * t)
      }
    }
    const index = (j * width + i) * 4
    a.add(native.bytes, index, rgb, seam)
    b.add(chromiumPixels, index, rgb, seam)
  }
}
const resvg = a.finish(),
  chrome = b.finish()
console.log(
  JSON.stringify(
    {
      width,
      reference: width * 2,
      report,
      svgBytes: Buffer.byteLength(svg),
      resvg: { version: createRequire(import.meta.url)('@resvg/resvg-js/package.json').version, ...resvg },
      chromium: { version, ...chrome },
    },
    null,
    2,
  ),
)
for (const m of [resvg, chrome])
  if (m.pixels < 750000 || m.mean > 1.5 || m.p99 > 4 || m.seamMax > 7 || m.minAlpha < 255)
    throw Error('Mesh comparison outside limits')
