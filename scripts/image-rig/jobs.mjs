import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync, linkSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { checkout, version, engine, sha256 } from './release.mjs'
import { inspectPng, maxBytes } from './png.mjs'

export const root = join(checkout, 'out', 'image-to-rig')
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/)
const keySchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}\/v[1-9][0-9]{0,5}$/, 'Use project/v1')
const digest = z.string().regex(/^[0-9a-f]{64}$/)
const count = z.number().int().min(1).max(10)
const positive = z.number().int().positive()
const cropSchema = z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative(), positive, positive])
const settings = z.object({
  schemaVersion: z.literal(1), project: id, revision: z.string().regex(/^v[1-9][0-9]{0,5}$/),
  parent: keySchema.nullable(), intendedUse: z.enum(['static', 'prop', 'character']),
  mode: z.enum(['import', 'generate']), budget: z.number().int().min(0).max(10),
  skillVersion: z.enum(['M97.1', 'M98.1', 'M99.1', 'M100.1', 'M101.1', version]), engineVersion: z.literal(engine),
  outputRoot: z.literal('out/image-to-rig'), usage: z.literal('local-study'),
}).strict().refine(v => v.mode === 'import' ? v.budget === 0 : v.budget > 0, 'Invalid mode/budget')
const attemptSchema = z.object({
  candidate: count, provider: id, prompt: z.string().trim().min(1).max(5000),
}).strict()
const sourceSchema = z.object({
  sha256: digest, bytes: positive, width: positive, height: positive, colorSpace: z.string(),
  alpha: z.enum(['preserved', 'opaque']), crop: cropSchema,
  palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/)).min(1).max(12),
}).strict()
export const jobSchema = z.object({
  request: settings, stage: z.literal('accepted'), candidate: count,
  input: z.string().regex(/^inputs\/(10|[1-9])\.png$/), source: sourceSchema,
  generation: attemptSchema.nullable(),
}).strict()

const stat = p => lstatSync(p, { throwIfNoEntry: false })
function directory(path, create = false) {
  if (create && !stat(path)) mkdirSync(path, { mode: 0o700 })
  if (!stat(path)?.isDirectory() || realpathSync(path) !== path)
    throw new Error('Missing directory or link in image job')
}
function location(key, create = false) {
  const [project, revision] = keySchema.parse(key).split('/')
  const dir = join(root, project, revision)
  for (const path of [join(checkout, 'out'), root, join(root, project)]) directory(path, create)
  if (create) mkdirSync(dir, { mode: 0o700 }) // Exclusive, including on case-insensitive filesystems.
  directory(dir)
  return dir
}
export function read(path, limit = 65536) {
  const s = lstatSync(path)
  if (!s.isFile() || s.size > limit || realpathSync(path) !== path) throw new Error('Invalid file, size or link')
  return readFileSync(path)
}
// Publish only complete files. An interrupted write can leave an unused private temp file.
export function publish(path, value) {
  const tmp = path + '.' + randomUUID() + '.tmp'
  const bytes = Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n'
  writeFileSync(tmp, bytes, { flag: 'wx', mode: 0o600 })
  try { linkSync(tmp, path) } finally { unlinkSync(tmp) }
}
const json = p => JSON.parse(read(p))
const input = n => 'inputs/' + n + '.png'
const attempt = n => 'attempt-' + n + '.json'

export function init(key, { mode, use, budget, parent }) {
  const [project, revision] = keySchema.parse(key).split('/')
  const request = settings.parse({ schemaVersion: 1, project, revision, parent: parent ?? null,
    mode, intendedUse: use, budget: Number(budget ?? 0), skillVersion: version, engineVersion: engine,
    outputRoot: 'out/image-to-rig', usage: 'local-study' })
  if (parent && (parent.split('/')[0] !== project || !load(parent).accepted))
    throw new Error('Parent must be an accepted revision of this project')
  const dir = location(key, true)
  directory(join(dir, 'inputs'), true)
  publish(join(dir, 'request.json'), request)
  return status(key)
}

function load(key) {
  const dir = location(key)
  directory(join(dir, 'inputs'))
  const request = settings.parse(json(join(dir, 'request.json')))
  if (request.project + '/' + request.revision !== key) throw new Error('Job identity mismatch')
  const attempts = []
  const candidates = []
  for (let n = 1; n <= Math.max(1, request.budget); n++) {
    const path = join(dir, attempt(n))
    if (stat(path)) {
      const item = attemptSchema.parse(json(path))
      if (n > request.budget || item.candidate !== n || attempts.length !== n - 1)
        throw new Error('Invalid generation record')
      attempts.push(item)
    }
    const image = join(dir, input(n))
    if (stat(image)) {
      if (request.mode === 'generate' && !attempts[n - 1]) throw new Error('Unreserved candidate')
      candidates.push({ candidate: n, input: input(n), sha256: sha256(read(image, maxBytes)) })
    }
  }
  const file = join(dir, 'job.json')
  const accepted = stat(file) ? jobSchema.parse(json(file)) : null
  if (accepted) {
    const expected = record({ dir, request, attempts, candidates }, accepted.candidate, accepted.source.crop)
    if (JSON.stringify(expected) !== JSON.stringify(accepted)) throw new Error('Accepted job mismatch')
  }
  return { dir, request, attempts, candidates, accepted }
}

