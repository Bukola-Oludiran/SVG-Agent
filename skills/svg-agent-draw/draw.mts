// draw — compile a MoonXML (or JSON IR) document with SVG-Agent's provider-free
// compiler and rasterize it for inspection. No API key; fully deterministic.
//
//   draw.sh <design.xml|ir.json> <outDir> [pngSize=512]
//
// Writes <outDir>/{ir.json, out.svg, out.png, thumb.png} and prints a JSON status line.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const agentDir = process.env.SVG_AGENT_DIR
if (!agentDir) throw new Error('SVG_AGENT_DIR is not set (draw.sh sets it).')
const load = (rel: string) => import(pathToFileURL(join(agentDir, rel)).href)

const [inPath, outDir, sizeArg] = process.argv.slice(2)
if (!inPath || !outDir) {
  console.error('usage: draw.sh <design.xml|ir.json> <outDir> [pngSize]')
  process.exit(2)
}
const size = Number(sizeArg ?? 512)

// Convert alpha runs to unit-height bars. Avoid an unbounded filter surface.
async function silhouettePng(svg: string) {
  const { renderIsolated } = await load('src/raster/isolated.ts')
  const { width, height, bytes } = renderIsolated(svg, {
    width: 256,
    raw: true,
  })
  let d = ''
  for (let y = 0; y < height; y++) {
    const ink = (x: number) => x < width && bytes[4 * (y * width + x) + 3] > 0
    for (let x = 0; x < width;) {
      if (!ink(x)) {
        x++
        continue
      }
      const start = x
      while (ink(x)) x++
      d += 'M' + start + ' ' + y + 'H' + x + 'v1H' + start + 'Z'
    }
  }
  return renderIsolated(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><path d="' +
      d +
      '"/></svg>',
    { width, background: '#fff' },
  ).bytes
}

try {
  const { xmlToDocument } = await load('src/ir/xml.ts')
  const { compileToSvg } = await load('src/compile/resolve.ts')
  const { rasterize } = await load('src/raster/rasterize.ts')

  const source = readFileSync(inPath, 'utf8')
  const doc = inPath.endsWith('.json')
    ? JSON.parse(source)
    : xmlToDocument(source)
  const { svg, warnings } = compileToSvg(doc)

  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'ir.json'), JSON.stringify(doc, null, 2))
  writeFileSync(join(outDir, 'out.svg'), svg)
  writeFileSync(join(outDir, 'out.png'), rasterize(svg, { width: size }))
  writeFileSync(join(outDir, 'thumb.png'), rasterize(svg, { width: 96 }))
  // Silhouette test: every inked pixel solid black on white. A character should still read as its
  // pose here. Skipped for documents with a background, where everything would turn black.
  const silhouette = doc.background
    ? undefined
    : resolve(outDir, 'silhouette.png')
  if (silhouette) writeFileSync(silhouette, await silhouettePng(svg))
  console.log(
    JSON.stringify({
      ok: true,
      warnings,
      svgBytes: svg.length,
      png: resolve(outDir, 'out.png'),
      thumb: resolve(outDir, 'thumb.png'),
      ...(silhouette ? { silhouette } : {}),
      svg: resolve(outDir, 'out.svg'),
    }),
  )
} catch (err) {
  console.log(
    JSON.stringify({
      ok: false,
      error: String((err as Error)?.message ?? err),
    }),
  )
  process.exit(1)
}
