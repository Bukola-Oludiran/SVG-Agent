// Shared compile helper for the AKILI logo iteration workflow.
// Usage (run from the svg-agent repo root):
//   npx tsx akili_compile.mjs <in.xml> <out.svg> [out.png]
// Imports are relative to THIS file (repo root), so cwd doesn't matter for resolution,
// but run via `npx tsx` from the repo so tsx + node_modules resolve.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { xmlToDocument } from './src/ir/xml.ts'
import { compileToSvg } from './src/compile/resolve.ts'
import { optimize } from './src/finalize/optimize.ts'
import { rasterize } from './src/raster/rasterize.ts'

const [, , inXml, outSvg, outPng] = process.argv
if (!inXml || !outSvg) {
  console.error('usage: npx tsx akili_compile.mjs <in.xml> <out.svg> [out.png]')
  process.exit(1)
}
const xml = readFileSync(resolve(inXml), 'utf8')
const doc = xmlToDocument(xml) // throws on invalid XML/IR — caller sees the reason
const { svg, warnings } = compileToSvg(doc)
writeFileSync(resolve(outSvg), optimize(svg))
if (outPng) writeFileSync(resolve(outPng), Buffer.from(rasterize(svg, { width: 512, background: '#ffffff' })))
if (warnings.length) console.error('warnings:', warnings.join('; '))
console.error('ok ->', outSvg, outPng || '')
