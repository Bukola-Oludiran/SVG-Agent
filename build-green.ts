// Build the green Sarta logo with a DEEP forest green on light, but a brightened
// green on the dark variant (the mechanical darken() lifts anything <luma45 to white,
// which would nuke a deep green). Everything else reuses the tested pipeline.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { SvgAgent } from './src/engine'
import { validateDocument } from './src/ir/schema'
import { fitToFrame } from './src/design/critique'

const DEEP = '#1B7A45'   // deep forest green (light / main)
const BRIGHT = '#46C083' // same hue, lifted so it survives on the dark canvas
const outDir = 'dist-spool-green'
mkdirSync(resolve(process.cwd(), outDir), { recursive: true })

const base = JSON.parse(readFileSync(resolve(process.cwd(), 'dist-spool-final/ir.json'), 'utf8'))
const deep = structuredClone(base); deep.palette.terracotta.value = DEEP
const forDark = structuredClone(base); forDark.palette.terracotta.value = BRIGHT

const agent = new SvgAgent()
const fit = (s: string) => fitToFrame(agent.optimize(s))
const compile = (doc: any) => { const v = validateDocument(doc); if (!v.ok || !v.doc) throw new Error('invalid IR: ' + v.error); return v.doc }

const deepDoc = compile(deep)
writeFileSync(resolve(outDir, 'ir.json'), JSON.stringify(deepDoc, null, 2))
writeFileSync(resolve(outDir, 'logo.svg'), fit(agent.compile(deepDoc).svg))

// light / mono / duotone / favicon come straight from the deep doc.
for (const v of agent.variations(deepDoc)) {
  if (v.name === 'dark') continue
  writeFileSync(resolve(outDir, `logo.${v.name}.svg`), fit(v.svg))
}
// dark comes from the brightened doc so the green stays green on black.
const dark = agent.variations(compile(forDark)).find((v) => v.name === 'dark')!
writeFileSync(resolve(outDir, 'logo.dark.svg'), fit(dark.svg))

console.error(`wrote ${outDir}: deep ${DEEP} (light) + bright ${BRIGHT} (dark)`)