export function status(key) {
  const { dir, request, attempts, candidates, accepted } = load(key)
  const remaining = request.budget - attempts.length
  const next = accepted ? 'ready-for-trace' : candidates.length ? 'accept' :
    request.mode === 'import' ? 'ingest' : attempts.length ? 'recover-saved-image' : 'reserve'
  return { key, dir, request, attempts: attempts.length, remaining, candidates, accepted, next }
}
function pending(key) {
  const job = load(key)
  if (job.accepted) throw new Error('Accepted revision is sealed')
  return job
}

// Each successful reservation permits one external host call. Never replay it on resume.
export function reserve(key, { provider, prompt }) {
  const { dir, request, attempts } = pending(key)
  if (attempts.length >= request.budget) throw new Error('Generation disabled or budget exhausted')
  const candidate = attempts.length + 1
  const item = attemptSchema.parse({ candidate, provider, prompt })
  publish(join(dir, attempt(candidate)), item)
  return { key, reservation: item, remaining: request.budget - candidate, next: 'generate-once-then-ingest' }
}

export function ingest(key, { file, candidate }) {
  const { dir, request, attempts } = pending(key)
  const n = count.parse(Number(candidate ?? (request.mode === 'import' ? 1 : NaN)))
  if (request.mode === 'generate' && !attempts[n - 1]) throw new Error('Reserve before generation')
  const source = read(resolve(file), maxBytes)
  const metadata = inspectPng(source)
  publish(join(dir, input(n)), source)
  return { key, candidate: n, input: input(n), metadata, next: 'accept' }
}

function record({ dir, request, attempts, candidates }, n, crop) {
  if (!candidates.some(item => item.candidate === n)) throw new Error('No saved candidate')
  const source = inspectPng(read(join(dir, input(n)), maxBytes), crop)
  return jobSchema.parse({ request, stage: 'accepted', candidate: n, input: input(n),
    source, generation: attempts[n - 1] ?? null })
}

export function accept(key, { candidate, hash, crop }) {
  const job = pending(key)
  const n = count.parse(Number(candidate ?? 1))
  if (crop !== undefined && !/^\d+,\d+,\d+,\d+$/.test(crop)) throw new Error('Use x,y,width,height in pixels')
  const rect = crop === undefined ? undefined : cropSchema.parse(crop.split(',').map(Number))
  const result = record(job, n, rect)
  if (result.source.sha256 !== digest.parse(hash)) throw new Error('Reviewed image hash does not match')
  publish(join(job.dir, 'job.json'), result)
  return status(key)
}

// Trace runs are append-only siblings of inputs. Only read an accepted candidate.
export function traceInput(key, run) {
  return runInput(key, run, 'traces')
}

export function partsInput(key, run, trace) {
  return registeredInput(key, run, trace, 'parts')
}

export function performanceInput(key, run, trace) {
  return registeredInput(key, run, trace, 'performances')
}

function registeredInput(key, run, trace, kind) {
  id.parse(trace)
  const input = runInput(key, run, kind)
  const traces = join(input.dir, 'traces')
  directory(traces)
  const folder = join(traces, trace)
  directory(folder)
  const report = JSON.parse(read(join(folder, 'report.json'), 8*1024*1024))
  const chosen = report.variants.find(v => v.label === report.selected)
  const svg = read(join(folder, 'static.svg'), 64*1024*1024)
  if (report.source !== input.accepted.source.sha256 || !chosen?.pass || chosen.geometry !== sha256(svg))
    throw new Error('Mismatched whole-image trace')
  return { ...input, report, whole: svg.toString('utf8') }
}

function runInput(key, run, kind) {
  id.parse(run)
  const { dir, accepted } = load(key)
  if (!accepted) throw new Error('Accept a candidate before tracing')
  const bytes = read(join(dir, accepted.input), maxBytes)
  if (sha256(bytes) !== accepted.source.sha256) throw new Error('Source changed during intake')
  const traces = join(dir, kind)
  const path = join(traces, run)
  if (stat(traces)) directory(traces)
  if (stat(path)) throw new Error('Output run exists. Choose another --run name.')
  return { dir, bytes, accepted, path, start() {
    directory(traces, true)
    mkdirSync(path, { mode: 0o700 })
    directory(path)
  } }
}

export function repairInput(key, run, parts) {
  id.parse(parts)
  const job = runInput(key, run, 'repairs')
  const base = join(job.dir, 'parts')
  directory(base)
  const folder = join(base, parts)
  directory(folder)
  const manifest = JSON.parse(read(join(folder, 'parts.json'), 8*1024*1024))
  const svg = read(join(folder, 'rest.svg'), 64*1024*1024)
  if (!manifest.pass || manifest.pending.length || manifest.key !== key || manifest.run !== parts ||
      manifest.source !== job.accepted.source.sha256 || manifest.geometry !== sha256(svg))
    throw new Error('Expected a reviewed parts run for this source')
  return { ...job, manifest, svg: svg.toString('utf8') }
}

export function bindInput(key, run, repair) {
  id.parse(repair)
  const job = runInput(key, run, 'export')
  const parent = join(job.dir, 'repairs')
  directory(parent)
  const folder = join(parent, repair)
  directory(folder)
  const report = JSON.parse(read(join(folder, 'coverage.json'), 8*1024*1024))
  const svg = read(join(folder, 'repaired.svg'), 8*1024*1024)
  if (report.key !== key || report.run !== repair || report.pass !== true ||
      report.source !== job.accepted.source.sha256 || report.repaired !== sha256(svg))
    throw new Error('Expected a passing repair for this source')
  const groups = JSON.parse(read(join(folder, 'layers.json'), 16*1024*1024))
  return { ...job, groups, report }
}
