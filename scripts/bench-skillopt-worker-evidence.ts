import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  BLIND_COMPOSITION_SCHEMA_VERSION,
  BlindCompositionEvidenceSchema,
  compileBlindViewerPrompt,
} from '../src/agent/blind-composition'
import { canonicalJsonSha256 } from '../src/agent/canonical-json'
import { SkillOptAuthorPacketSchema } from '../src/agent/skillopt-author-worker'
import { rasterize } from '../src/raster/rasterize'

const [packetInput, workerInput, outputInput] = process.argv.slice(2)
if (!packetInput || !workerInput || !outputInput) {
  throw new Error('Usage: bench-skillopt-worker-evidence <packet.json> <worker-output> <evidence-output>')
}
const sha = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const packet = SkillOptAuthorPacketSchema.parse(JSON.parse(readFileSync(resolve(packetInput), 'utf8')))
const worker = resolve(workerInput)
const result = JSON.parse(readFileSync(resolve(worker, 'worker-result.json'), 'utf8')) as {
  jobId: string
  documentSha256: string
  svgSha256: string
}
const document = JSON.parse(readFileSync(resolve(worker, 'ir.json'), 'utf8'))
const svg = readFileSync(resolve(worker, 'logo.svg'), 'utf8')
if (result.jobId !== packet.jobId) throw new Error('Worker result belongs to another author packet.')
if (result.documentSha256 !== canonicalJsonSha256(document)) throw new Error('Worker document digest is invalid.')
if (result.svgSha256 !== sha(svg)) throw new Error('Worker SVG digest is invalid.')

const evidenceId = `blind-${randomBytes(16).toString('hex')}`
const output = resolve(outputInput)
const review = resolve(output, 'review', evidenceId)
const privateDirectory = resolve(output, 'private')
mkdirSync(review, { recursive: true })
mkdirSync(privateDirectory, { recursive: true })
const images = [
  { role: 'primary' as const, filename: 'frame-primary.png' as const, width: 768 },
  { role: 'thumbnail' as const, filename: 'frame-thumbnail.png' as const, width: 256 },
].map((spec) => {
  const png = rasterize(svg, { width: spec.width, background: '#ffffff' })
  const buffer = Buffer.from(png)
  writeFileSync(resolve(review, spec.filename), png)
  return {
    role: spec.role,
    filename: spec.filename,
    sha256: sha(png),
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  }
})
const evidence = BlindCompositionEvidenceSchema.parse({
  schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
  evidenceId,
  images,
})
const manifest = `${JSON.stringify(evidence, null, 2)}\n`
const viewerPrompt = compileBlindViewerPrompt(evidence)
writeFileSync(resolve(review, 'evidence.json'), manifest)
writeFileSync(resolve(review, 'viewer-request.md'), viewerPrompt)
writeFileSync(resolve(privateDirectory, 'linkage.json'), `${JSON.stringify({
  schemaVersion: 1,
  jobId: packet.jobId,
  evidenceId,
  candidateSkillSha256: packet.candidateSkillSha256,
  canonicalPlanSha256: packet.planSha256,
  baseDocumentSha256: packet.baseDocumentSha256,
  finalDocumentSha256: result.documentSha256,
  finalSvgSha256: result.svgSha256,
  manifestSha256: sha(manifest),
  viewerPromptSha256: sha(viewerPrompt),
  images: evidence.images.map((image) => ({ filename: image.filename, sha256: image.sha256 })),
  liveRollout: true,
  authority: 'quarantined-evidence-only',
}, null, 2)}\n`)
console.log(JSON.stringify({ jobId: packet.jobId, evidenceId, reviewDirectory: review }, null, 2))
