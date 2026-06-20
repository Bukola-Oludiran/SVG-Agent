// Authoring IR → resolved SVG element tree.
//
// Responsibilities (all the deterministic spatial work the LLM is bad at):
//   1. expand `symmetry` generators into exact instance copies
//   2. resolve constraints (v1: centerOn, concentric) in normalized space
//   3. wrap the whole tree in ONE outer matrix(npMatrix) group, so everything
//      inside stays in clean normalized (center-origin, y-up) coordinates and
//      symmetry/group transforms emit as literal normalized matrices.
//
// Only <text> needs care under the outer y-flip: glyphs would render mirrored,
// so each text node carries a local y-counterflip about its anchor.

import type {
  Color,
  Constraint,
  Def,
  Document,
  GradientStop,
  Paint,
  Shape,
  SymmetryOp,
  Transform,
  Vec2,
} from '../ir/types'
import {
  IDENT,
  type Mat,
  compose,
  fmt,
  isIdentity,
  mul,
  rotate,
  rotateAround,
  scale,
  toSvgMatrix,
  translate,
} from '../coords/mat'
import { npMatrix } from '../coords/space'
import { commandsToD } from './path'
import type { ResolvedDoc, SvgEl } from './svg'

const identityConv = (p: Vec2): Vec2 => p

// ---- color ---------------------------------------------------------------

function hslToHex(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`
}

function colorToCss(
  c: Color | undefined,
  palette: Record<string, Color>,
  warnings: string[],
  seen = new Set<string>(),
): string | undefined {
  if (!c) return undefined
  switch (c.kind) {
    case 'hex':
      return c.value
    case 'hsl':
      // Convert to hex for maximal rasterizer compatibility (usvg/resvg).
      return c.a != null && c.a < 1
        ? hslaToRgba(c.h, c.s, c.l, c.a)
        : hslToHex(c.h, c.s, c.l)
    case 'url':
      return `url(#${c.id})`
    case 'none':
      return 'none'
    case 'ref': {
      if (seen.has(c.ref)) {
        warnings.push(`palette ref cycle at "${c.ref}"`)
        return '#000000'
      }
      const resolved = palette[c.ref]
      if (!resolved) {
        warnings.push(`unknown palette ref "${c.ref}"`)
        return '#000000'
      }
      return colorToCss(resolved, palette, warnings, new Set(seen).add(c.ref))
    }
  }
}

