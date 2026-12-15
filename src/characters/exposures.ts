import { z } from 'zod'
import { XMLSerializer, type Element } from '@xmldom/xmldom'
import { fingerprint } from '../film/continuity/schema'
import { compileMotion, parseProject, type StudioProject } from '../motion/core'
import { inspectSvg } from '../project/artwork'
import { eyeDrawings, validateEyeDrawings } from './eye-drawings'
import { swapWriter } from './turn'

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9.-]{0,95}$/)
const frame = z.number().int().min(0).max(14400)
const hash = z.string().regex(/^[0-9a-f]{64}$/)
const correction = z.object({ rest: id, restHash: hash, at: frame, poseHash: hash }).strict()
const range = z
  .object({ start: frame, end: frame, drawing: id.nullable(), correction: correction.optional() })
  .strict()
const layer = z
  .object({
    id,
    drawings: z.array(id).min(1).max(128),
    gap: z.union([z.literal('hold'), z.literal('blank'), z.object({ fallback: id }).strict()]).optional(),
    ranges: z.array(range).max(14400),
    eye: eyeDrawings.optional(),
  })
  .strict()
export const exposureSheet = z
  .object({
    version: z.literal(1),
    fps: z.number().int().positive().max(120),
    frames: frame.min(1),
    cuts: z.array(frame).max(1024).default([]),
    anchors: z
      .array(z.object({ id, target: id, x: z.number().finite(), y: z.number().finite() }).strict())
      .max(32)
      .default([]),
    layers: z.array(layer).min(1).max(64),
  })
  .strict()
export type ExposureSheet = z.infer<typeof exposureSheet>
export type ExposureRange = z.infer<typeof range>
type Layer = ExposureSheet['layers'][number]
export type ExposureBook = { format: 'svg-agent-exposures-v1'; base: StudioProject; sheet: ExposureSheet }
const file = z
  .object({ format: z.literal('svg-agent-exposures-v1'), base: z.unknown(), sheet: exposureSheet })
  .strict()
const unique = (items: string[]) => new Set(items).size === items.length
const children = (el: Element) =>
  Array.from(el.childNodes).filter(
    (x): x is Element =>
      x.nodeType === 1 && !['defs', 'title', 'desc'].includes((x as Element).localName ?? ''),
  )

export function exposureBook(base: unknown, sheet: unknown): ExposureBook {
  return { format: 'svg-agent-exposures-v1', base: parseProject(base), sheet: exposureSheet.parse(sheet) }
}
export function startExposures(input: unknown, groups: string[], fps = 24, frames?: number) {
  const base = parseProject(input)
  if (base.asset.kind !== 'svg') throw Error('Open a vector project')
  const { byId } = inspectSvg(base.asset.source)
  const layers = groups.map((id) => {
    const holder = byId.get(id)
    if (!holder) throw Error('Missing drawing group ' + id)
    const parts = children(holder)
    const drawings = parts.map((p) => p.getAttribute('id'))
    const active = parts.filter((p) => Number(p.getAttribute('opacity') ?? 1) > 0)
    if (active.length > 1) throw Error('Set one rest drawing or supply an explicit sheet for ' + id)
    return {
      id,
      drawings,
      gap: 'hold',
      ranges: [{ start: 0, end: 1, drawing: active[0]?.getAttribute('id') ?? null }],
    }
  })
  return compileExposures(
    exposureBook(base, {
      version: 1,
      fps,
      frames: frames ?? Math.ceil(base.motion.previewDuration * fps),
      layers,
    }),
  ).book
}

