// Deterministic rebuild of the full asset set from a hand-edited ir.json.
// Mirrors cli.ts `generate` finalize: compile -> optimize -> fitToFrame, plus variations.
//   npx tsx build-ir.ts <ir.json> <outDir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SvgAgent } from './src/engine'
import { validateDocument } from './src/ir/schema'
import { fitToFrame } from './src/design/critique'

const [irPath, outDir] = process.argv.slice(2)
if (!irPath || !outDir) { console.error('usage: build-ir.ts <ir.json> <outDir>'); process.exit(1) }
mkdirSync(resolve(process.cwd(), outDir), { recursive: true })

const data = JSON.parse(readFileSync(resolve(process.cwd(), irPath), 'utf8'))
const v = validateDocument(data)
if (!v.ok || !v.doc) { console.error('invalid IR:', v.error); process.exit(1) }
const doc = v.doc
const agent = new SvgAgent()

const fit = (s: string) => fitToFrame(agent.optimize(s))
const { svg, warnings } = agent.compile(doc)
writeFileSync(resolve(outDir, 'logo.svg'), fit(svg))
writeFileSync(resolve(outDir, 'ir.json'), JSON.stringify(doc, null, 2))
for (const variant of agent.variations(doc)) {
  writeFileSync(resolve(outDir, `logo.${variant.name}.svg`), fit(variant.svg))
}
console.error(`wrote ${outDir}/logo.svg + variations${warnings.length ? ` (warnings: ${warnings.join('; ')})` : ''}`)