function hslaToRgba(h: number, s: number, l: number, a: number): string {
  const hex = hslToHex(h, s, l)
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${fmt(a, 3)})`
}

function paintAttrs(
  paint: Paint | undefined,
  palette: Record<string, Color>,
  warnings: string[],
): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  if (!paint) return out
  const fill = colorToCss(paint.fill, palette, warnings)
  const stroke = colorToCss(paint.stroke, palette, warnings)
  if (fill !== undefined) out.fill = fill
  if (stroke !== undefined) out.stroke = stroke
  if (paint.strokeWidth != null) out['stroke-width'] = fmt(paint.strokeWidth, 4)
  if (paint.opacity != null) out.opacity = fmt(paint.opacity, 3)
  if (paint.fillRule != null) out['fill-rule'] = paint.fillRule
  // `filter` is applied by emitShape via nested <g> wrappers, not as a shape attr.
  return out
}

// ---- transforms ----------------------------------------------------------

function transformToMat(t?: Transform): Mat {
  if (!t) return IDENT
  let m: Mat = IDENT
  if (t.translate) m = mul(m, translate(t.translate.x, t.translate.y))
  if (t.rotate) m = mul(m, rotate(t.rotate))
  if (t.scale != null) {
    const s = typeof t.scale === 'number' ? { x: t.scale, y: t.scale } : t.scale
    m = mul(m, scale(s.x, s.y))
  }
  return m
}

function transformAttr(t?: Transform): Record<string, string> {
  const m = transformToMat(t)
  return isIdentity(m) ? {} : { transform: toSvgMatrix(m) }
}

// ---- symmetry expansion --------------------------------------------------

/** The list of instance matrices for a symmetry op (the original is included). */
export function symmetryInstances(op: SymmetryOp, includeOriginal: boolean): Mat[] {
  switch (op.op) {
    case 'mirror': {
      const m =
        op.axis === 'vertical'
          ? scale(-1, 1)
          : op.axis === 'horizontal'
            ? scale(1, -1)
            : scale(-1, -1)
      return includeOriginal ? [IDENT, m] : [m]
    }
    case 'radial': {
      const n = Math.max(1, Math.floor(op.count))
      const around = op.around
      return Array.from({ length: n }, (_, k) =>
        around ? rotateAround((360 / n) * k, around) : rotate((360 / n) * k),
      )
    }
    case 'repeat': {
      const n = Math.max(1, Math.floor(op.count))
      return Array.from({ length: n }, (_, k) => translate(op.step.x * k, op.step.y * k))
    }
    case 'array': {
      const rows = Math.max(1, Math.floor(op.rows))
      const cols = Math.max(1, Math.floor(op.cols))
      const out: Mat[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Centered on the origin.
          out.push(
            translate(op.step.x * (c - (cols - 1) / 2), op.step.y * (r - (rows - 1) / 2)),
          )
        }
      }
      return out
    }
  }
}

// ---- constraints (pre-pass on a clone) -----------------------------------

function geomCenter(s: Shape): Vec2 {
  switch (s.kind) {
    case 'circle':
    case 'rect':
    case 'ellipse':
      return s.center
    case 'text':
      return s.at
    case 'line':
      return { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 }
    case 'polyline':
    case 'polygon':
      return centroid(s.points)
    case 'path':
      return centroid(
        s.commands.flatMap((c) => ('to' in c ? [c.to] : [])),
      )
    case 'group':
      return centroid(s.children.map(geomCenter))
    case 'symmetry':
      return geomCenter(s.child)
  }
}

function centroid(points: Vec2[]): Vec2 {
  if (points.length === 0) return { x: 0, y: 0 }
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 })
  return { x: sum.x / points.length, y: sum.y / points.length }
}

/** Effective center = geometric center shifted by the node's own translate. */
function effectiveCenter(s: Shape): Vec2 {
  const g = geomCenter(s)
  const t = s.transform?.translate ?? { x: 0, y: 0 }
  return { x: g.x + t.x, y: g.y + t.y }
}

function setCenter(s: Shape, target: Vec2): void {
  const cur = effectiveCenter(s)
  const dx = target.x - cur.x
  const dy = target.y - cur.y
  const t = s.transform?.translate ?? { x: 0, y: 0 }
  s.transform = { ...s.transform, translate: { x: t.x + dx, y: t.y + dy } }
}

function indexById(root: Shape, map: Map<string, Shape>): void {
  if (root.id) map.set(root.id, root)
  if (root.kind === 'group') root.children.forEach((c) => indexById(c, map))
  if (root.kind === 'symmetry') indexById(root.child, map)
}

function applyConstraints(doc: Document, warnings: string[]): Document {
  if (!doc.constraints?.length) return doc
  const clone: Document = structuredClone(doc)
  const map = new Map<string, Shape>()
  indexById(clone.root, map)

  const get = (id: string): Shape | undefined => {
    const s = map.get(id)
    if (!s) warnings.push(`constraint references unknown id "${id}"`)
    return s
  }

  for (const c of clone.constraints ?? []) {
    applyConstraint(c, get, warnings)
  }
  return clone
}

function applyConstraint(
  c: Constraint,
  get: (id: string) => Shape | undefined,
  warnings: string[],
): void {
  switch (c.kind) {
    case 'centerOn': {
      const a = get(c.a)
      const b = get(c.b)
      if (a && b) setCenter(a, effectiveCenter(b))
      break
    }
    case 'concentric': {
      const nodes = c.ids.map(get)
      const first = nodes[0]
      if (first) {
        const target = effectiveCenter(first)
        nodes.slice(1).forEach((n) => n && setCenter(n, target))
      }
      break
    }
    case 'align':
    case 'distribute':
      warnings.push(`constraint "${c.kind}" not implemented in v1 (best-effort: skipped)`)
      break
  }
}

// ---- defs ----------------------------------------------------------------

function stopEls(stops: GradientStop[], palette: Record<string, Color>, warnings: string[]): SvgEl[] {
  return stops.map((s) => ({
    tag: 'stop',
    attrs: {
      offset: fmt(s.offset, 4),
      'stop-color': colorToCss(s.color, palette, warnings) ?? '#000000',
      ...(s.opacity != null ? { 'stop-opacity': fmt(s.opacity, 3) } : {}),
    },
  }))
}

function defEl(d: Def, palette: Record<string, Color>, warnings: string[], size: number): SvgEl {
  switch (d.kind) {
    case 'linearGradient':
      return {
        tag: 'linearGradient',
        attrs: {
          id: d.id,
          gradientUnits: 'objectBoundingBox',
          x1: fmt(d.from.x, 4),
          y1: fmt(d.from.y, 4),
          x2: fmt(d.to.x, 4),
          y2: fmt(d.to.y, 4),
        },
        children: stopEls(d.stops, palette, warnings),
      }
    case 'radialGradient':
      return {
        tag: 'radialGradient',
        attrs: {
          id: d.id,
          gradientUnits: 'objectBoundingBox',
          cx: fmt(d.center.x, 4),
          cy: fmt(d.center.y, 4),
          r: fmt(d.r, 4),
        },
        children: stopEls(d.stops, palette, warnings),
      }
    case 'dropShadow':
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-50%', y: '-50%', width: '200%', height: '200%' },
        children: [
          {
            tag: 'feDropShadow',
            attrs: {
              dx: fmt(d.dx, 4),
              dy: fmt(d.dy, 4),
              stdDeviation: fmt(d.blur, 4),
              'flood-color': colorToCss(d.color, palette, warnings) ?? '#000000',
            },
          },
        ],
      }
    case 'innerShadow':
      // Approximated inner shadow via offset + composite.
      return {
        tag: 'filter',
        attrs: { id: d.id },
        children: [
          { tag: 'feOffset', attrs: { dx: fmt(d.dx, 4), dy: fmt(d.dy, 4) } },
          { tag: 'feGaussianBlur', attrs: { stdDeviation: fmt(d.blur, 4), result: 'b' } },
          { tag: 'feComposite', attrs: { in: 'SourceGraphic', in2: 'b', operator: 'over' } },
        ],
      }
    case 'bevel': {
      // A correct TWO-TONE inset bevel (light edge + dark edge), NOT a smear.
      // We deliberately do NOT reuse the innerShadow shape (feComposite operator="over"
      // = a smear over SourceGraphic); instead we cut a dark edge on the side away from
      // the light and a light edge on the lit side, each extracted with operator="out".
      //
      // Filter user units are normalized INSIDE the outer npMatrix group, so px width is
      // divided by size/2. `dir` defaults to a fixed down-right (Slice 3's applyMaterials
      // overrides per-shape direction from globalLight); colors default white/black.
      const w = (d.widthPx ?? 3) / (size / 2)
      const dir = { dx: Math.SQRT1_2, dy: Math.SQRT1_2 } // down-right default (filter y-down space)
      const intensity = d.intensity ?? 0.6
      const lightColor = colorToCss(d.lightColor, palette, warnings) ?? '#ffffff'
      const darkColor = colorToCss(d.darkColor, palette, warnings) ?? '#000000'
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-20%', y: '-20%', width: '140%', height: '140%' },
        children: [
          { tag: 'feOffset', attrs: { in: 'SourceAlpha', dx: fmt(-dir.dx * w, 4), dy: fmt(-dir.dy * w, 4), result: 'o1' } },
          { tag: 'feComposite', attrs: { in: 'SourceAlpha', in2: 'o1', operator: 'out', result: 'darkEdge' } },
          { tag: 'feFlood', attrs: { 'flood-color': darkColor, 'flood-opacity': fmt(intensity, 3) } },
          { tag: 'feComposite', attrs: { in2: 'darkEdge', operator: 'in', result: 'dark' } },
          { tag: 'feOffset', attrs: { in: 'SourceAlpha', dx: fmt(dir.dx * w, 4), dy: fmt(dir.dy * w, 4), result: 'o2' } },
          { tag: 'feComposite', attrs: { in: 'SourceAlpha', in2: 'o2', operator: 'out', result: 'lightEdge' } },
          { tag: 'feFlood', attrs: { 'flood-color': lightColor, 'flood-opacity': fmt(intensity, 3) } },
          { tag: 'feComposite', attrs: { in2: 'lightEdge', operator: 'in', result: 'light' } },
          {
            tag: 'feMerge',
            attrs: {},
            children: [
              { tag: 'feMergeNode', attrs: { in: 'SourceGraphic' } },
              { tag: 'feMergeNode', attrs: { in: 'dark' } },
              { tag: 'feMergeNode', attrs: { in: 'light' } },
            ],
          },
        ],
      }
    }
    case 'clipPath':
      // The clip region is authored in normalized coords; userSpaceOnUse makes it
      // resolve in the referencing shape's user space (inside the outer npMatrix group),
      // so it lines up with the geometry. Default objectBoundingBox would misplace it.
      return {
        tag: 'clipPath',
        attrs: { id: d.id, clipPathUnits: 'userSpaceOnUse' },
        children: [emitShape(d.shape, palette, warnings)],
      }
    case 'mask':
      return {
        tag: 'mask',
        attrs: { id: d.id, maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse' },
        children: [emitShape(d.shape, palette, warnings)],
      }
  }
}

// ---- shape emit ----------------------------------------------------------

function emitShape(
  shape: Shape,
  palette: Record<string, Color>,
  warnings: string[],
): SvgEl {
  const el = buildShapeEl(shape, palette, warnings)
  // clip / mask references — authored in the same normalized space; resolved under the
  // outer npMatrix group via userSpaceOnUse on the def (see defEl).
  if (shape.clip) el.attrs = { ...el.attrs, 'clip-path': `url(#${shape.clip})` }
  if (shape.mask) el.attrs = { ...el.attrs, mask: `url(#${shape.mask})` }
  // filter chain: SVG's `filter` attribute takes a single ref, so chain multiple defs
  // via nested <g> wrappers (first id innermost = applied first; last = outermost/last).
  let out: SvgEl = el
  for (const fid of shape.paint?.filter ?? []) {
    out = { tag: 'g', attrs: { filter: `url(#${fid})` }, children: [out] }
  }
  return out
}