// Resolve gaps before editing. A cut breaks an implicit hold and restarts twos.
function resolve(layer: Layer, sheet: ExposureSheet) {
  const cells: ExposureRange[] = []
  const cuts = new Set(sheet.cuts)
  const valid = (drawing: string | null) => {
    if (drawing !== null && !layer.drawings.includes(drawing))
      throw Error('Unknown drawing ' + drawing + ' on ' + layer.id)
  }
  const gap = layer.gap
  if (typeof gap === 'object') valid(gap.fallback)
  function fill(to: number) {
    while (cells.length < to) {
      const i = cells.length,
        last = cells[i - 1]
      if (!gap) throw Error('Unspecified gap on ' + layer.id + ' at frame ' + i)
      if (gap === 'hold') {
        if (!last || cuts.has(i)) throw Error('Hold needs a drawing or blank at frame ' + i)
        cells.push(last)
      } else cells.push({ start: i, end: i + 1, drawing: gap === 'blank' ? null : gap.fallback })
    }
  }
  for (const r of layer.ranges) {
    if (r.start < cells.length) throw Error('Overlapping or unordered ranges on ' + layer.id)
    if (r.start >= r.end || r.end > sheet.frames) throw Error('Invalid exposure range on ' + layer.id)
    valid(r.drawing)
    fill(r.start)
    for (let f = r.start; f < r.end; f++) cells.push(r)
  }
  fill(sheet.frames)
  return cells
}
function stamps(
  base: StudioProject,
  sheet: ExposureSheet,
  byId: Map<string, Element>,
  clock: ReturnType<typeof compileMotion>,
) {
  const rests = new Map<string, string>(),
    poses = new Map<number, string>()
  return (rest: string, at: number) => {
    if (base.asset.kind !== 'svg' || at >= sheet.frames) throw Error('Invalid correction pose')
    const el = byId.get(rest)
    if (!el) throw Error('Missing rest drawing ' + rest)
    const restHash = rests.get(rest) ?? fingerprint(new XMLSerializer().serializeToString(el))
    const poseHash =
      poses.get(at) ?? fingerprint([at, sheet.fps, base.asset.anchors, clock.sample(at / sheet.fps)])
    rests.set(rest, restHash)
    poses.set(at, poseHash)
    return { rest, restHash, at, poseHash }
  }
}
function pack(cells: ExposureRange[], cuts: number[]) {
  const breaks = new Set(cuts),
    ranges: ExposureRange[] = []
  for (const [start, c] of cells.entries()) {
    const last = ranges.at(-1)
    if (last && !breaks.has(start) && c.drawing === last.drawing && c.correction === last.correction)
      last.end++
    else ranges.push({ ...c, start, end: start + 1 })
  }
  return ranges
}

export function compileExposures(input: unknown) {
  const raw = file.parse(input)
  const book: ExposureBook = { format: raw.format, base: parseProject(raw.base), sheet: raw.sheet }
  const { base, sheet } = book
  if (base.asset.kind !== 'svg' || base.source.kind !== 'svg')
    throw Error('Exposure sheets require an SVG source')
  const { byId, root, serialize } = inspectSvg(base.asset.source)
  const clock = compileMotion(base.motion)
  const stamp = stamps(base, sheet, byId, clock)
  const busy = new Set(
    clock.tracks.filter((t) => ['opacity', 'visible'].includes(t.property)).map((t) => t.target),
  )
  const { fps, frames, cuts, layers } = sheet
  if (frames / fps > 3600 || frames * layers.length > 500000) throw Error('Exposure sheet is too large')
  if (cuts.some((f, i) => f <= (cuts[i - 1] ?? 0) || f >= frames))
    throw Error('Cuts must increase inside the sheet')
  if (!unique(sheet.anchors.map((a) => a.id))) throw Error('Duplicate registration anchor')
  for (const a of sheet.anchors)
    if (!byId.has(a.target)) throw Error('Missing registration target ' + a.target)
  const owners = layers.flatMap((l) => [l.id, ...l.drawings])
  if (!unique(owners)) throw Error('Duplicate layer or drawing ownership')
  const drawings = new Set(layers.flatMap((l) => l.drawings))
  const { generated, emit } = swapWriter('exposure', fps)
  const rows = new Map<string, ExposureRange[]>()
  function group(target: string) {
    const el = byId.get(target)
    if (!el || el.localName !== 'g' || el.hasAttribute('display') || el.hasAttribute('visibility'))
      throw Error('Missing or hidden drawing group ' + target)
    if (busy.has(target)) throw Error('Duplicate visibility control on ' + target)
    return el
  }
  let keyBudget = 250000
  for (const layer of layers) {
    const holder = group(layer.id)
    if (Number(holder.getAttribute('opacity') ?? 1) <= 0) throw Error('Hidden layer ' + layer.id)
    for (let p = holder.parentNode; p && p !== root; p = p.parentNode) {
      const parent = p as Element
      if (
        drawings.has(parent.getAttribute('id') ?? '') ||
        ['defs', 'mask', 'clipPath'].includes(parent.localName ?? '')
      )
        throw Error('Layer must be independent ' + layer.id)
    }
    if (children(holder).length !== layer.drawings.length)
      throw Error('Unexpected fixed artwork on ' + layer.id)
    for (const target of layer.drawings)
      if (group(target).parentNode !== holder) throw Error('Detached drawing ' + target)
    if (layer.eye) {
      validateEyeDrawings(byId, layer.id, layer.eye)
      if (
        layer.eye.poses.length !== layer.drawings.length ||
        layer.eye.poses.some((p) => !layer.drawings.includes(p.target))
      )
        throw Error('Incomplete eye layer')
    }
    const cells = resolve(layer, sheet)
    rows.set(layer.id, cells)
    for (const r of layer.ranges)
      if (r.correction) {
        const c = r.correction
        if (
          !r.drawing ||
          !layer.drawings.includes(c.rest) ||
          c.rest === r.drawing ||
          fingerprint(c) !== fingerprint(stamp(c.rest, c.at))
        )
          throw Error('Stale correction on ' + layer.id)
      }
    // Initial opacity also makes the exported rest SVG a clean first frame.
    let previous = cells[0]!.drawing
    for (const target of layer.drawings) {
      const value = Number(target === previous)
      byId.get(target)!.setAttribute('opacity', String(value))
      emit(target, 'visible', 0, value)
    }
    for (let f = 1; f < frames; f++) {
      const current = cells[f]!.drawing
      if (previous === current) continue
      if (--keyBudget < 0) throw Error('Too many drawing changes')
      if (previous) emit(previous, 'visible', f, 0)
      if (current) emit(current, 'visible', f, 1)
      previous = current
    }
  }
  const source = serialize()
  const project = parseProject({
    ...base,
    source: { kind: 'svg', text: source },
    asset: { ...base.asset, source },
    motion: {
      ...base.motion,
      previewDuration: frames / fps,
      tracks: [...base.motion.tracks, ...generated.values()],
    },
  })
  compileMotion(project.motion)
  return {
    book,
    project,
    rows,
    revision: fingerprint(book),
    resolved: layers.map((l) => ({ id: l.id, ranges: pack(rows.get(l.id)!, cuts) })),
  }
}

