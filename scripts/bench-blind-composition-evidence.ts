import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import {
  BLIND_COMPOSITION_SCHEMA_VERSION,
  BlindCompositionEvidenceSchema,
  blindEvidenceIdForSvg,
} from '../src/agent/blind-composition'
import { compositionPlanSha256, parseCompositionPlan } from '../src/agent/composition'
import { rasterize } from '../src/raster/rasterize'

function requiredOption(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.slice(2).find((item) => item.startsWith(prefix))?.slice(prefix.length)
  if (!value) throw new Error(`--${name} is required`)
  return value
}

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const data = Buffer.from(bytes)
  if (data.toString('ascii', 1, 4) !== 'PNG') throw new Error('Rasterizer did not return a PNG.')
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

const svgPath = resolve(requiredOption('svg'))
const planPath = resolve(requiredOption('plan'))
const outputDirectory = resolve(requiredOption('output-directory'))
const svg = readFileSync(svgPath, 'utf8')
const plan = parseCompositionPlan(JSON.parse(readFileSync(planPath, 'utf8')))
const evidenceId = blindEvidenceIdForSvg(svg)
const reviewDirectory = resolve(outputDirectory, 'review', evidenceId)
const privateDirectory = resolve(outputDirectory, 'private')
mkdirSync(reviewDirectory, { recursive: true })
mkdirSync(privateDirectory, { recursive: true })

const images = [
  { role: 'primary' as const, filename: 'frame-primary.png' as const, width: 768 },
  { role: 'thumbnail' as const, filename: 'frame-thumbnail.png' as const, width: 256 },
].map((spec) => {
  const bytes = rasterize(svg, { width: spec.width, background: '#ffffff' })
  const size = pngSize(bytes)
  writeFileSync(resolve(reviewDirectory, spec.filename), bytes)
  return {
    role: spec.role,
    filename: spec.filename,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    ...size,
  }
})

const evidence = BlindCompositionEvidenceSchema.parse({
  schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
  evidenceId,
  images,
})
writeFileSync(resolve(reviewDirectory, 'evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`)

// This linkage is deliberately outside the reviewer packet. It contains digests, not semantic
// labels or source paths; the orchestrator uses it only after the blind report is complete.
writeFileSync(resolve(privateDirectory, `${evidenceId}.json`), `${JSON.stringify({
  schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
  evidenceId,
  sourceSvgSha256: createHash('sha256').update(svg).digest('hex'),
  planSha256: compositionPlanSha256(plan),
}, null, 2)}\n`)

console.log(JSON.stringify({
  evidenceId,
  reviewerDirectory: reviewDirectory,
  evidenceManifest: basename(resolve(reviewDirectory, 'evidence.json')),
  semanticMetadataExposed: false,
}, null, 2))
