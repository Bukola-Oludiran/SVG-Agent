// The orchestrator: decomposed parts → a Sanji IR Document. Each part is traced into colour layers and
// wrapped in a NAMED group (the part's name from the decomposition), groups ordered back-to-front by
// drawOrder. A colour layer becomes a `path` whose contours are subpaths (M/L…Z), even-odd so an inner
// loop punches a hole. Output is editable Sanji IR — Picasso can recolour, restyle, and re-rig each part.
//
// The vector space is Sanji's normalized center-origin y-up square [-1,1]²; a non-square subject is
// centered in a max(W,H) square viewBox (aspect preserved). Pure + deterministic.

import type { Color, Document, Group, PathCmd, PathShape, Vec2 } from '../ir/types'
import { layeredTracer } from './trace'
import { fitClosedLoop } from './curve-fit'
import type { Pt, TracePart, Tracer, VectorizeOptions } from './types'

/** Pixel-grid CORNER (gx∈[0,W], gy∈[0,H]) → Sanji normalized space, the subject centered in a square. */
function cornerToNorm(gx: number, gy: number, w: number, h: number, size: number): Vec2 {
  const offX = (size - w) / 2, offY = (size - h) / 2
  return { x: ((gx + offX) / size) * 2 - 1, y: 1 - ((gy + offY) / size) * 2 }
}

/** A traced colour layer → a single even-odd `path` (its loops as subpaths). When `smooth`, each loop
 *  is fitted to cubic Béziers (sharp corners preserved); otherwise it stays a polygon (M/L…Z). */
function layerToPath(contours: Pt[][], fill: string, w: number, h: number, size: number, opts: VectorizeOptions): PathShape {
  const n = (p: Pt): Vec2 => cornerToNorm(p.x, p.y, w, h, size)
  const smooth = opts.smooth ?? true
  const commands: PathCmd[] = []
  for (const loop of contours) {
    if (smooth) {
      const { start, segs } = fitClosedLoop(loop, { cornerAngleDeg: opts.cornerAngleDeg })
      commands.push({ op: 'M', to: n(start) })
      for (const s of segs) commands.push('c1' in s ? { op: 'C', c1: n(s.c1), c2: n(s.c2), to: n(s.to) } : { op: 'L', to: n(s.to) })
    } else {
      loop.forEach((p, i) => commands.push(i === 0 ? { op: 'M', to: n(p) } : { op: 'L', to: n(p) }))
    }
    commands.push({ op: 'Z' })
  }
  return { kind: 'path', commands, paint: { fill: { kind: 'hex', value: fill }, fillRule: 'evenodd' } }
}

/** Trace one part into a named group of colour-layer paths (back-to-front within the part). */
export function partToGroup(part: TracePart, size: number, opts: VectorizeOptions, tracer: Tracer): Group {
  const { width: w, height: h } = part.cutout
  const layers = tracer(part.cutout, opts)
  const children: PathShape[] = layers.map((l) => layerToPath(l.contours, l.fill, w, h, size, opts))
  return { kind: 'group', id: part.name, children }
}

/**
 * Vectorize decomposed parts into one Sanji IR Document. Groups are emitted back-to-front by drawOrder,
 * so a frontmost part (head) is drawn last. `size` defaults to the largest part dimension. Empty parts
 * (no traced layers) still emit an empty named group, preserving the part list 1:1.
 */
export function vectorizeParts(parts: TracePart[], opts: VectorizeOptions = {}, tracer: Tracer = layeredTracer): Document {
  const size = Math.max(1, ...parts.map((p) => Math.max(p.cutout.width, p.cutout.height)))
  const ordered = [...parts].sort((a, b) => a.drawOrder - b.drawOrder)
  const root: Group = { kind: 'group', id: 'subject', children: ordered.map((p) => partToGroup(p, size, opts, tracer)) }
  const doc: Document = { size, root }
  if (opts.background) doc.background = opts.background as Color
  return doc
}