const span = { layer: id, start: frame, end: frame }
export const exposureEdit = z.discriminatedUnion('kind', [
  z.object({ ...span, kind: z.literal('replace'), drawing: id.nullable() }).strict(),
  z.object({ ...span, kind: z.literal('duplicate'), from: frame }).strict(),
  z.object({ ...span, kind: z.literal('extend') }).strict(),
  z.object({ ...span, kind: z.literal('twos') }).strict(),
  z.object({ ...span, kind: z.literal('correct'), drawing: id }).strict(),
])
export function editExposures(input: unknown, operation: unknown) {
  const { book, rows } = compileExposures(input)
  const { sheet } = book
  const op = exposureEdit.parse(operation)
  const { start, end } = op
  const layer = sheet.layers.find((l) => l.id === op.layer)
  if (!layer || start >= end || end > sheet.frames) throw Error('Invalid edit layer or range')
  const cells = rows.get(layer.id)!
  const output = cells.slice()
  const crosses = (a: number, b: number) => sheet.cuts.some((f) => a < f && f < b)
  if (op.kind !== 'twos' && crosses(start, end)) throw Error('Edit each side of the cut separately')
  if (
    op.kind === 'duplicate' &&
    (op.from + end - start > sheet.frames || crosses(op.from, op.from + end - start))
  )
    throw Error('Invalid duplicate source')
  if (op.kind === 'extend' && (!start || sheet.cuts.includes(start)))
    throw Error('Cannot extend across a cut')
  let pair = start
  for (let f = start; f < end; f++) {
    const held = cells[f]!
    if (op.kind === 'twos') {
      if (sheet.cuts.includes(f)) pair = f
      output[f] = cells[f - ((f - pair) % 2)]!
    } else if (op.kind === 'extend') output[f] = cells[start - 1]!
    else if (op.kind === 'duplicate') output[f] = cells[op.from + f - start]!
    else if (op.kind === 'replace') output[f] = { start, end, drawing: op.drawing }
    else {
      if (!held.drawing || held.drawing !== cells[start]!.drawing)
        throw Error('Choose a single exposed rest drawing for a correction')
      if (f === start) {
        const { asset, motion } = book.base
        if (asset.kind !== 'svg') throw Error('Expected SVG')
        const stamp = stamps(book.base, sheet, inspectSvg(asset.source).byId, compileMotion(motion))
        output[f] = { start, end, drawing: op.drawing, correction: stamp(held.drawing, start) }
      } else output[f] = output[start]!
    }
  }
  layer.ranges = pack(output, sheet.cuts)
  return compileExposures(book).book
}
