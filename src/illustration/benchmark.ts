import { createHash } from 'node:crypto'
import { z } from 'zod'
import { inspectSvg } from '../project/artwork'
import { renderIsolated } from '../raster/isolated'

const unit = z.number().finite().min(0).max(1)
const span = unit.min(0.04)
const box = z
  .tuple([unit, unit, span, span])
  .refine(([x, y, w, h]) => x + w <= 1 + 1e-10 && y + h <= 1 + 1e-10, 'Crop exceeds the artwork')
const text = z.string().trim().min(1).max(160)
const id = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)
const criterion = z
  .object({
    id,
    title: text,
    question: text,
    reference: box,
    candidate: box,
    lookFor: z.string().trim().min(1).max(500),
  })
  .strict()
const unique = (items: { id: string }[]) => new Set(items.map((v) => v.id)).size === items.length
export const benchmarkPlan = z
  .object({
    version: z.literal(1),
    title: text,
    reference: text,
    candidate: text,
    criteria: z.array(criterion).min(1).max(16).refine(unique, 'Duplicate criterion'),
  })
  .strict()
export type BenchmarkPlan = z.infer<typeof benchmarkPlan>
const note = z.string().trim().max(1200)
const decision = z
  .object({
    id,
    verdict: z.enum(['unreviewed', 'revise', 'meets', 'exceeds']),
    evidence: note,
    edit: note,
    control: note.default(''),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.verdict !== 'unreviewed' && !v.evidence)
      ctx.addIssue({ code: 'custom', message: 'Record visible evidence for ' + v.id })
    if (v.verdict === 'revise' && !v.edit)
      ctx.addIssue({ code: 'custom', message: 'Specify an edit for ' + v.id })
  })
export const benchmarkReview = z
  .object({
    version: z.literal(1),
    pair: z.string().regex(/^[0-9a-f]{64}$/),
    reviewer: z.string().trim().max(100),
    kind: z.enum(['artist', 'model']),
    decisions: z.array(decision).min(1).max(16).refine(unique, 'Duplicate decision'),
  })
  .strict()
  .refine((r) => r.reviewer || r.decisions.every((d) => d.verdict === 'unreviewed'), 'Identify the reviewer')
type Review = z.infer<typeof benchmarkReview>
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const version = 'value-study-v1'
export function compareReview(plan: BenchmarkPlan, reference: string, candidate: string, input?: unknown) {
  const sources = { reference: digest(reference), candidate: digest(candidate) }
  const pair = digest(JSON.stringify({ version, sources, plan }))
  const review = benchmarkReview.parse(
    input === undefined
      ? {
          version: 1,
          pair,
          reviewer: '',
          kind: 'artist',
          decisions: plan.criteria.map(({ id }) => ({ id, verdict: 'unreviewed', evidence: '', edit: '' })),
        }
      : input,
  )
  if (review.pair !== pair) throw Error('Review is stale. Check the reference, candidate and plan.')
  const { decisions } = review
  if (decisions.length !== plan.criteria.length || decisions.some((d, i) => d.id !== plan.criteria[i]!.id))
    throw Error('Review must cover every criterion in plan order')
  const select = (v: Review['decisions'][number]['verdict']) =>
    decisions.filter((d) => d.verdict === v).map((d) => d.id)
  const pending = select('unreviewed'),
    revise = select('revise')
  const status = pending.length ? 'incomplete' : revise.length ? 'revise' : 'meets'
  return { version, sources, plan, review, status, pending, revise }
}

type Raster = { bytes: Uint8Array; width: number; height: number }
export type Box = z.infer<typeof box>
// Area sampling gives a common scale to marks drawn at different resolutions.
// Work on the final visible colors, including compositing and clipping.
export function measureCrop(image: Raster, rect: Box) {
  const [x, y, w, h] = box.parse(rect)
  const left = x * image.width,
    top = y * image.height,
    dx = w * image.width,
    dy = h * image.height
  const width = Math.max(1, Math.round((192 * dx) / Math.max(dx, dy))),
    height = Math.max(1, Math.round((192 * dy) / Math.max(dx, dy)))
  const levels = Buffer.alloc(width * height),
    edges = Buffer.alloc(levels.length)
  const counts = [0, 0, 0, 0]
  let transitions = 0
  for (let row = 0; row < height; row++) {
    const y0 = top + (dy * row) / height,
      y1 = top + (dy * (row + 1)) / height
    for (let col = 0; col < width; col++) {
      const x0 = left + (dx * col) / width,
        x1 = left + (dx * (col + 1)) / width
      let sum = 0
      for (let j = Math.floor(y0); j < Math.min(image.height, y1); j++) {
        const yWeight = Math.min(j + 1, y1) - Math.max(y0, j)
        for (let i = Math.floor(x0); i < Math.min(image.width, x1); i++) {
          const weight = yWeight * (Math.min(i + 1, x1) - Math.max(x0, i))
          const at = 4 * (j * image.width + i)
          const p = image.bytes
          sum += weight * (0.2126 * p[at]! + 0.7152 * p[at + 1]! + 0.0722 * p[at + 2]!)
        }
      }
      const index = row * width + col
      const l = Math.min(255, Math.round(sum / ((x1 - x0) * (y1 - y0))))
      levels[index] = l
      counts[l >> 6]!++
      const change = Math.max(
        col ? Math.abs(l - levels[index - 1]!) : 0,
        row ? Math.abs(l - levels[index - width]!) : 0,
      )
      if (change >= 32) {
        edges[index] = 255
        transitions++
      }
    }
  }
  const fraction = (n: number) => Number((n / levels.length).toFixed(5))
  return {
    stats: { width, height, tones: counts.map(fraction), edgeShare: fraction(transitions) },
    plots: { values: levels.toString('base64'), edges: edges.toString('base64') },
  }
}

function render(svg: string) {
  const { root } = inspectSvg(svg)
  const vb = (root.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[ ,\s]+/)
    .map(Number)
  if (vb.length !== 4 || !vb.every(Number.isFinite) || vb[2]! <= 0 || vb[3]! <= 0)
    throw Error('A finite, positive viewBox is required')
  const options = { width: 1280, background: '#ffffff', fonts: { loadSystemFonts: false } }
  const raw = renderIsolated(svg, { ...options, raw: true })
  const png = renderIsolated(svg, options)
  if (raw.renderer !== png.renderer || png.width !== raw.width || png.height !== raw.height)
    throw Error('Inconsistent benchmark previews')
  return { raw, color: Buffer.from(png.bytes).toString('base64') }
}

export function runBenchmark(reference: string, candidate: string, config: unknown, review?: unknown) {
  const plan = benchmarkPlan.parse(config)
  const metadata = compareReview(plan, reference, candidate, review)
  const a = render(reference),
    b = render(candidate)
  const regions = plan.criteria.map((c) => ({
    id: c.id,
    reference: measureCrop(a.raw, c.reference),
    candidate: measureCrop(b.raw, c.candidate),
  }))
  const report = {
    ...metadata,
    renderer: 'resvg',
    matte: '#ffffff',
    measurements: regions.map((r) => ({
      id: r.id,
      reference: r.reference.stats,
      candidate: r.candidate.stats,
    })),
  }
  const plates = {
    reference: a.color,
    candidate: b.color,
    plots: regions.map((r) => ({ reference: r.reference.plots, candidate: r.candidate.plots })),
  }
  return { report, plates }
}