function buildShapeEl(
  shape: Shape,
  palette: Record<string, Color>,
  warnings: string[],
): SvgEl {
  const paint = paintAttrs(shape.paint, palette, warnings)
  const id: Record<string, string | number> = shape.id ? { id: shape.id } : {}

  switch (shape.kind) {
    case 'group':
      return {
        tag: 'g',
        attrs: { ...id, ...transformAttr(shape.transform), ...paint },
        children: shape.children.map((c) => emitShape(c, palette, warnings)),
      }

    case 'symmetry': {
      const mats = symmetryInstances(shape.symmetry, shape.includeOriginal ?? true)
      const child = emitShape(shape.child, palette, warnings)
      return {
        tag: 'g',
        attrs: { ...id, ...transformAttr(shape.transform), ...paint },
        children: mats.map((m) =>
          isIdentity(m)
            ? child
            : { tag: 'g', attrs: { transform: toSvgMatrix(m) }, children: [child] },
        ),
      }
    }

    case 'circle':
      return {
        tag: 'circle',
        attrs: {
          ...id,
          cx: fmt(shape.center.x, 4),
          cy: fmt(shape.center.y, 4),
          r: fmt(shape.r, 4),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'ellipse':
      return {
        tag: 'ellipse',
        attrs: {
          ...id,
          cx: fmt(shape.center.x, 4),
          cy: fmt(shape.center.y, 4),
          rx: fmt(shape.rx, 4),
          ry: fmt(shape.ry, 4),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'rect':
      return {
        tag: 'rect',
        attrs: {
          ...id,
          x: fmt(shape.center.x - shape.width / 2, 4),
          y: fmt(shape.center.y - shape.height / 2, 4),
          width: fmt(shape.width, 4),
          height: fmt(shape.height, 4),
          ...(shape.rx != null ? { rx: fmt(shape.rx, 4) } : {}),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'line':
      return {
        tag: 'line',
        attrs: {
          ...id,
          x1: fmt(shape.a.x, 4),
          y1: fmt(shape.a.y, 4),
          x2: fmt(shape.b.x, 4),
          y2: fmt(shape.b.y, 4),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'polyline':
    case 'polygon':
      return {
        tag: shape.kind,
        attrs: {
          ...id,
          points: shape.points.map((p) => `${fmt(p.x, 4)},${fmt(p.y, 4)}`).join(' '),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'path':
      return {
        tag: 'path',
        attrs: {
          ...id,
          d: commandsToD(shape.commands, identityConv),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'text': {
      // Local y-counterflip about the anchor so glyphs are upright under the
      // outer y-flip, while position still honours y-up.
      const flip = compose(
        translate(shape.at.x, shape.at.y),
        scale(1, -1),
        translate(-shape.at.x, -shape.at.y),
      )
      const m = mul(transformToMat(shape.transform), flip)
      return {
        tag: 'text',
        attrs: {
          ...id,
          x: fmt(shape.at.x, 4),
          y: fmt(shape.at.y, 4),
          'font-size': fmt(shape.fontSize, 4),
          'font-family': shape.fontFamily ?? 'sans-serif',
          ...(shape.fontWeight ? { 'font-weight': shape.fontWeight } : {}),
          'text-anchor': shape.anchor ?? 'middle',
          'dominant-baseline': 'central',
          transform: toSvgMatrix(m),
          ...paint,
        },
        text: shape.content,
      }
    }
  }
}

// ---- entry ---------------------------------------------------------------

export function resolve(doc: Document): ResolvedDoc {
  const warnings: string[] = []
  const palette = doc.palette ?? {}
  const constrained = applyConstraints(doc, warnings)

  const defs = (constrained.defs ?? []).map((d) => defEl(d, palette, warnings, doc.size))

  // One outer group carries the single normalized→pixel conversion.
  const outer: SvgEl = {
    tag: 'g',
    attrs: { transform: toSvgMatrix(npMatrix(doc.size)) },
    children: constrained.root.children.map((c) => emitShape(c, palette, warnings)),
  }

  return {
    size: doc.size,
    background: colorToCss(constrained.background, palette, warnings),
    defs,
    body: [outer],
    warnings,
  }
}

/** Convenience: resolve + serialize in one call. */
export function compileToSvg(doc: Document): { svg: string; warnings: string[] } {
  // Imported lazily to keep this module focused; serialize is pure.
  const resolved = resolve(doc)
  return { svg: serializeResolved(resolved), warnings: resolved.warnings }
}

// Re-export the serializer through here so callers have one compile entrypoint.
import { serialize as serializeResolved } from './svg'
export { serializeResolved as serialize }
