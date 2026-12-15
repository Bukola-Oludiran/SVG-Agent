import { surfaces, surfaceGradient, type Surface } from '../ir/lighting'
import { buildDesign } from '../illustration/design'
import { expandBrushes } from '../illustration/brush'
import { expandScenery } from '../components/scenery'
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
  Anim,
  Color,
  Constraint,
  Def,
  Document,
  Ease,
  GlobalLight,
  GovernedRasterAsset,
  GradientStop,
  Group,
  Jitter,
  MaterialPreset,
  Paint,
  PathCmd,
  Shape,
  SymmetryOp,
  Transform,
  Vec2,
} from '../ir/types'
import { lerpOklch, oklchLightness, shade } from './color'
import {
  IDENT,
  type Mat,
  apply,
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
import { DEFAULT_GRID_DIVISIONS, GOLDEN_SNAP_RINGS, PHI, npMatrix, ring, round6 } from '../coords/space'
import { cosets, latticeBasis } from '../coords/wallpaper'
import { EXTRUDE_DEFAULT_ANGLE, FLATTEN_TOL, extrudeGeometry, flattenToRings, foldBoolean, lowerToRings, multiPolygonToRings, offsetMultiPolygon, ringsToCommands, unionRings } from './booleans'
import { limbRibbon } from '../geometry/limb'
import { commandsToD } from './path'
import { hashId, mulberry32 } from './prng'
import { lensPreset } from '../ir/lens-presets'
import { glyphRunToMultiPolygon, glyphRunOptsOf, casedContent } from '../type/glyphs'
import type { ResolvedDoc, SvgEl } from './svg'
import { governedRasterDataUri, validateGovernedRasterDocument } from '../raster/governed-fragment'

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
  // Dash lengths are normalized — same units as stroke-width — so emit via the same fmt(.,4); the outer
  // npMatrix scales them with everything else (unless vector-effect:non-scaling-stroke opts out).
  if (paint.strokeDasharray?.length) out['stroke-dasharray'] = paint.strokeDasharray.map((n) => fmt(n, 4)).join(' ')
  if (paint.strokeLinecap != null) out['stroke-linecap'] = paint.strokeLinecap
  if (paint.strokeLinejoin != null) out['stroke-linejoin'] = paint.strokeLinejoin
  if (paint.vectorEffect != null) out['vector-effect'] = paint.vectorEffect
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
    case 'wallpaper': {
      const { v1, v2 } = latticeBasis(op.group, op.cell)
      // Degenerate (collinear / zero-area) cell basis ⇒ no lattice; render the motif ONCE instead of
      // emitting NaN matrices into the SVG (mirrored in booleans.ts to keep the shared-table invariant).
      if (Math.abs(v1.x * v2.y - v2.x * v1.y) < 1e-9) return [[1, 0, 0, 1, 0, 0]]
      const P = cosets(op.group, v1, v2)
      let rows = Math.max(1, Math.floor(op.rows))
      let cols = Math.max(1, Math.floor(op.cols))
      // Deterministic clamp BEFORE the loop so output never explodes resvg/serialize.
      while (rows * cols * P.length > MAX_WALLPAPER_INSTANCES && (rows > 1 || cols > 1)) {
        if (cols >= rows) cols--
        else rows--
      }
      const out: Mat[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Centered on the origin (like the array op), stepping by the GENERAL basis (hex/rhombic safe).
          const ix = c - (cols - 1) / 2
          const iy = r - (rows - 1) / 2
          const cx = v1.x * ix + v2.x * iy
          const cy = v1.y * ix + v2.y * iy
          for (const g of P) out.push(compose(translate(cx, cy), g))
        }
      }
      // includeOriginal:false drops ONLY the exact center-cell identity ([1,0,0,1,0,0]). An EXACT
      // match (not the eps isIdentity) is required: on an oblique cell a glide coset can compose to an
      // eps-identity that is a DISTINCT tile (≈1e-16 translation), which eps would wrongly drop AND
      // which booleans.ts (exact match) keeps — a render/boolean divergence. Exact keeps both in sync.
      return includeOriginal ? out : out.filter((m) => !(m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0))
    }
  }
}
/** Cap on total wallpaper instances (rows·cols·|group|) so a large tiling can't explode the SVG. */
const MAX_WALLPAPER_INSTANCES = 2000

// ---- constraints (pre-pass on a clone) -----------------------------------

function geomCenter(s: Shape): Vec2 {
  switch (s.kind) {
    case 'circle':
    case 'rect':
    case 'ellipse':
    case 'rasterFragment':
      return s.center
    case 'text':
    case 'outlineText':
      return s.at
    case 'line':
      return { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 }
    case 'polyline':
    case 'polygon':
      return centroid(s.points)
    case 'limb':
      return centroid(s.joints)
    case 'path':
      return centroid(
        s.commands.flatMap((c) => ('to' in c ? [c.to] : [])),
      )
    case 'group':
      return centroid(s.children.map(geomCenter))
    case 'symmetry':
      return geomCenter(s.child)
    case 'boolean':
      // Best-effort: centroid of operand centers. At runtime applyConstruction
      // lowers booleans to a `path` before any pass calls geomCenter; this arm
      // exists for exhaustiveness + measuring a not-yet-lowered boolean by id.
      return centroid(s.children.map(geomCenter))
    case 'offset':
      // Best-effort: the child's center (offset preserves the center). Lowered
      // to a `path` at runtime; this arm exists for exhaustiveness + by-id measure.
      return geomCenter(s.child)
    case 'extrude':
      // The near (top) face sits at the child's center; the body trails off it.
      // Lowered to a group at runtime; this arm exists for exhaustiveness + by-id measure.
      return geomCenter(s.child)
    case 'lens':
      // The loupe disc is centered on `center` (lowered to a group at runtime).
      return s.center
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
  if (root.kind === 'lens') root.children.forEach((c) => indexById(c, map))
}

/** A `grid` Def's divisions (default DEFAULT_GRID_DIVISIONS) + golden flag. */
type GridDef = Extract<Def, { kind: 'grid' }>

/** Snap a point to the nearest 1/divisions lattice, quantized to 6 dp (idempotent
 *  because the lattice itself is on the 6-dp grid). No RNG / Date. */
export function snapPoint(p: Vec2, divisions: number): Vec2 {
  const step = 1 / divisions
  return { x: round6(Math.round(p.x / step) * step), y: round6(Math.round(p.y / step) * step) }
}

/** Snap one coordinate to the nearest pre-quantized golden ring (signed: ±ring). */
function snapGolden(v: number): number {
  let best = v
  let bestD = Infinity
  for (const r of GOLDEN_SNAP_RINGS) {
    for (const cand of [r, -r]) {
      const d = Math.abs(v - cand)
      if (d < bestD) {
        bestD = d
        best = cand
      }
    }
  }
  return round6(best)
}

/** A circle's r / ellipse's rx|ry / rect's width|height for goldenRatio sizing. */
function shapeRadius(s: Shape, axis: 'x' | 'y' | 'r'): number | undefined {
  switch (s.kind) {
    case 'circle':
      return s.r
    case 'ellipse':
      return axis === 'y' ? s.ry : s.rx
    case 'rect':
      return axis === 'y' ? s.height : s.width
    default:
      return undefined
  }
}
function setShapeRadius(s: Shape, axis: 'x' | 'y' | 'r', value: number): boolean {
  switch (s.kind) {
    case 'circle':
      s.r = value
      return true
    case 'ellipse':
      if (axis === 'y') s.ry = value
      else s.rx = value
      return true
    case 'rect':
      if (axis === 'y') s.height = value
      else s.width = value
      return true
    default:
      return false
  }
}

function applyConstraints(doc: Document, warnings: string[]): Document {
  // Snapping (shape-level `snap` ref) or new construction constraints also trigger
  // the clone path — but a doc with none of these stays byte-identical via the
  // early returns below.
  // Short-circuit: only walk the tree for a snap ref when there are no constraints
  // (a constraints doc takes the clone path regardless). Output stays byte-identical.
  if (!doc.constraints?.length && !anySnap(doc.root)) return doc
  const clone: Document = structuredClone(doc)
  const map = new Map<string, Shape>()
  indexById(clone.root, map)
  const grids = new Map<string, GridDef>()
  for (const d of clone.defs ?? []) if (d.kind === 'grid') grids.set(d.id, d)

  const get = (id: string): Shape | undefined => {
    const s = map.get(id)
    if (!s) warnings.push(`constraint references unknown id "${id}"`)
    return s
  }

  // Resolve shape-level `snap` refs FIRST (so an explicit constraint can override
  // a snapped position), walking the pre-expansion tree.
  applySnapRefs(clone.root, grids, warnings)

  for (const c of clone.constraints ?? []) {
    if (c.kind === 'align' || c.kind === 'distribute') {
      const ids = c.kind === 'align' ? [c.a,c.b] : c.ids
      const siblings = (node: Shape): boolean => node.kind === 'group' &&
        (ids.every(id => node.children.some(child => child.id === id)) || node.children.some(siblings))
      if (!siblings(clone.root)) {
        warnings.push(`${c.kind} needs sibling targets in a common group`)
        continue
      }
    }
    applyConstraint(c, get, grids, warnings)
  }
  return clone
}

/** Pre-order scan: does any shape carry a `snap` ref? */
function anySnap(s: Shape): boolean {
  if (s.snap) return true
  if (s.kind === 'group') return s.children.some(anySnap)
  if (s.kind === 'symmetry') return anySnap(s.child)
  if (s.kind === 'boolean') return s.children.some(anySnap)
  if (s.kind === 'offset') return anySnap(s.child)
  if (s.kind === 'lens') return s.children.some(anySnap)
  return false
}

/** Snap a single shape's effective center per its `snap`/`snapTo`. */
function snapShape(s: Shape, grids: Map<string, GridDef>, warnings: string[]): void {
  if (!s.snap) return
  const g = grids.get(s.snap)
  if (!g) {
    warnings.push(`shape '${s.id ?? '<anon>'}' snap references unknown grid "${s.snap}"`)
    return
  }
  const mode = s.snapTo ?? 'cell'
  const divisions = g.divisions ?? DEFAULT_GRID_DIVISIONS
  const c = effectiveCenter(s)
  let target = { x: c.x, y: c.y }
  if (mode === 'cell' || mode === 'both') target = snapPoint(target, divisions)
  if (mode === 'golden' || mode === 'both') target = { x: snapGolden(target.x), y: snapGolden(target.y) }
  setCenter(s, target)
}

/** Walk the authored (pre-expansion) tree resolving every `snap` ref. */
function applySnapRefs(s: Shape, grids: Map<string, GridDef>, warnings: string[]): void {
  snapShape(s, grids, warnings)
  if (s.kind === 'group') s.children.forEach((c) => applySnapRefs(c, grids, warnings))
  else if (s.kind === 'symmetry') applySnapRefs(s.child, grids, warnings)
  else if (s.kind === 'boolean') s.children.forEach((c) => applySnapRefs(c, grids, warnings))
  else if (s.kind === 'offset') applySnapRefs(s.child, grids, warnings)
  else if (s.kind === 'lens') s.children.forEach((c) => applySnapRefs(c, grids, warnings))
}

function applyConstraint(
  c: Constraint,
  get: (id: string) => Shape | undefined,
  grids: Map<string, GridDef>,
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
    case 'snapGrid': {
      const g = grids.get(c.grid)
      if (!g) {
        warnings.push(`snapGrid references unknown grid "${c.grid}"`)
        break
      }
      const divisions = g.divisions ?? DEFAULT_GRID_DIVISIONS
      for (const id of c.ids) {
        const n = get(id)
        if (n) setCenter(n, snapPoint(effectiveCenter(n), divisions))
      }
      break
    }
    case 'goldenRatio': {
      const a = get(c.a)
      const b = get(c.b)
      if (!a || !b) break
      const ra = shapeRadius(a, c.axis)
      if (ra == null) {
        warnings.push(`goldenRatio: shape "${c.a}" has no size on axis "${c.axis}"`)
        break
      }
      if (!setShapeRadius(b, c.axis, round6(ra / PHI))) {
        warnings.push(`goldenRatio: shape "${c.b}" has no settable size on axis "${c.axis}"`)
      }
      break
    }
    case 'align':
    case 'distribute': {
      const ids = c.kind === 'align' ? [c.a, c.b] : c.ids
      if (new Set(ids).size !== ids.length || ids.length < 2) {
        warnings.push(`${c.kind} requires distinct targets`)
        break
      }
      const nodes = ids.map(get)
      const axis = c.kind === 'distribute' ? c.axis : ['top','bottom','cy'].includes(c.edge) ? 'y' : 'x'
      const items = nodes.flatMap(node => {
        if (!node) return []
        const localWarnings: string[] = []
        const box = contentBBox({kind:'group',children:[node]}, localWarnings)
        if (!box || localWarnings.length) return []
        const lo = axis === 'x' ? box.minX : box.minY
        const hi = axis === 'x' ? box.maxX : box.maxY
        return [{node, lo, hi}]
      })
      if (items.length !== ids.length) {
        warnings.push(`${c.kind}: unable to measure all targets`)
        break
      }
      const shift = (s: Shape, d: number) => {
        const center = effectiveCenter(s)
        center[axis] += d
        setCenter(s, center)
      }
      if (c.kind === 'align') {
        const edge = ({lo, hi}: typeof items[number]) =>
          c.edge === 'left' || c.edge === 'bottom' ? lo : c.edge === 'right' || c.edge === 'top' ? hi : (lo + hi) / 2
        shift(items[0]!.node, edge(items[1]!) - edge(items[0]!))
      } else {
        items.sort((a,b) => a.lo - b.lo)
        const span = items.at(-1)!.hi - items[0]!.lo
        const gap = (span - items.reduce((n,i) => n + i.hi - i.lo, 0)) / (items.length - 1)
        let start = items[0]!.hi + gap
        for (const item of items.slice(1,-1)) {
          shift(item.node, start - item.lo)
          start += item.hi - item.lo + gap
        }
      }
      break
    }
  }
}

// ---- construction (Slice B: applyConstruction — lower booleans to paths) -
//
// Lowers every `boolean` (and, in Slice C, `offset`) construction node to a
// single `kind:'path'` the existing emitter already renders. Runs AFTER
// applyConstraints (so post-constraint geometry feeds the boolean) and BEFORE
// applyMaterials/expandConics (so materials/conics operate on a `path` result
// with zero edits to those passes — lower to `path`, re-enter the existing road).
//
// Determinism: structuredClone; the live IR is never mutated. The flatten
// tolerance is a MODULE CONSTANT (never derived from doc.size) so a fixed IR
// yields a fixed vertex count at every render size.
//
// Throw-safety (the biggest failure mode): polygon-clipping is documented to
// THROW on degenerate input. EVERY engine call sits inside the per-node try/catch
// below — on throw we push a warning and emit NOTHING for that node, never let a
// throw escape compileToSvg (the adopt gate calls it). A pushed warning →
// warnings.length !== 0 → generate.ts does not adopt. Surfaced, never silent.

function hasConstruction(s: Shape): boolean {
  if (s.kind === 'boolean' || s.kind === 'offset' || s.kind === 'extrude' || s.kind === 'lens' || s.kind === 'outlineText' || s.kind === 'limb') return true
  if (s.kind === 'group') return s.children.some(hasConstruction)
  if (s.kind === 'symmetry') return hasConstruction(s.child)
  return false
}

/** Lower one boolean node to a single PathShape (or null on empty/failure). */
function lowerBoolean(
  node: Extract<Shape, { kind: 'boolean' }>,
  warnings: string[],
): Shape | null {
  const tol = node.flattenTol ?? FLATTEN_TOL
  try {
    // Targeted diagnostic: an operand that lowers to NO geometry (e.g. a line/text
    // leaf — unsupported as a boolean operand in v1) is otherwise silently dropped
    // by union / silently empties the result under intersect. Name the offending
    // operand's kind/id so the autonomous revise loop learns the cause.
    for (const child of node.children) {
      if (lowerToRings(child, tol).length === 0) {
        warnings.push(
          `boolean operand '${child.id ?? '<anon>'}' kind ${child.kind} contributed no geometry, unsupported in v1`,
        )
      }
      // A PARTIAL glyph loss (some letters survive) wouldn't trip the no-geometry check above — scan
      // the operand subtree so a dropped letter inside the boolean is surfaced, not silent.
      warnOperandDroppedGlyphs(child, tol, warnings)
    }
    const mp = foldBoolean(node.op, node.children, tol)
    const rings = multiPolygonToRings(mp)
    const commands = ringsToCommands(rings)
    if (commands.length === 0) {
      warnings.push(`boolean '${node.id ?? '<anon>'}' produced an empty result`)
      return null
    }
    return inheritPath(node, commands)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    warnings.push(`boolean '${node.id ?? '<anon>'}' failed: ${msg}`)
    return null
  }
}

/**
 * Build the lowered PathShape, inheriting the construction node's own
 * id/transform/paint/material/clip/mask/elevation/jitter and forcing evenodd
 * (so holes/counters render via the shipped fillRule lane). Operand/child paint
 * is intentionally discarded — paint the construction node, not its operands.
 */
function inheritPath(node: Shape, commands: PathCmd[]): Shape {
  const paint: Paint = { ...(node.paint ?? {}), fillRule: 'evenodd' }
  return {
    kind: 'path',
    commands,
    paint,
    ...(node.id != null ? { id: node.id } : {}),
    ...(node.transform != null ? { transform: node.transform } : {}),
    ...(node.material != null ? { material: node.material } : {}),
    ...(node.clip != null ? { clip: node.clip } : {}),
    ...(node.mask != null ? { mask: node.mask } : {}),
    ...(node.elevation != null ? { elevation: node.elevation } : {}),
    ...(node.jitter != null ? { jitter: node.jitter } : {}),
    // Carry animations onto the lowered path so a Boolean/Offset can be animated (drawOn/fadeIn/
    // slideIn apply generically to the path; kineticText hits the text-only guard → a clear warning).
    ...(node.animate != null ? { animate: node.animate } : {}),
  }
}

/**
 * Surface dropped glyphs for outlineText reached through the OPERAND lowering path (inside a
 * boolean/offset/extrude). That path computes geometry through the pure kernel (foldBoolean/offset/
 * extrude → lowerToRings), which has no `warnings` channel — so a PARTIAL glyph loss (some letters
 * still render) would be silent: lowerBoolean's "operand contributed no geometry" check only catches
 * TOTAL loss. This walks the operand subtree and re-runs the (memoized-font) glyph engine purely to
 * detect drops, emitting the SAME warning the top-level lowerOutlineText does. A throw here (e.g. a
 * missing font) is swallowed — the geometry path's own try/catch surfaces it, so we don't double-warn.
 * Geometry is computed separately by the kernel; this is diagnostics only. (outlineText inside a lens
 * or group-under-lens isn't walked: a lens-as-operand contributes no geometry and gets its own warning.)
 */
function warnOperandDroppedGlyphs(s: Shape, tolFallback: number, warnings: string[]): void {
  switch (s.kind) {
    case 'outlineText':
      try {
        const { droppedGlyphs, offPathGlyphs } = glyphRunToMultiPolygon(
          casedContent(s.content, s.case),
          s.font,
          s.at,
          glyphRunOptsOf(s),
          s.flattenTol ?? tolFallback,
        )
        if (droppedGlyphs.length > 0) {
          warnings.push(`outlineText '${s.id ?? '<anon>'}' dropped sub-tolerance glyph(s): ${JSON.stringify(droppedGlyphs.join(''))}`)
        }
        if (offPathGlyphs.length > 0) {
          warnings.push(`outlineText '${s.id ?? '<anon>'}' has glyph(s) past the path ends: ${JSON.stringify(offPathGlyphs.join(''))} (raise startOffset or lengthen the path)`)
        }
        if (s.onPath && s.onPath.commands.filter((c) => c.op === 'M').length > 1) {
          warnings.push(`outlineText '${s.id ?? '<anon>'}' onPath spine has multiple subpaths — only the first is used`)
        }
        if (s.onPath && s.vertical) {
          warnings.push(`outlineText '${s.id ?? '<anon>'}' has both onPath and vertical — vertical is ignored (the run rides the spine)`)
        }
      } catch {
        /* surfaced by the geometry path's try/catch — don't double-warn */
      }
      return
    case 'group':
    case 'boolean':
      s.children.forEach((c) => warnOperandDroppedGlyphs(c, tolFallback, warnings))
      return
    case 'symmetry':
    case 'offset':
    case 'extrude':
      warnOperandDroppedGlyphs(s.child, tolFallback, warnings)
      return
    default:
      return
  }
}

/**
 * Lower one outlineText node to a single evenodd PathShape of real glyph outlines (or null on
 * empty/failure). The keystone of "type IS geometry": the glyph run is unioned into ONE clean
 * MultiPolygon (the union heal in glyphRunToMultiPolygon), then converted to commands and wrapped
 * via inheritPath (forcing evenodd so counters/holes render). Throw-safe like lowerBoolean/lowerOffset
 * — a missing vendored font file makes opentype.loadSync throw → a warning + null (fail-loud, blocks
 * the adopt gate), never a silent fallback to a system face.
 */
function lowerOutlineText(
  node: Extract<Shape, { kind: 'outlineText' }>,
  warnings: string[],
): Shape | null {
  const tol = node.flattenTol ?? FLATTEN_TOL
  try {
    const { mp, droppedGlyphs, offPathGlyphs } = glyphRunToMultiPolygon(
      casedContent(node.content, node.case),
      node.font,
      node.at,
      glyphRunOptsOf(node),
      tol,
    )
    // A non-space glyph that vanished sub-tolerance is a DROPPED letter — surface it (a pushed warning
    // blocks the adopt gate), never let the word silently lose characters.
    if (droppedGlyphs.length > 0) {
      warnings.push(`outlineText '${node.id ?? '<anon>'}' dropped sub-tolerance glyph(s): ${JSON.stringify(droppedGlyphs.join(''))}`)
    }
    // A glyph whose on-path anchor ran past a spine end is silently missing — surface it too.
    if (offPathGlyphs.length > 0) {
      warnings.push(`outlineText '${node.id ?? '<anon>'}' has glyph(s) past the path ends: ${JSON.stringify(offPathGlyphs.join(''))} (raise startOffset or lengthen the path)`)
    }
    // The glyph engine rides only the FIRST spine subpath — surface a multi-M spine, never silently truncate.
    if (node.onPath && node.onPath.commands.filter((c) => c.op === 'M').length > 1) {
      warnings.push(`outlineText '${node.id ?? '<anon>'}' onPath spine has multiple subpaths — only the first is used`)
    }
    if (node.onPath && node.vertical) {
      warnings.push(`outlineText '${node.id ?? '<anon>'}' has both onPath and vertical — vertical is ignored (the run rides the spine)`)
    }
    const rings = multiPolygonToRings(mp)
    const commands = ringsToCommands(rings)
    if (commands.length === 0) {
      warnings.push(`outlineText '${node.id ?? '<anon>'}' produced no geometry (empty content or unrenderable glyphs)`)
      return null
    }
    return inheritPath(node, commands)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    warnings.push(`outlineText '${node.id ?? '<anon>'}' failed: ${msg}`)
    return null
  }
}

/** Lower one offset node to a single PathShape (or null on empty/failure). */
/** Lower one limb to a single filled path (self-unioned ribbon) that remembers its joints. */
function lowerLimb(node: Extract<Shape, { kind: 'limb' }>, warnings: string[]): Shape | null {
  try {
    const rings = multiPolygonToRings(unionRings([limbRibbon(node.joints, node.widths, { smooth: node.smooth })]))
    if (!rings.length) {
      warnings.push(`limb '${node.id ?? '<anon>'}' produced no geometry`)
      return null
    }
    return {
      kind: 'path',
      commands: ringsToCommands(rings),
      joints: node.joints,
      ...(node.paint != null ? { paint: node.paint } : {}),
      ...(node.id != null ? { id: node.id } : {}),
      ...(node.transform != null ? { transform: node.transform } : {}),
      ...(node.clip != null ? { clip: node.clip } : {}),
      ...(node.mask != null ? { mask: node.mask } : {}),
      ...(node.jitter != null ? { jitter: node.jitter } : {}),
      ...(node.animate != null ? { animate: node.animate } : {}),
    }
  } catch (e) {
    warnings.push(`limb '${node.id ?? '<anon>'}' failed: ${e instanceof Error ? e.message : String(e)}`)
    return null
  }
}

function lowerOffset(
  node: Extract<Shape, { kind: 'offset' }>,
  warnings: string[],
): Shape | null {
  const tol = node.flattenTol ?? FLATTEN_TOL
  const join = node.join ?? 'round'
  try {
    // Surface dropped glyphs for any outlineText in the offset's child subtree (the operand path is
    // warning-free; a partial loss would otherwise be silent).
    warnOperandDroppedGlyphs(node.child, tol, warnings)
    // Lower the child to a MultiPolygon, offset it, heal via self-union (both the
    // offset and the heal call may throw — covered by this single try/catch §3).
    const childMp = lowerToRings(node.child, tol)
    const offsetMp = offsetMultiPolygon(childMp, node.by, join)
    const rings = multiPolygonToRings(offsetMp)
    const commands = ringsToCommands(rings)
    if (commands.length === 0) {
      warnings.push(`offset '${node.id ?? '<anon>'}' produced an empty result`)
      return null
    }
    return inheritPath(node, commands)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    warnings.push(`offset '${node.id ?? '<anon>'}' failed: ${msg}`)
    return null
  }
}

// ---- 2.5D extrusion lowering (extrude → a Group of shaded paths) ----------
//
// Consumes the pure, color-free `extrudeGeometry` kernel and bakes light-driven
// face colors here (the kernel never touches color). Faces are plain hex-fill
// paths with NO `material`, so the later applyMaterials pass leaves them untouched
// (no double-shading). Light is raw y-up `lightDir` (NO toFilterDir — we emit
// geometry/colors, not a filter def). Throw-safe like lowerBoolean/lowerOffset.
const EXTRUDE_TOP_LIGHTEN = 0.1
const EXTRUDE_SIDE_DARKEN = -0.16
const EXTRUDE_LAMBERT_GAIN = 0.1
const EXTRUDE_BAND_DARKEN = -0.45
const EXTRUDE_SIDE_FLOOR = -0.45
const EXTRUDE_SIDE_CEIL = -0.02
const EXTRUDE_FACE_STROKE_W = 0.004

/** The first shadeable fill in a subtree (the extrude block's base color). Prefers the node's own
 *  paint; falls back to the child's fill so authoring either on the Extrude OR on its child works. */
function findFill(s: Shape): Color | undefined {
  if (s.paint?.fill != null && s.paint.fill.kind !== 'none') return s.paint.fill
  switch (s.kind) {
    case 'group':
    case 'boolean':
    case 'lens':
      for (const c of s.children) {
        const f = findFill(c)
        if (f != null) return f
      }
      return undefined
    case 'symmetry':
    case 'offset':
    case 'extrude':
      return findFill(s.child)
    default:
      return undefined
  }
}

/** A lowered extrusion face: a plain hex-fill path with a self-coloured hairline stroke (kills AA seams). */
function facePath(commands: PathCmd[], fillHex: string): Extract<Shape, { kind: 'path' }> {
  return {
    kind: 'path',
    commands,
    paint: {
      fill: { kind: 'hex', value: fillHex },
      stroke: { kind: 'hex', value: fillHex },
      strokeWidth: EXTRUDE_FACE_STROKE_W,
      fillRule: 'evenodd',
    },
  }
}

/** Lower one extrude node to a Group of shaded path faces (or null on empty/failure). */
function lowerExtrude(
  node: Extract<Shape, { kind: 'extrude' }>,
  palette: Record<string, Color>,
  globalLight: GlobalLight | undefined,
  warnings: string[],
): Shape | null {
  const tol = node.flattenTol ?? FLATTEN_TOL
  try {
    // Surface dropped glyphs for any outlineText in the extruded child subtree (the operand path is
    // warning-free; a partial loss would otherwise be silent).
    warnOperandDroppedGlyphs(node.child, tol, warnings)
    const geo = extrudeGeometry(node.child, node.depth, node.angleDeg ?? EXTRUDE_DEFAULT_ANGLE, tol)
    if (geo.top.length === 0) {
      warnings.push(`extrude '${node.id ?? '<anon>'}' child contributed no geometry, unsupported in v1`)
      return null
    }
    // Base color: findFill encodes the node-then-child preference AND skips `none`, so an explicit
    // none on the node still falls through to the child's color. colorToCss then resolves
    // hex/hsl→hex/palette-ref; only none/url/unparseable fall back to a neutral mid-gray.
    const css = colorToCss(findFill(node), palette, warnings)
    const base = css != null && css !== 'none' && !css.startsWith('url(') && oklchLightness(css) != null ? css : '#888888'

    const light: GlobalLight = {
      angleDeg: globalLight?.angleDeg ?? DEFAULT_LIGHT.angleDeg,
      intensity: globalLight?.intensity ?? DEFAULT_LIGHT.intensity,
      elevation: globalLight?.elevation ?? DEFAULT_LIGHT.elevation,
    }
    const L = lightDir(light)
    const I = Math.max(0, Math.min(2, light.intensity ?? 1))
    const elevAtten = Math.sin(((light.elevation ?? 45) * Math.PI) / 180)
    const dLTop = EXTRUDE_TOP_LIGHTEN * I * (0.5 + 0.5 * elevAtten)

    const children: Shape[] = []
    // [0] dark base band (AA-crack backstop), painted first.
    if (geo.band.length > 0) children.push(facePath(ringsToCommands(geo.band), shade(base, EXTRUDE_BAND_DARKEN)))
    // [1..k] per-edge Lambert-shaded side walls. geo.facets is pre-ordered far→near by the kernel so
    // concave overlapping walls stack right; shade is monotonic in n·L (walls facing the light lighter).
    for (const f of geo.facets) {
      const dot = Math.max(-1, Math.min(1, f.n[0] * L.ux + f.n[1] * L.uy))
      const dL = Math.max(EXTRUDE_SIDE_FLOOR, Math.min(EXTRUDE_SIDE_CEIL, EXTRUDE_SIDE_DARKEN + EXTRUDE_LAMBERT_GAIN * I * dot))
      children.push(facePath(ringsToCommands([f.ring]), shade(base, dL)))
    }
    // [last] top face — the bright near face, painted over everything.
    children.push(facePath(ringsToCommands(geo.top), shade(base, dLTop)))
    // NOTE: node.elevation is intentionally NOT consumed — elevation is inert without a `material`
    // (applyMaterials processes only material-bearing shapes) codebase-wide, and extrude faces carry
    // none by design (avoiding double-shading). The field still round-trips on the node.

    return {
      kind: 'group',
      children,
      ...(node.id != null ? { id: node.id } : {}),
      ...(node.transform != null ? { transform: node.transform } : {}),
      ...(node.clip != null ? { clip: node.clip } : {}),
      ...(node.mask != null ? { mask: node.mask } : {}),
      ...(node.animate != null ? { animate: node.animate } : {}),
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    warnings.push(`extrude '${node.id ?? '<anon>'}' failed: ${msg}`)
    return null
  }
}

// ---- lens lowering (P2: lower a `lens` → a clipped, magnify-scaled Group + meniscus + glint) -------
//
// The SVG/vector twin of Scopper's raster `lens` displacement. The magnify core is IDENTICAL optics:
// Scopper samples the source at `c + (p−c)/M` (a small region around c fills the disc); here the
// vector subtree is SCALED by M about c (a point at offset v from c moves to M·v) and clipped to the
// disc — the exact inverse-image, so the same authored magnify reads the same on both engines, but as
// crisp re-scaled vectors instead of resampled pixels. refract/edge (raster displacement concepts)
// have no crisp vector analog → the soft glass look is faked with a radialGradient meniscus (honest
// ceiling, mirrors Picasso's stance elsewhere). Pushes the generated clipPath + radialGradient Defs
// to `newDefs`. Children are assumed ALREADY lowered (the rewrite recurses before calling this).

const LENS_CLIP_PREFIX = '__lens_clip_'
const LENS_MENISCUS_PREFIX = '__lens_men_'
const LENS_VIGNETTE_PREFIX = '__lens_vig_'

function lowerLens(node: Extract<Shape, { kind: 'lens' }>, key: string, newDefs: Def[]): Shape {
  const c = node.center
  const R = node.radius
  const M = Math.max(1e-3, node.magnify)
  // Optical character: explicit field > named preset > hardcoded default. An absent preset leaves all
  // three at their original defaults, so unpresetted lenses lower byte-identically.
  const ps = lensPreset(node.preset)
  const meniscus = node.meniscus ?? ps.meniscus ?? true
  const glint = node.glint ?? ps.glint ?? true
  const vignetteAmt = node.vignette ?? ps.vignette ?? 0
  const clipId = `${LENS_CLIP_PREFIX}${key}`
  newDefs.push({ kind: 'clipPath', id: clipId, shape: { kind: 'circle', center: c, r: R } })

  // Magnify = scale M ABOUT center. Under the IR's T·R·S order a transform maps p → translate + M·p,
  // so { scale:M, translate:c·(1−M) } == translate(c)·scale(M)·translate(−c) (center fixed; offset v→Mv).
  const magnified: Shape = {
    kind: 'group',
    transform: { translate: { x: c.x * (1 - M), y: c.y * (1 - M) }, scale: M },
    children: node.children,
  }
  // The disc clip rides its OWN wrapper with NO transform: a userSpaceOnUse clip on the magnify group
  // would be scaled by M too (→ a disc of radius M·R). Separated, the clip stays exactly radius R.
  const children: Shape[] = [{ kind: 'group', clip: clipId, children: [magnified] }]

  // Vignette (P3): a dark-rim overlay disc, painted OVER the magnified content, UNDER the meniscus/glint.
  // objectBoundingBox radial over the disc (cx,cy=0.5 = c; r=0.5 = R). The opacity profile MIRRORS
  // Scopper's `rn²·lt` cmul-darkening (shared LensSpec contract): rises ~quadratically from 0 at the
  // center, peaks at V just INSIDE the rim (offset ≈0.86, matching Scopper's peak), then fades back to 0
  // AT the rim (offset 1) → a SEAMLESS edge, not a hard dark ring. (radialGradient pads with the last
  // stop, so it also stays 0 beyond R.) Absent / ≤0 ⇒ no overlay. NOTE: Scopper additionally scales
  // vignette by the layer `amount`; this static SVG has no `amount`, so cross-engine depth matches at amount=1.
  const V = Math.min(1, Math.max(0, vignetteAmt))
  if (V > 0) {
    const vigId = `${LENS_VIGNETTE_PREFIX}${key}`
    newDefs.push({
      kind: 'radialGradient',
      id: vigId,
      center: { x: 0.5, y: 0.5 },
      r: 0.5,
      stops: [
        { offset: 0, color: { kind: 'hex', value: '#000000' }, opacity: 0 },
        { offset: 0.5, color: { kind: 'hex', value: '#000000' }, opacity: 0.25 * V },
        { offset: 0.71, color: { kind: 'hex', value: '#000000' }, opacity: 0.5 * V },
        { offset: 0.86, color: { kind: 'hex', value: '#000000' }, opacity: V },
        { offset: 1, color: { kind: 'hex', value: '#000000' }, opacity: 0 },
      ],
    })
    children.push({ kind: 'circle', center: c, r: R, paint: { fill: { kind: 'url', id: vigId }, stroke: { kind: 'none' } } })
  }

  if (meniscus) {
    // Glass rim: transparent core → faint inner highlight → thin dark edge. objectBoundingBox radial
    // over the disc (cx,cy=0.5 = c; r=0.5 = R), so it needs no userSpaceOnUse and tracks the disc.
    const menId = `${LENS_MENISCUS_PREFIX}${key}`
    newDefs.push({
      kind: 'radialGradient',
      id: menId,
      center: { x: 0.5, y: 0.5 },
      r: 0.5,
      stops: [
        { offset: 0, color: { kind: 'hex', value: '#ffffff' }, opacity: 0 },
        { offset: 0.8, color: { kind: 'hex', value: '#ffffff' }, opacity: 0 },
        { offset: 0.9, color: { kind: 'hex', value: '#ffffff' }, opacity: 0.18 },
        { offset: 0.985, color: { kind: 'hex', value: '#1a2026' }, opacity: 0.34 },
        { offset: 1, color: { kind: 'hex', value: '#1a2026' }, opacity: 0.5 },
      ],
    })
    children.push({ kind: 'circle', center: c, r: R, paint: { fill: { kind: 'url', id: menId }, stroke: { kind: 'none' } } })
  }

  if (glint) {
    // A soft specular streak in the upper-left (y-up: +y is up), sized to sit comfortably INSIDE the
    // disc (no clip needed). Rotated about its own center via group(translate·rotate)>ellipse(origin)
    // — a bare `rotate` on the ellipse would pivot about the canvas origin, not the glint.
    const gx = c.x - R * 0.3
    const gy = c.y + R * 0.42
    children.push({
      kind: 'group',
      transform: { translate: { x: gx, y: gy }, rotate: 35 },
      children: [
        { kind: 'ellipse', center: { x: 0, y: 0 }, rx: R * 0.26, ry: R * 0.1, paint: { fill: { kind: 'hex', value: '#ffffff' }, opacity: 0.4, stroke: { kind: 'none' } } },
      ],
    })
  }

  // The outer group inherits the lens node's own identity/transform/paint/clip(author)/mask/elevation/
  // animate so the whole loupe slots into the tree exactly where the node was (mirrors lowerExtrude).
  return {
    kind: 'group',
    children,
    ...(node.id != null ? { id: node.id } : {}),
    ...(node.transform != null ? { transform: node.transform } : {}),
    ...(node.paint != null ? { paint: node.paint } : {}),
    ...(node.clip != null ? { clip: node.clip } : {}),
    ...(node.mask != null ? { mask: node.mask } : {}),
    ...(node.elevation != null ? { elevation: node.elevation } : {}),
    ...(node.animate != null ? { animate: node.animate } : {}),
  }
}

/**
 * Pure pass: lower booleans/offsets/extrudes/lenses to primitives. No-op fast-path (returns the input
 * BY REFERENCE) when the doc carries no construction node → logo IR byte-identical.
 */
export function applyConstruction(doc: Document, warnings: string[]): Document {
  // `grid` Defs are pure author-time guides — they must be DROPPED before defEl
  // (a defEl guard throws if one leaks), so a grid-only doc (no boolean/offset)
  // still enters the clone path below to strip them.
  const hasGridDef = (doc.defs ?? []).some((d) => d.kind === 'grid')
  if (!hasConstruction(doc.root) && !hasGridDef) return doc
  const clone: Document = structuredClone(doc)
  // Lens lowering generates Defs (a disc clipPath + a meniscus radialGradient per lens) — collected
  // here and appended after the tree rewrite. A counter keys anonymous lenses deterministically (the
  // rewrite is a stable pre-order walk), mirroring expandConics' `host.id ?? conic.id` keying.
  const newDefs: Def[] = []
  let lensCounter = 0

  // Rewrite a shape; returns the replacement, or null to drop it (empty/failed
  // construction node — a warning was already pushed).
  const rewrite = (s: Shape): Shape | null => {
    switch (s.kind) {
      case 'boolean':
        return lowerBoolean(s, warnings)
      case 'offset':
        return lowerOffset(s, warnings)
      case 'limb':
        return lowerLimb(s, warnings)
      case 'outlineText':
        return lowerOutlineText(s, warnings)
      case 'extrude':
        return lowerExtrude(s, clone.palette ?? {}, clone.globalLight, warnings)
      case 'lens': {
        // Recurse into the magnified subtree FIRST (a Lens may contain a boolean / another Lens).
        const children = s.children.map(rewrite).filter((c): c is Shape => c !== null)
        return lowerLens({ ...s, children }, s.id ?? `lens${lensCounter++}`, newDefs)
      }
      case 'group': {
        const children = s.children.map(rewrite).filter((c): c is Shape => c !== null)
        return { ...s, children }
      }
      case 'symmetry': {
        const child = rewrite(s.child)
        if (child === null) return null
        return { ...s, child }
      }
      default:
        return s
    }
  }

  clone.root = { ...clone.root, children: clone.root.children.map(rewrite).filter((c): c is Shape => c !== null) }
  // Drop `grid` Defs (resolver-only guides; defEl throw-guards them) + append lens-generated Defs.
  const baseDefs = (clone.defs ?? []).filter((d) => d.kind !== 'grid')
  if (baseDefs.length || newDefs.length) clone.defs = [...baseDefs, ...newDefs]
  else if (clone.defs) clone.defs = baseDefs
  return clone
}

// ---- materials (Slice 3: applyMaterials keystone pass) -------------------
//
// A pure, table-driven pass that walks shapes in stable pre-order by id and,
// for each shape carrying a `material`, derives every gradient/bevel/shadow Def
// the skeuomorphic look needs — the model never authors filter primitives.
//
// Determinism: returns a structuredClone; the live IR is NEVER mutated (the
// agent re-renders to self-critique, so the same IR must reproduce the same SVG).
// Def ids are derived from `shape.id` (or a synthesized pre-order index), never
// random. Merge-not-overwrite: an explicit author fill/filter always wins.
//
// The SINGLE y-flip site (invariant 6): authoring light is y-up CCW; the resolved
// filter coordinate space is y-down (it lives inside the outer npMatrix group).
// `toFilterDir` flips y EXACTLY ONCE when deriving any direction from globalLight.

/**
 * A resolver-INTERNAL Def kind. `specularLighting` is never authored by the
 * model (so it does NOT live in the IR `Def` union or the zod schema); it is
 * synthesized inside `applyMaterials` and consumed only by `defEl`. We widen the
 * local defs space to this supertype so it stays type-safe end-to-end.
 */
type MatDef =
  | Def
  | { kind: 'specularLighting'; id: string; azimuth: number; elevation: number; specularConstant: number }

const DEFAULT_LIGHT: Required<GlobalLight> = { angleDeg: 90, intensity: 1, elevation: 45 }

/** Unit light vector in authoring (y-up) space. */
function lightDir(l: GlobalLight): { ux: number; uy: number } {
  const t = (l.angleDeg * Math.PI) / 180
  return { ux: Math.cos(t), uy: Math.sin(t) }
}

/** The ONLY y-flip: authoring y-up → resolved filter y-down (flip y once). */
function toFilterDir(d: { ux: number; uy: number }): { dx: number; dy: number } {
  return { dx: d.ux, dy: -d.uy }
}

/** Extract a base hex color from a paint fill, else a neutral default. */
function baseColorOf(paint: Paint | undefined): string {
  const f = paint?.fill
  if (f && f.kind === 'hex') return f.value
  return '#888888'
}

interface MaterialCtx {
  id: string
  light: Required<GlobalLight>
  elevation: number
  baseColor: string
  solid?: string
}

interface MaterialOutput {
  /** Fill Def (gradient/conic) to assign if the shape has no explicit fill. */
  fillDef?: Def
  /** Bevel Def to prepend to the filter chain. */
  bevelDef?: Def
  /** A specular/diffuse lighting Def to prepend (the Lambert/Phong row). */
  lightingDef?: MatDef
  /** Drop-shadow Defs (contact-AO + soft cast) to prepend. */
  shadowDefs?: Def[]
}

/** Two drop-shadows for an elevated shape: tight contact-AO + soft cast. */
function elevationShadows(ctx: MaterialCtx, ids: { contact: string; cast: string }): Def[] {
  const { light, elevation } = ctx
  // Shadow falls AWAY from the light: negate the light vector, then flip y once.
  const away = { ux: -lightDir(light).ux, uy: -lightDir(light).uy }
  const dir = toFilterDir(away)
  // Keep the cast shadow DIRECTIONAL: offset grows with elevation but the blur stays
  // well under the offset, so the soft cast lands clearly on the away-from-light side
  // (the D-SHADOW-FALLS-DOWN tripwire) rather than haloing the whole shape.
  const dist = 0.04 + 0.02 * elevation
  const blur = 0.006 + 0.008 * elevation
  const black: Color = { kind: 'hex', value: '#000000' }
  return [
    // Tight contact ambient-occlusion shadow — directional, very small offset/blur.
    {
      kind: 'dropShadow',
      id: ids.contact,
      dx: dir.dx * 0.012,
      dy: dir.dy * 0.012,
      blur: 0.003,
      color: black,
    },
    // Soft cast shadow (offset dominates blur so it stays on the away side).
    {
      kind: 'dropShadow',
      id: ids.cast,
      dx: dir.dx * dist,
      dy: dir.dy * dist,
      blur,
      color: black,
    },
  ]
}

/** A two-tone bevel Def whose light direction tracks globalLight. The bevel
 *  highlight/shadow strength is scaled by the scene `globalLight.intensity`
 *  (default 1.0) so authoring a dimmer light visibly softens the bevel. */
function bevelFor(ctx: MaterialCtx, id: string, intensity: number): Def {
  // Light direction tracking globalLight, stored as a Vec2 {x,y} (the IR convention);
  // defEl reads x/y as the feOffset dx/dy. NOTE the single-y-flip invariant is honored
  // by the bevel's `out`-extraction itself: defEl offsets SourceAlpha by +dir then
  // composites operator="out", which places the lit edge on the -dir (i.e. light) side.
  // That extraction IS the one inversion from authoring y-up to screen, so we pass the
  // raw y-up lightDir here (a second toFilterDir flip would double-invert — verified by
  // D-BEVEL-LIT-EDGE: angleDeg=90 must light the TOP edge).
  const u = lightDir(ctx.light)
  return {
    kind: 'bevel',
    id,
    widthPx: 3,
    intensity: intensity * ctx.light.intensity,
    lightColor: { kind: 'hex', value: shade(ctx.baseColor, 0.12) },
    darkColor: { kind: 'hex', value: shade(ctx.baseColor, -0.14) },
    dir: { x: u.ux, y: u.uy },
  }
}

/**
 * The Lambert/Phong row (glossy-screen): a real feSpecularLighting +
 * feDistantLight Def composited over the source. Delivers the "real SVG-filter
 * lighting" invariant (Slice 0's feSpecularLighting probe gates it).
 *
 * azimuth/elevation are derived from globalLight via the SAME y-flip. SVG
 * lighting azimuth is measured in the resolved (y-down) filter space, so we use
 * the flipped direction's atan2.
 */
function specularLighting(ctx: MaterialCtx, id: string): MatDef {
  const dir = toFilterDir(lightDir(ctx.light))
  const azimuth = (Math.atan2(dir.dy, dir.dx) * 180) / Math.PI
  const elevation = ctx.light.elevation
  // Specular response scales with scene light intensity (default 1.0), so a dimmer
  // globalLight yields a softer highlight in the rendered SVG.
  const specularConstant = 0.9 * ctx.light.intensity
  return { kind: 'specularLighting', id, azimuth, elevation, specularConstant }
}

type MaterialRow = (ctx: MaterialCtx, ids: MaterialIds) => MaterialOutput

interface MaterialIds {
  fill: string
  bevel: string
  lit: string
  contact: string
  cast: string
}

const illustrationSurface = (role: Surface, base: string): MaterialRow => (ctx, ids) => ({
  fillDef: surfaceGradient(ids.fill, role, ctx.solid ?? base, ctx.light),
})

const MATERIAL_TABLE: Record<MaterialPreset, MaterialRow> = {
  gold: illustrationSurface('gold', '#E4A541'),
  lacquer: illustrationSurface('lacquer', '#9C2534'),
  fabric: illustrationSurface('fabric', '#A7405D'),
  mist: illustrationSurface('mist', '#A0B5CF'),
  // Soft top-lit linear. The gradient runs bbox `from {0.5,0}→{0.5,1}`; the outer
  // npMatrix y-flip propagates into objectBoundingBox space (invariant 6), so bbox
  // fraction 1 renders at the canvas TOP. The bright stop is therefore at offset 1
  // (= rendered top) and the dark stop at offset 0 (= rendered bottom). This is the
  // single derived-gradient compensation for the y-flip; it makes a top light
  // render top-lit (verified by B-BBOX-TOPLIT).
  'matte-plastic': (ctx, ids) => ({
    fillDef: {
      kind: 'linearGradient',
      id: ids.fill,
      from: { x: 0.5, y: 0 },
      to: { x: 0.5, y: 1 },
      stops: [
        { offset: 0, color: { kind: 'hex', value: shade(ctx.baseColor, -0.1) } },
        { offset: 1, color: { kind: 'hex', value: shade(ctx.baseColor, 0.1) } },
      ],
    },
    bevelDef: bevelFor(ctx, ids.bevel, 0.5),
    shadowDefs: elevationShadows(ctx, ids),
  }),
  // Lambert/Phong row: dark base + real feSpecularLighting + thin highlight.
  'glossy-screen': (ctx, ids) => ({
    fillDef: {
      kind: 'linearGradient',
      id: ids.fill,
      from: { x: 0.5, y: 0 },
      to: { x: 0.5, y: 1 },
      stops: [
        { offset: 0, color: { kind: 'hex', value: shade(ctx.baseColor, -0.18) } },
        { offset: 1, color: { kind: 'hex', value: shade(ctx.baseColor, -0.32) } },
      ],
    },
    lightingDef: specularLighting(ctx, ids.lit),
    shadowDefs: elevationShadows(ctx, ids),
  }),
  // Flat, no gradient, soft contact only.
  'matte-paper': (ctx, ids) => ({
    shadowDefs: elevationShadows(ctx, ids).slice(0, 1),
  }),
  // Soft radial + dark-biased bevel.
  rubber: (ctx, ids) => ({
    fillDef: {
      kind: 'radialGradient',
      id: ids.fill,
      center: { x: 0.5, y: 0.4 },
      r: 0.7,
      stops: [
        { offset: 0, color: { kind: 'hex', value: shade(ctx.baseColor, 0.06) } },
        { offset: 1, color: { kind: 'hex', value: shade(ctx.baseColor, -0.16) } },
      ],
    },
    bevelDef: bevelFor(ctx, ids.bevel, 0.45),
    shadowDefs: elevationShadows(ctx, ids),
  }),
  // Transparent linear (gloss) + radial highlight feel via opacity stops.
  glass: (ctx, ids) => ({
    fillDef: {
      kind: 'linearGradient',
      id: ids.fill,
      from: { x: 0.5, y: 0 },
      to: { x: 0.5, y: 1 },
      stops: [
        { offset: 0, color: { kind: 'hex', value: shade(ctx.baseColor, 0.18) }, opacity: 0.55 },
        { offset: 1, color: { kind: 'hex', value: shade(ctx.baseColor, -0.06) }, opacity: 0.2 },
      ],
    },
    shadowDefs: elevationShadows(ctx, ids),
  }),
  // Brushed metal: a conicGradient fill (Slice 5). expandConics materializes it as a
  // clipped wedge-fan whose angular light/dark banding reads as a turned-metal sheen.
  // The conic Def's url fill is assigned here in applyMaterials, so it is reachable by
  // expandConics (which runs immediately after, per the pinned pass order).
  'brushed-metal': (ctx, ids) => ({
    fillDef: {
      kind: 'conicGradient',
      id: ids.fill,
      center: { x: 0.5, y: 0.5 },
      fromAngleDeg: 0,
      segments: 48,
      stops: [
        { offset: 0, color: { kind: 'hex', value: shade(ctx.baseColor, 0.12) } },
        { offset: 0.25, color: { kind: 'hex', value: shade(ctx.baseColor, -0.1) } },
        { offset: 0.5, color: { kind: 'hex', value: shade(ctx.baseColor, 0.12) } },
        { offset: 0.75, color: { kind: 'hex', value: shade(ctx.baseColor, -0.1) } },
        { offset: 1, color: { kind: 'hex', value: shade(ctx.baseColor, 0.12) } },
      ],
    },
    bevelDef: bevelFor(ctx, ids.bevel, 0.4),
    shadowDefs: elevationShadows(ctx, ids),
  }),
}

/** Pre-order walk over shapes, collecting (shape, stableIndex). */
function preOrderShapes(root: Shape, out: Shape[]): void {
  out.push(root)
  if (root.kind === 'group') root.children.forEach((c) => preOrderShapes(c, out))
  if (root.kind === 'symmetry') preOrderShapes(root.child, out)
  if (root.kind === 'lens') root.children.forEach((c) => preOrderShapes(c, out))
}

/** A document whose `defs` may carry resolver-internal `MatDef` kinds. */
export type MaterializedDoc = Omit<Document, 'defs'> & { defs?: MatDef[] }
export type { MatDef }

/**
 * Slice 3 keystone: derive every material gradient/bevel/shadow/lighting Def from
 * declarative `material`/`elevation`/`globalLight` hints. Pure + clone-based.
 * Exported for property tests (D-RELIGHT) over the derived light-direction signs.
 */
export function applyMaterials(doc: Document, _warnings: string[]): MaterializedDoc {
  // Fast no-op for material-free docs (protects clean-doc warning gates +
  // keeps logo IR byte-identical — every field is unset).
  const shapesPre: Shape[] = []
  preOrderShapes(doc.root, shapesPre)
  if (!shapesPre.some((s) => s.material)) return doc

  const clone: MaterializedDoc = structuredClone(doc)
  const light: Required<GlobalLight> = {
    angleDeg: clone.globalLight?.angleDeg ?? DEFAULT_LIGHT.angleDeg,
    intensity: clone.globalLight?.intensity ?? DEFAULT_LIGHT.intensity,
    elevation: clone.globalLight?.elevation ?? DEFAULT_LIGHT.elevation,
  }

  const shapes: Shape[] = []
  preOrderShapes(clone.root, shapes)

  const defs: MatDef[] = clone.defs ? [...clone.defs] : []
  const defIds = new Set(defs.map((d) => d.id))
  const addDef = (d: MatDef): void => {
    if (!defIds.has(d.id)) {
      defs.push(d)
      defIds.add(d.id)
    }
  }

  shapes.forEach((shape, idx) => {
    if (!shape.material) return
    const key = shape.id ?? `idx${idx}`
    const ids: MaterialIds = {
      fill: `__mat_fill_${key}`,
      bevel: `__mat_bevel_${key}`,
      lit: `__mat_lit_${key}`,
      contact: `__mat_shadow_c_${key}`,
      cast: `__mat_shadow_${key}`,
    }
    const ctx: MaterialCtx = {
      id: key,
      light,
      elevation: shape.elevation ?? 0,
      baseColor: baseColorOf(shape.paint),
      solid: shape.paint?.fill?.kind === 'hex' && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(shape.paint.fill.value) ? shape.paint.fill.value : undefined,
    }
    const out = MATERIAL_TABLE[shape.material](ctx, ids)

    const paint: Paint = { ...shape.paint }

    // The four illustration surfaces shade an authored solid base. Keep
    // explicit paint servers, transparent fills and legacy materials intact.
    const tint = ctx.solid && surfaces.some(role => role === shape.material)
    if (out.fillDef && (paint.fill == null || tint)) {
      addDef(out.fillDef)
      paint.fill = { kind: 'url', id: out.fillDef.id }
    }

    // Prepend lighting → bevel → shadow Def ids to the filter chain (only if
    // absent). Order in the chain: lighting/bevel innermost, shadows outermost.
    const prepend: string[] = []
    if (out.lightingDef) {
      addDef(out.lightingDef)
      prepend.push(out.lightingDef.id)
    }
    if (out.bevelDef) {
      addDef(out.bevelDef)
      prepend.push(out.bevelDef.id)
    }
    // Shadows only when the shape is actually elevated (elevation > 0).
    if (out.shadowDefs && (shape.elevation ?? 0) > 0) {
      for (const sd of out.shadowDefs) {
        addDef(sd)
        prepend.push(sd.id)
      }
    }

    if (prepend.length) {
      const existing = paint.filter ?? []
      // Only prepend ids not already present (explicit author filters win).
      const toAdd = prepend.filter((id) => !existing.includes(id))
      paint.filter = [...toAdd, ...existing]
    }

    shape.paint = paint
  })

  clone.defs = defs
  return clone
}

// ---- conic gradients (Slice 5: expandConics wedge-fan synthesis) ----------
//
// SVG has no conic-gradient primitive that resvg renders, so a `conicGradient`
// Def is not a real <def>: the `expandConics` pass (run AFTER applyMaterials, so
// the brushed-metal→conic fill assigned in applyMaterials IS reachable, and
// BEFORE applyImperfection/defEl per the pinned pass order) replaces the host
// fill with a CLIPPED wedge-fan. When a shape's `fill` is `{kind:'url', id}`
// referencing a conicGradient, the shape is rewritten into a `group` of N wedge
// `PathShape`s plus a generated `clipPath` Def (userSpaceOnUse) wrapping the
// host's original geometry — reusing the exact clipPath mechanism from Slice 3.
//
// The consumed conicGradient Defs are removed from `defs` so `defEl` (which has
// no conicGradient arm) never sees them; the generated clipPaths are added.

/**
 * Maximum distance from a shape's geometric center to its farthest extent, in
 * normalized center-origin space. A real radius (NOT a `geomCenter` tweak —
 * geomCenter returns a center with no extent). Runs BEFORE npMatrix conversion,
 * consistent with the wedge PathShapes that feed buildShapeEl.
 */
export function bboxRadius(host: Shape): number {
  switch (host.kind) {
    case 'circle':
      return host.r
    case 'ellipse':
      return Math.max(host.rx, host.ry)
    case 'rect':
      return Math.hypot(host.width / 2, host.height / 2)
    case 'rasterFragment':
      return Math.hypot(host.width / 2, host.height / 2)
    case 'polyline':
    case 'polygon': {
      const c = geomCenter(host)
      return host.points.reduce((m, p) => Math.max(m, Math.hypot(p.x - c.x, p.y - c.y)), 0)
    }
    case 'limb': {
      const c = geomCenter(host)
      return host.joints.reduce((m, p) => Math.max(m, Math.hypot(p.x - c.x, p.y - c.y)), 0) + Math.max(...host.widths) / 2
    }
    case 'path': {
      const c = geomCenter(host)
      const pts = host.commands.flatMap((cmd) => ('to' in cmd ? [cmd.to] : []))
      return pts.reduce((m, p) => Math.max(m, Math.hypot(p.x - c.x, p.y - c.y)), 0)
    }
    case 'group': {
      const gc = geomCenter(host)
      return host.children.reduce((m, child) => {
        const cc = geomCenter(child)
        return Math.max(m, bboxRadius(child) + Math.hypot(cc.x - gc.x, cc.y - gc.y))
      }, 0)
    }
    case 'symmetry':
      return bboxRadius(host.child)
    case 'boolean': {
      // Best-effort: max child extent about the boolean's center (delegating to
      // the operands). Dead for the lowered tree; kept for exhaustiveness.
      const gc = geomCenter(host)
      return host.children.reduce((m, child) => {
        const cc = geomCenter(child)
        return Math.max(m, bboxRadius(child) + Math.hypot(cc.x - gc.x, cc.y - gc.y))
      }, 0)
    }
    case 'offset':
      // Best-effort: child extent grown by the (outset) offset distance. Dead for
      // the lowered tree; kept for exhaustiveness.
      return bboxRadius(host.child) + Math.max(0, host.by)
    case 'extrude':
      // Best-effort: child extent grown by the depth-offset magnitude. Dead for the
      // lowered tree (extrude lowers to a group of paths); kept for exhaustiveness.
      return bboxRadius(host.child) + Math.abs(host.depth)
    case 'lens':
      // The disc clip bounds the whole loupe to radius R about its center. Dead for the lowered tree
      // (lens lowers to a group); kept for exhaustiveness + by-id measure.
      return host.radius
    case 'text':
    case 'outlineText':
    case 'line':
      // Not a conic host in v1 — a small default so the fan still renders if forced. (bboxRadius runs
      // pre-lowering & is font-FREE; outlineText lowers to a `path` before any conic pass, so this arm
      // is dead for the lowered tree — kept for exhaustiveness. NOT font-derived by design.)
      return 0.1
  }
}

/** Resolve a stop color to a CSS string the OKLCH lerp can parse (hex), else a raw fallback. */
function stopCss(c: Color, palette: Record<string, Color>): string {
  const css = colorToCss(c, palette, [])
  return css ?? '#000000'
}

/** Linear conic color at angular fraction `t` in [0,1] (perceptual OKLCH lerp by stop offset). */
function conicColorAt(stops: { offset: number; css: string }[], t: number): string {
  if (stops.length === 0) return '#000000'
  if (stops.length === 1) return stops[0]!.css
  // Stops are kept in author order; clamp to the span and lerp between neighbours.
  if (t <= stops[0]!.offset) return stops[0]!.css
  const last = stops[stops.length - 1]!
  if (t >= last.offset) return last.css
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!
    const b = stops[i + 1]!
    if (t >= a.offset && t <= b.offset) {
      const span = b.offset - a.offset
      const local = span <= 1e-9 ? 0 : (t - a.offset) / span
      try {
        return lerpOklch(a.css, b.css, local)
      } catch {
        return local < 0.5 ? a.css : b.css
      }
    }
  }
  return last.css
}

type ConicDef = Extract<Def, { kind: 'conicGradient' }>

/** Build the N wedge PathShapes + clipPath Def for one conic-filled host. */
function buildWedgeFan(host: Shape, conic: ConicDef, palette: Record<string, Color>): { group: Shape; clip: Def } {
  // HONOR conic.center: offset the fan ORIGIN by (center - {0.5,0.5}) in bbox space.
  // `center` is in bbox 0..1 (centered = 0.5/0.5); the host bbox spans 2R across each
  // axis around its geometric center, so a unit of bbox = 2R in normalized space.
  const geo = geomCenter(host)
  const R = bboxRadius(host) * 1.05
  const cx = conic.center?.x ?? 0.5
  const cy = conic.center?.y ?? 0.5
  // bbox-fraction → normalized offset from the geometric center (y stays in the same
  // author convention as the wedge points, which are built around `center`).
  const center = { x: geo.x + (cx - 0.5) * 2 * R, y: geo.y + (cy - 0.5) * 2 * R }
  const N = Math.max(1, Math.floor(conic.segments ?? 48))
  const from = conic.fromAngleDeg ?? 0
  const key = host.id ?? conic.id
  const clipId = `__conic_clip_${key}`

  // Pre-resolve stops to parseable CSS. A stop's keying fraction is its `offset`
  // UNLESS it carries an explicit `angle` (degrees) — then the stop is placed at the
  // angular fraction ((angle - fromAngleDeg) wrapped into [0,1)). Sort by the
  // effective fraction so the neighbour-lerp in conicColorAt stays monotonic.
  const frac = (s: ConicDef['stops'][number]): number =>
    s.angle != null ? ((((s.angle - from) % 360) + 360) % 360) / 360 : s.offset
  const stops = conic.stops
    .map((s) => ({ offset: frac(s), css: stopCss(s.color, palette) }))
    .sort((a, b) => a.offset - b.offset)

  const wedges: Shape[] = []
  for (let k = 0; k < N; k++) {
    const a0 = from + (360 * k) / N
    const a1 = from + (360 * (k + 1)) / N
    const p0 = ring(R, a0)
    const p1 = ring(R, a1)
    const color = conicColorAt(stops, (k + 0.5) / N)
    wedges.push({
      kind: 'path',
      commands: [
        { op: 'M', to: { x: center.x, y: center.y } },
        { op: 'L', to: { x: center.x + p0.x, y: center.y + p0.y } },
        { op: 'L', to: { x: center.x + p1.x, y: center.y + p1.y } },
        { op: 'Z' },
      ],
      clip: clipId,
      paint: { fill: { kind: 'hex', value: color } },
    })
  }

  // The clip region = a geometry-only copy of the host (transform/paint/clip/material
  // stripped) so the fan is masked to exactly the host's footprint. Authored in the
  // SAME local space as the wedges (the group carries the host's transform).
  const clipShape = geometryOnly(host)

  // The replacement group carries the host's identity + transform + non-fill filters,
  // so the fan slots into the tree exactly where the host was. The conic url fill is
  // consumed (replaced by the wedges), but author filters/elevation are preserved.
  const groupPaint: Paint | undefined = host.paint
    ? (() => {
        const { fill: _fill, ...rest } = host.paint
        return Object.keys(rest).length ? rest : undefined
      })()
    : undefined
  const group: Shape = {
    kind: 'group',
    ...(host.id ? { id: host.id } : {}),
    ...(host.transform ? { transform: host.transform } : {}),
    ...(groupPaint ? { paint: groupPaint } : {}),
    children: wedges,
  }

  return { group, clip: { kind: 'clipPath', id: clipId, shape: clipShape } }
}

/** A geometry-only copy of a shape (drops transform/paint/clip/mask/material/etc). */
function geometryOnly(s: Shape): Shape {
  switch (s.kind) {
    case 'circle':
      return { kind: 'circle', center: s.center, r: s.r }
    case 'ellipse':
      return { kind: 'ellipse', center: s.center, rx: s.rx, ry: s.ry }
    case 'rect':
      return { kind: 'rect', center: s.center, width: s.width, height: s.height, ...(s.rx != null ? { rx: s.rx } : {}) }
    case 'rasterFragment':
      // Raster pixels are not geometry operands. Its governed crop box is the only safe silhouette
      // for clips/conic measurement; callers needing subject contours must vectorize first.
      return { kind: 'rect', center: s.center, width: s.width, height: s.height }
    case 'polyline':
      return { kind: 'polyline', points: s.points }
    case 'limb':
      return { kind: 'limb', joints: s.joints, widths: s.widths, ...(s.smooth != null ? { smooth: s.smooth } : {}) }
    case 'polygon':
      return { kind: 'polygon', points: s.points }
    case 'path':
      return { kind: 'path', commands: s.commands }
    case 'line':
      return { kind: 'line', a: s.a, b: s.b }
    case 'group':
      return { kind: 'group', children: s.children.map(geometryOnly) }
    case 'symmetry':
      return { kind: 'symmetry', symmetry: s.symmetry, child: geometryOnly(s.child), ...(s.includeOriginal != null ? { includeOriginal: s.includeOriginal } : {}) }
    case 'text':
      // `case` changes which glyphs a text-as-clip/mask region cuts, so it is geometry-affecting.
      return { kind: 'text', at: s.at, content: s.content, fontSize: s.fontSize, ...(s.case != null ? { case: s.case } : {}) }
    case 'outlineText':
      // Keep every geometry-affecting field (font/weight/anchor/tracking/kerning/case/flattenTol all
      // change the lowered outline); paint/transform are stripped like every other geometryOnly clone.
      return {
        kind: 'outlineText',
        at: s.at,
        content: s.content,
        fontSize: s.fontSize,
        font: s.font,
        ...(s.weight != null ? { weight: s.weight } : {}),
        ...(s.anchor != null ? { anchor: s.anchor } : {}),
        ...(s.tracking != null ? { tracking: s.tracking } : {}),
        ...(s.kerning != null ? { kerning: s.kerning } : {}),
        ...(s.case != null ? { case: s.case } : {}),
        ...(s.smallcaps != null ? { smallcaps: s.smallcaps } : {}),
        ...(s.ligatures != null ? { ligatures: s.ligatures } : {}),
        ...(s.vertical != null ? { vertical: s.vertical } : {}),
        ...(s.baselineShift != null ? { baselineShift: s.baselineShift } : {}),
        ...(s.leading != null ? { leading: s.leading } : {}),
        ...(s.onPath != null ? { onPath: s.onPath } : {}),
        ...(s.warp != null ? { warp: s.warp } : {}),
        ...(s.flattenTol != null ? { flattenTol: s.flattenTol } : {}),
      }
    case 'boolean':
      return {
        kind: 'boolean',
        op: s.op,
        children: s.children.map(geometryOnly),
        ...(s.flattenTol != null ? { flattenTol: s.flattenTol } : {}),
      }
    case 'offset':
      return {
        kind: 'offset',
        by: s.by,
        child: geometryOnly(s.child),
        ...(s.join != null ? { join: s.join } : {}),
        ...(s.flattenTol != null ? { flattenTol: s.flattenTol } : {}),
      }
    case 'extrude':
      return {
        kind: 'extrude',
        depth: s.depth,
        child: geometryOnly(s.child),
        ...(s.angleDeg != null ? { angleDeg: s.angleDeg } : {}),
        ...(s.flattenTol != null ? { flattenTol: s.flattenTol } : {}),
      }
    case 'lens':
      return {
        kind: 'lens',
        center: s.center,
        radius: s.radius,
        magnify: s.magnify,
        children: s.children.map(geometryOnly),
        ...(s.meniscus != null ? { meniscus: s.meniscus } : {}),
        ...(s.glint != null ? { glint: s.glint } : {}),
        ...(s.vignette != null ? { vignette: s.vignette } : {}),
        ...(s.preset != null ? { preset: s.preset } : {}),
      }
  }
}

/**
 * Slice 5: rewrite every shape whose fill references a `conicGradient` into a
 * clipped wedge-fan. Pure + clone-based (the live IR is never mutated). No-op
 * (returns the input unchanged) when the doc has no conicGradient Defs.
 */
export function expandConics(doc: MaterializedDoc, palette: Record<string, Color>): MaterializedDoc {
  const conics = new Map<string, ConicDef>()
  for (const d of doc.defs ?? []) {
    if (d.kind === 'conicGradient') conics.set(d.id, d)
  }
  if (conics.size === 0) return doc

  const clone: MaterializedDoc = structuredClone(doc)
  const generatedClips: Def[] = []

  const rewrite = (s: Shape): Shape => {
    // Recurse first so nested conic hosts inside groups/symmetry are handled.
    let shape = s
    if (shape.kind === 'group') {
      shape = { ...shape, children: shape.children.map(rewrite) }
    } else if (shape.kind === 'symmetry') {
      shape = { ...shape, child: rewrite(shape.child) }
    }
    const fill = shape.paint?.fill
    if (fill && fill.kind === 'url' && conics.has(fill.id)) {
      const { group, clip } = buildWedgeFan(shape, conics.get(fill.id)!, palette)
      generatedClips.push(clip)
      return group
    }
    return shape
  }

  clone.root = { ...clone.root, children: clone.root.children.map(rewrite) }

  // Drop the consumed conicGradient Defs (defEl has no conic arm) + add the clips.
  const remaining: MatDef[] = (clone.defs ?? []).filter((d) => d.kind !== 'conicGradient')
  clone.defs = [...remaining, ...generatedClips]
  return clone
}

// ---- seeded imperfection (Slice 6: applyImperfection) ---------------------
//
// The LAST resolver pass (after expandConics, per the pinned pass order). Gated
// on `doc.imperfection?.seed != null` — a total no-op otherwise (protects the
// clean-doc warning gates + keeps logo IR byte-identical).
//
// Determinism rules (the agent re-renders the same IR to self-critique):
//   - NEVER Math.random — `mulberry32`/`hashId` only.
//   - Seed EACH shape from `mulberry32(seed ^ hash(stableKey))`, NOT one shared
//     stream, so adding/removing a later jittered shape never shifts earlier draws.
//   - The stable key is the shape `id`, else its STRUCTURAL PATH from the root
//     (parent child-indices joined, e.g. `p0.2.1`). A structural path — NOT a flat
//     pre-order counter — is required because this pass runs AFTER expandConics,
//     which replaces a conic host (at sibling index i) with a group of N id-less
//     wedge children (also at index i). A flat counter would let those wedges bump
//     the index of every LATER id-less shape, coupling its key to the wedge count
//     and breaking determinism; a structural path is invariant under that nesting
//     because expansion preserves sibling positions and only adds depth.
//   - Per `jitter`, consume draws in a FIXED order: rotationDeg → offset → peel.
//
// A draw `d` in [0,1) maps to a signed `(2d-1)` in (-1,1] so jitter perturbs in
// both directions around the authored geometry.

/** Compose a small jitter rotate/translate into a shape's structured transform. */
function jitterTransform(t: Transform | undefined, rotDeg: number, dx: number, dy: number): Transform {
  const base: Transform = { ...t }
  if (rotDeg !== 0) base.rotate = (base.rotate ?? 0) + rotDeg
  if (dx !== 0 || dy !== 0) {
    const tr = base.translate ?? { x: 0, y: 0 }
    base.translate = { x: tr.x + dx, y: tr.y + dy }
  }
  return base
}

/**
 * A small lifted-corner `<path>` flap for a `peelCorner` jitter. The flap is a
 * little triangle anchored at the named corner of the shape's bounding extent
 * (derived from geomCenter + bboxRadius), tinted lighter so it reads as a peel.
 */
function peelPath(host: Shape, corner: NonNullable<Jitter['peelCorner']>): Shape {
  const c = geomCenter(host)
  const R = bboxRadius(host)
  // Corner sign in authoring (y-up) space: 'tr' = (+x,+y), 'bl' = (-x,-y), etc.
  const sx = corner === 'tr' || corner === 'br' ? 1 : -1
  const sy = corner === 'tl' || corner === 'tr' ? 1 : -1
  const cx = c.x + sx * R
  const cy = c.y + sy * R
  // A flap ~18% of the radius, folded back toward the shape center.
  const f = R * 0.18
  const base = baseColorOf(host.paint)
  return {
    kind: 'path',
    commands: [
      { op: 'M', to: { x: cx, y: cy } },
      { op: 'L', to: { x: cx - sx * f, y: cy } },
      { op: 'L', to: { x: cx - sx * f * 0.6, y: cy - sy * f * 0.6 } },
      { op: 'L', to: { x: cx, y: cy - sy * f } },
      { op: 'Z' },
    ],
    paint: {
      fill: { kind: 'hex', value: shade(base, 0.22) },
      stroke: { kind: 'hex', value: shade(base, -0.2) },
      strokeWidth: R * 0.01,
    },
  }
}

/** Apply one shape's jitter draws (rotation/offset/peel) in fixed order. */
function jitterShape(shape: Shape, key: string, seed: number): Shape {
  const j = shape.jitter
  if (!j) return shape
  const rng = mulberry32((seed ^ hashId(key)) >>> 0)
  // Fixed draw order — consume even when a sub-field is unset so adding one later
  // never shifts the stream of the others.
  const rotDraw = rng() // rotationDeg
  const offDraw = rng() // offset
  const peelDraw = rng() // peelCorner (consumed last; only affects the flap)
  void peelDraw

  const rotDeg = j.rotationDeg != null ? (2 * rotDraw - 1) * j.rotationDeg : 0
  let dx = 0
  let dy = 0
  if (j.offset != null) {
    // The offset draw drives BOTH axes via ring(): a single draw → a direction.
    const dir = ring(j.offset, (2 * offDraw - 1) * 180)
    dx = dir.x
    dy = dir.y
  }

  let out: Shape = shape
  if (rotDeg !== 0 || dx !== 0 || dy !== 0) {
    out = { ...shape, transform: jitterTransform(shape.transform, rotDeg, dx, dy) }
  }

  if (j.peelCorner) {
    // The flap is a SIBLING — wrap the (jittered) shape + flap in a group so the
    // peel sits next to the shape without disturbing other parent children.
    const flap = peelPath(shape, j.peelCorner)
    return { kind: 'group', children: [out, flap] }
  }
  return out
}

/**
 * Slice 6: walk the (already materialized + conic-expanded) tree in stable
 * pre-order, applying each shape's seeded `jitter`. Pure + clone-based; total
 * no-op when `doc.imperfection?.seed` is absent.
 */
export function applyImperfection(doc: MaterializedDoc): MaterializedDoc {
  const seed = doc.imperfection?.seed
  if (seed == null) return doc

  const clone: MaterializedDoc = structuredClone(doc)
  // Stable key = shape `id`, else its STRUCTURAL PATH from root (`path` is the chain
  // of child indices). The path is invariant under expandConics' wedge nesting, so a
  // jittered id-less shape's key never shifts when an earlier conic expands.
  const walk = (s: Shape, path: string): Shape => {
    const key = s.id ?? `p${path}`
    let node = s
    if (node.kind === 'group') {
      node = { ...node, children: node.children.map((c, i) => walk(c, `${path}.${i}`)) }
    } else if (node.kind === 'symmetry') {
      node = { ...node, child: walk(node.child, `${path}.c`) }
    }
    return jitterShape(node, key, seed)
  }

  clone.root = { ...clone.root, children: clone.root.children.map((c, i) => walk(c, String(i))) }
  return clone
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

function defEl(
  d: MatDef,
  palette: Record<string, Color>,
  warnings: string[],
  size: number,
  light: Required<GlobalLight>,
  rasterAssets: ReadonlyMap<string, GovernedRasterAsset>,
): SvgEl {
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
    case 'conicGradient':
      // A conicGradient is NOT a renderable <def>: expandConics consumes every conic
      // Def (replacing the host fill with a clipped wedge-fan) BEFORE defEl runs. If
      // one reaches here, the pinned pass order was violated.
      throw new Error(`conicGradient "${d.id}" reached defEl — expandConics must run first`)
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
    case 'gaussianBlur':
      // P5 depth-of-field: a plain uniform blur over the whole shape. The filter region is a FIXED
      // bbox-relative margin (−100%..+200% = one bbox-width of halo each side), generous for typical
      // DoF amounts. Honest ceiling: the region scales with the SHAPE, not stdDeviation, so a blur very
      // large relative to the shape (≳ a third of its size) clips its halo at this box — author a larger
      // host shape (or a smaller blur) if the falloff looks cut off.
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-100%', y: '-100%', width: '300%', height: '300%' },
        children: [{ tag: 'feGaussianBlur', attrs: { in: 'SourceGraphic', stdDeviation: fmt(d.blur, 4) } }],
      }
    case 'pencilTexture': {
      // Colored-pencil look = (1) a gentle EDGE WAVER + THREE stacked multiplicative noise layers at
      // different scales: coarse BLOTCH (low-freq pigment unevenness = the layered depth), directional
      // STROKES (anisotropic streaks = pencil marks), and fine TOOTH (high-freq paper grain). The
      // multi-scale stack is what stops it reading as a smooth airbrush. Filter primitives run in the
      // normalized user space INSIDE the npMatrix group (1 unit = size/2 px), so px params convert by
      // dividing by `half` for magnitudes and by `half / px` for spatial frequencies (baseFrequency =
      // cycles per user unit). color-interpolation-filters=sRGB keeps the texture from shifting the
      // gradient's hue (default linearRGB darkens warm tones unevenly).
      const half = size / 2
      const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
      const dispScale = (d.roughnessPx ?? 1.4) / half // displacement magnitude, user units
      const edgeFreq = half / (d.edgePx ?? 26) // low freq → long, gentle waver of the outline
      const grainFreq = half / (d.grainPx ?? 2.4) // high freq → fine paper tooth
      const blotchFreq = half / (d.blotchPx ?? 22) // very low freq → broad pigment patches
      const strokePx = d.strokePx ?? 3.5
      const strokeFy = half / strokePx // across the stroke (thickness)
      const strokeFx = half / (strokePx * 3.5) // along the stroke (≈3.5× longer) → horizontal streaks
      const grain = clamp01(d.grain ?? 0.18)
      const stroke = clamp01(d.stroke ?? 0.16)
      const blotch = clamp01(d.blotch ?? 0.14)
      const seed = Math.trunc(d.seed ?? 1)
      // A speckle whose ALPHA is the noise, scaled by strength. LIGHT = white (RGB 1 via the offset column)
      // → screen-blended = the paper tooth showing through (the colored-pencil grain is LIGHTER, not dirt).
      // DARK = black → multiply-blended = pigment pencil marks.
      const speck = (s: number, light: boolean) =>
        light ? `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${fmt(s, 4)} 0` : `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${fmt(s, 4)} 0`
      // One texture layer: turbulence → alpha-scaled speckle → clip to the shape → screen/multiply onto acc.
      const layer = (noiseFreq: string | number, strength: number, noiseSeed: number, nOct: string, tag: string, accIn: string, accOut: string, light: boolean): SvgEl[] => [
        { tag: 'feTurbulence', attrs: { type: 'fractalNoise', baseFrequency: noiseFreq, numOctaves: nOct, seed: String(noiseSeed), result: `${tag}N` } },
        { tag: 'feColorMatrix', attrs: { in: `${tag}N`, type: 'matrix', values: speck(strength, light), result: `${tag}A` } },
        { tag: 'feComposite', attrs: { in: `${tag}A`, in2: 'pBase', operator: 'in', result: `${tag}C` } },
        { tag: 'feBlend', attrs: { in: accIn, in2: `${tag}C`, mode: light ? 'screen' : 'multiply', result: accOut } },
      ]
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-12%', y: '-12%', width: '124%', height: '124%', 'color-interpolation-filters': 'sRGB' },
        children: [
          { tag: 'feTurbulence', attrs: { type: 'fractalNoise', baseFrequency: fmt(edgeFreq, 4), numOctaves: '2', seed: String(seed), result: 'pWarp' } },
          { tag: 'feDisplacementMap', attrs: { in: 'SourceGraphic', in2: 'pWarp', scale: fmt(dispScale, 5), xChannelSelector: 'R', yChannelSelector: 'G', result: 'pBase' } },
          ...layer(`${fmt(strokeFx, 4)} ${fmt(strokeFy, 4)}`, stroke, seed + 5, '1', 'pStroke', 'pBase', 'pS1', false), // directional pigment strokes (dark)
          ...layer(fmt(blotchFreq, 4), blotch, seed + 9, '2', 'pBlotch', 'pS1', 'pS2', true), // coarse paper unevenness (light)
          ...layer(fmt(grainFreq, 4), grain, seed + 17, '2', 'pTooth', 'pS2', 'pOut', true), // fine paper tooth (light)
        ],
      }
    }
    case 'chromaticAberration': {
      // P5 uniform CA — ADD-THE-DIFFERENCE recombination. Isolate the R (and B) channel, offset it,
      // and add only the DELTA the offset introduced (offsetₓ − original) back onto the untouched
      // SourceGraphic. So out = Source + (Rshift − R) + (Bshift − B): the R/B channels end up sampled
      // at ±(dx,dy) while G and ALPHA stay exactly the source's. Crucially this is the IDENTITY at
      // dx=dy=0 even on partial-alpha (anti-aliased) pixels — unlike a feBlend "screen" recombine,
      // which over-combines alpha as 1−(1−a)³ and paints a bright over-opaque fringe on every AA edge
      // even at zero offset (an adversarial review caught this on the real resvg raster). resvg-safe
      // (feColorMatrix / feOffset / feComposite arithmetic). Honest ceiling: at NONZERO offset the edge
      // alpha is still approximate (premultiplied deltas clamp) — a stylized fringe, not true CA optics.
      const dx = fmt(d.dx, 4)
      const dy = fmt(d.dy, 4)
      const ndx = fmt(-d.dx, 4)
      const ndy = fmt(-d.dy, 4)
      const RED = '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' // isolate R (keep alpha)
      const BLUE = '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' // isolate B (keep alpha)
      const add = (a: string, b: string, result?: string) => ({
        tag: 'feComposite',
        attrs: { in: a, in2: b, operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', ...(result ? { result } : {}) },
      })
      const sub = (a: string, b: string, result: string) => ({
        tag: 'feComposite',
        attrs: { in: a, in2: b, operator: 'arithmetic', k1: '0', k2: '1', k3: '-1', k4: '0', result },
      })
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-20%', y: '-20%', width: '140%', height: '140%' },
        children: [
          { tag: 'feColorMatrix', attrs: { in: 'SourceGraphic', type: 'matrix', values: RED, result: 'caR' } },
          { tag: 'feOffset', attrs: { in: 'caR', dx, dy, result: 'caRo' } },
          sub('caRo', 'caR', 'caDR'), // ΔR = Rshift − R
          { tag: 'feColorMatrix', attrs: { in: 'SourceGraphic', type: 'matrix', values: BLUE, result: 'caB' } },
          { tag: 'feOffset', attrs: { in: 'caB', dx: ndx, dy: ndy, result: 'caBo' } },
          sub('caBo', 'caB', 'caDB'), // ΔB = Bshift − B
          add('SourceGraphic', 'caDR', 'caS1'), // Source + ΔR
          add('caS1', 'caDB'), // + ΔB
        ],
      }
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
      // Direction is resolved from globalLight (toFilterDir(lightDir)) in applyMaterials,
      // stored as Vec2 {x,y} in filter y-DOWN space; absent it defaults to a fixed
      // down-right. The lit edge is offset toward +dir (the light) and the dark edge
      // toward -dir, so the bevel highlight relights with the scene light (e.g. the
      // feOffset signs flip at ±180°).
      const dir = d.dir ? { dx: d.dir.x, dy: d.dir.y } : { dx: Math.SQRT1_2, dy: Math.SQRT1_2 }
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
      // SVG clipPath's content model accepts geometry but not a generic <g>. Generated conic
      // clips can contain a geometry-only group, so flatten those children here. Otherwise
      // SVGO correctly removes the invalid <g> subtree and leaves an empty clipPath, which
      // in turn can crash resvg.
      return {
        tag: 'clipPath',
        attrs: { id: d.id, clipPathUnits: 'userSpaceOnUse' },
        children: d.shape.kind === 'group'
          ? d.shape.children.map((shape) => emitShape(shape, palette, warnings, rasterAssets))
          : [emitShape(d.shape, palette, warnings, rasterAssets)],
      }
    case 'mask':
      return {
        tag: 'mask',
        attrs: { id: d.id, maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse' },
        children: [emitShape(d.shape, palette, warnings, rasterAssets)],
      }
    case 'grid':
      // A `grid` is NOT a renderable <def>: applyConstruction drops every grid Def
      // (pure author-time construction guide) BEFORE defEl runs. If one reaches
      // here, the pinned pass order was violated (mirror the conicGradient guard).
      throw new Error(`grid "${d.id}" reached defEl — applyConstruction must drop it first`)
    case 'specularLighting': {
      // The Lambert/Phong row (glossy-screen): a REAL feSpecularLighting +
      // feDistantLight Def composited over the source via feComposite
      // operator="arithmetic". Delivers "real SVG-filter lighting" (Slice 0's
      // feSpecularLighting probe gates this). azimuth/elevation come from
      // globalLight through the single y-flip (applyMaterials).
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-20%', y: '-20%', width: '140%', height: '140%' },
        children: [
          {
            tag: 'feSpecularLighting',
            attrs: {
              in: 'SourceAlpha',
              surfaceScale: '5',
              specularConstant: fmt(d.specularConstant, 3),
              specularExponent: '20',
              'lighting-color': '#ffffff',
              result: 'spec',
            },
            children: [
              {
                tag: 'feDistantLight',
                attrs: { azimuth: fmt(d.azimuth, 2), elevation: fmt(d.elevation, 2) },
              },
            ],
          },
          {
            tag: 'feComposite',
            attrs: {
              in: 'spec',
              in2: 'SourceAlpha',
              operator: 'in',
              result: 'specClip',
            },
          },
          {
            tag: 'feComposite',
            attrs: {
              in: 'SourceGraphic',
              in2: 'specClip',
              operator: 'arithmetic',
              k1: '0',
              k2: '1',
              k3: '1',
              k4: '0',
            },
          },
        ],
      }
    }
    case 'lighting': {
      // Relightable BUMP-MAP shading. (1) derive a HEIGHT FIELD from the shape's own alpha — SVG lighting
      // reads ALPHA, not luminance, as height (the probe's #1 rule); (2) light it with a directional lamp;
      // (3) lift by an ambient floor so shadows aren't pure black; (4) MULTIPLY the shade over the shape's
      // own fill so its colour survives (a lit 3D surface, not a recolor); (5) CLIP back to the silhouette
      // with feComposite operator="in" against SourceAlpha — diffuse lighting is opaque and fills the whole
      // filter region, so without the clip it bleeds past the shape (the probe's hard constraint). The light
      // tracks the scene globalLight through the SAME single y-flip (toFilterDir) as bevel/specular, so a
      // relit asset shares the design's light. Primitives run in the normalized user space inside the
      // npMatrix group (1 unit = size/2 px); px params convert by /half. The slope that sets the shading is
      // heightPx/reliefPx (both px), so the look is resolution-independent. sRGB keeps the base hue stable
      // under the multiply (linearRGB — the spec default for lighting — shifts warm tones).
      const half = size / 2
      const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
      const relief = d.relief ?? 'dome'
      // surfaceScale is the SVG lighting bump-STRENGTH — a unitless multiplier on the per-DEVICE-pixel
      // alpha gradient (NOT a length, so it is NOT divided by half; the glossy material row likewise uses
      // a bare constant). Higher = a steeper apparent surface = stronger shading.
      const ss = fmt(Math.max(0, d.depth ?? 4), 3)
      const reliefPx = d.reliefPx ?? 26
      const lampColor = colorToCss(d.lightColor, palette, warnings) ?? '#ffffff'
      // Scene light INTENSITY (default 1) scales the shading, exactly like the bevel/specular material rows
      // (so dimming globalLight softens relit parts too = coherent across the design).
      const specular = Math.max(0, d.specular ?? 0) * light.intensity
      const shininess = fmt(Math.max(0, d.shininess ?? 20), 2)
      const ambient = clamp01(d.ambient ?? 0.35)
      const seed = Math.trunc(d.seed ?? 1)
      // Light direction: authored override or the scene globalLight, through the ONE y-flip (matches the
      // specularLighting material row — atan2 in the resolved y-down filter space).
      const elevDeg = d.elevationDeg ?? light.elevation
      const fdir = toFilterDir(lightDir({ angleDeg: d.lightDeg ?? light.angleDeg }))
      const azimuth = fmt((Math.atan2(fdir.dy, fdir.dx) * 180) / Math.PI, 2)
      const elevation = fmt(elevDeg, 2)
      // NORMALIZE the diffuse response so a FLAT surface (normal straight up) renders at its FULL base
      // colour instead of being dimmed by the elevation cosine (N·L = sin(elevation)). Without this,
      // relighting a big flat region just darkens it uniformly and kills colour; with it, flat faces keep
      // their colour and only CURVATURE shades — the lit face saturates to base, the away face darkens, so
      // the effect reads as added 3D modelling, not global dimming. Clamp the divisor (grazing light).
      // At near-grazing elevations (≲12°, where sin < the 0.2 clamp) the divisor can't fully lift a flat
      // face, so flat regions DO dim there — physically correct for grazing light, and only reachable via a
      // deliberately low elevation (default 45°). Intensity folds in here so flat full-colour ⇔ intensity 1.
      const flatResponse = Math.max(0.2, Math.sin((elevDeg * Math.PI) / 180))
      const diffuse = fmt((Math.max(0, d.diffuse ?? 1) * light.intensity) / flatResponse, 4)
      const mkLight = (): SvgEl => ({ tag: 'feDistantLight', attrs: { azimuth, elevation } })

      // (1) HEIGHT FIELD. 'dome' = blur the silhouette into a rounded inflate; 'noise' = bumpy turbulence
      // clipped to the shape; 'flat' = raw alpha (a vertical cliff at the edge → rim-only emboss).
      let heightIn = 'SourceAlpha'
      const heightEls: SvgEl[] = []
      if (relief === 'dome') {
        heightEls.push({ tag: 'feGaussianBlur', attrs: { in: 'SourceAlpha', stdDeviation: fmt(reliefPx / half, 5), result: 'H' } })
        heightIn = 'H'
      } else if (relief === 'noise') {
        heightEls.push(
          { tag: 'feTurbulence', attrs: { type: 'fractalNoise', baseFrequency: fmt(half / reliefPx, 4), numOctaves: '2', seed: String(seed), result: 'Hn' } },
          { tag: 'feComposite', attrs: { in: 'Hn', in2: 'SourceAlpha', operator: 'in', result: 'H' } },
        )
        heightIn = 'H'
      }

      // (2) DIFFUSE → (3) ambient lift → (4) multiply over the source colour → (5) clip to the shape.
      const children: SvgEl[] = [
        ...heightEls,
        { tag: 'feDiffuseLighting', attrs: { in: heightIn, surfaceScale: ss, diffuseConstant: diffuse, 'lighting-color': lampColor, result: 'diff' }, children: [mkLight()] },
        // shade = ambient + (1−ambient)·diff (per channel) so shadowed faces keep `ambient`× of the colour.
        {
          tag: 'feComponentTransfer',
          attrs: { in: 'diff', result: 'shade' },
          children: ['R', 'G', 'B'].map((ch) => ({ tag: `feFunc${ch}`, attrs: { type: 'linear', slope: fmt(1 - ambient, 4), intercept: fmt(ambient, 4) } })),
        },
        { tag: 'feBlend', attrs: { in: 'SourceGraphic', in2: 'shade', mode: 'multiply', result: 'lit' } },
        { tag: 'feComposite', attrs: { in: 'lit', in2: 'SourceAlpha', operator: 'in', result: 'litClip' } },
      ]
      // (6) optional SPECULAR highlight branch, screen-blended over the diffuse term (glossy/wet look).
      if (specular > 0) {
        children.push(
          { tag: 'feSpecularLighting', attrs: { in: heightIn, surfaceScale: ss, specularConstant: fmt(specular, 3), specularExponent: shininess, 'lighting-color': lampColor, result: 'spec' }, children: [mkLight()] },
          { tag: 'feComposite', attrs: { in: 'spec', in2: 'SourceAlpha', operator: 'in', result: 'specClip' } },
          { tag: 'feBlend', attrs: { in: 'litClip', in2: 'specClip', mode: 'screen' } },
        )
      }
      return {
        tag: 'filter',
        attrs: { id: d.id, x: '-20%', y: '-20%', width: '140%', height: '140%', 'color-interpolation-filters': 'sRGB' },
        children,
      }
    }
  }
}

// ---- shape emit ----------------------------------------------------------

function emitShape(
  shape: Shape,
  palette: Record<string, Color>,
  warnings: string[],
  rasterAssets: ReadonlyMap<string, GovernedRasterAsset>,
): SvgEl {
  const el = buildShapeEl(shape, palette, warnings, rasterAssets)
  // Declarative SMIL animations (kinetic typography / stroke draw-on). Applied to the shape element
  // itself, BEFORE clip/mask/filter wrapping. No-op (byte-identical) when shape.animate is absent.
  applyAnimations(el, shape, warnings)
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

/** Symmetry clones are visual instances, not additional semantic editing targets. */
function withoutSvgIds(el: SvgEl): SvgEl {
  const { id: _id, ...attrs } = el.attrs
  return {
    ...el,
    attrs,
    ...(el.children ? { children: el.children.map(withoutSvgIds) } : {}),
  }
}

// ---- animation (kinetic typography / stroke draw-on) ---------------------
// Emit SMIL <animate>/<animateTransform> children. The element's BASE attributes always encode the
// RESTING (final) state, so the static resvg raster is a correct poster frame; browsers play the
// intro. Easing maps to keySplines (a single 0→1 segment); 'linear' uses the default calcMode.
const EASE_SPLINES: Record<Ease, string | null> = {
  linear: null,
  easeIn: '0.42 0 1 1',
  easeOut: '0 0 0.58 1',
  easeInOut: '0.42 0 0.58 1',
}
function animTiming(a: Anim, beginSec: number): Record<string, string | number> {
  const attrs: Record<string, string | number> = {
    dur: `${fmt(a.dur, 4)}s`,
    begin: `${fmt(beginSec, 4)}s`,
    fill: a.repeat === 'loop' ? 'remove' : 'freeze',
  }
  if (a.repeat === 'loop') attrs.repeatCount = 'indefinite'
  const spline = EASE_SPLINES[a.ease ?? 'linear']
  if (spline) {
    attrs.calcMode = 'spline'
    attrs.keyTimes = '0;1'
    attrs.keySplines = spline
  }
  return attrs
}

function applyAnimations(el: SvgEl, shape: Shape, warnings: string[]): void {
  const anims = shape.animate
  if (!anims || anims.length === 0) return
  const children: SvgEl[] = el.children ? [...el.children] : []
  for (const a of anims) {
    const begin = a.delay ?? 0
    switch (a.kind) {
      case 'drawOn': {
        const stroke = el.attrs.stroke
        if (stroke == null || stroke === 'none') {
          warnings.push(`drawOn on "${shape.id ?? shape.kind}" has no stroke — the draw-on will be invisible`)
        }
        if (el.attrs['stroke-dasharray'] != null) {
          warnings.push(`drawOn on "${shape.id ?? shape.kind}" overrides its strokeDasharray — the static dash is dropped for the draw-on`)
        }
        // pathLength-normalize so dashoffset 1→0 draws the whole path regardless of geometry.
        // Resting (poster) state = fully drawn (dashoffset 0).
        el.attrs = { ...el.attrs, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 0 }
        children.push({ tag: 'animate', attrs: { attributeName: 'stroke-dashoffset', values: '1;0', ...animTiming(a, begin) } })
        break
      }
      case 'fadeIn': {
        // Resting opacity = the authored opacity (or 1). Animate from 0 up to it.
        const resting = el.attrs.opacity != null ? Number(el.attrs.opacity) : 1
        children.push({ tag: 'animate', attrs: { attributeName: 'opacity', values: `0;${fmt(resting, 4)}`, ...animTiming(a, begin) } })
        break
      }
      case 'slideIn': {
        // Additive translate that composes with any existing transform; resting offset = (0,0).
        // A <text> element carries its OWN y-counterflip matrix (matrix(1 0 0 -1 …) so glyphs are
        // upright under the outer y-flip), so an additive translate composes INSIDE that flip and the
        // y direction reverses vs non-text shapes — negate from.y for text so `from` reads in the same
        // y-up normalized space everywhere. x is unaffected (only y is flipped).
        const ty = el.tag === 'text' ? -a.from.y : a.from.y
        children.push({
          tag: 'animateTransform',
          attrs: {
            attributeName: 'transform',
            type: 'translate',
            additive: 'sum',
            values: `${fmt(a.from.x, 4)} ${fmt(ty, 4)};0 0`,
            ...animTiming(a, begin),
          },
        })
        break
      }
      case 'kineticText': {
        if (shape.kind !== 'text' || el.tag !== 'text' || el.text == null) {
          warnings.push(`kineticText on "${shape.id ?? shape.kind}" is only valid on a text shape — ignored`)
          break
        }
        // Split the glyphs into per-letter <tspan>s and stagger each letter's entrance. The base
        // (resting) state is full opacity / identity transform, so resvg renders the complete word as
        // the poster. Slide uses a per-tspan additive animateTransform translate (NOT dy: dy chains the
        // running text position and would compound across letters; a translate is applied independently
        // per glyph and also honours from.x). The <text> y-flip reverses y, so negate from.y.
        const letters = [...el.text]
        const from = a.from ?? { x: 0, y: -0.06 }
        const tspans: SvgEl[] = letters.map((ch, i) => {
          const t = animTiming(a, begin + i * a.perLetterDelay)
          const kids: SvgEl[] = [{ tag: 'animate', attrs: { attributeName: 'opacity', values: '0;1', ...t } }]
          if (a.mode === 'slide') {
            kids.push({
              tag: 'animateTransform',
              attrs: { attributeName: 'transform', type: 'translate', additive: 'sum', values: `${fmt(from.x, 4)} ${fmt(-from.y, 4)};0 0`, ...t },
            })
          }
          return { tag: 'tspan', attrs: {}, text: ch, children: kids }
        })
        el.text = undefined
        // Compose with any sibling animations already accumulated (a parent-level fadeIn/slideIn +
        // per-letter kinetic reveal coexist); the loop continues so later anims are not dropped.
        children.push(...tspans)
        break
      }
    }
  }
  if (children.length > 0) el.children = children
}

function buildShapeEl(
  shape: Shape,
  palette: Record<string, Color>,
  warnings: string[],
  rasterAssets: ReadonlyMap<string, GovernedRasterAsset>,
): SvgEl {
  const paint = paintAttrs(shape.paint, palette, warnings)
  const id: Record<string, string | number> = shape.id ? { id: shape.id } : {}

  switch (shape.kind) {
    case 'group':
      return {
        tag: 'g',
        attrs: { ...id, ...transformAttr(shape.transform), ...paint, ...(shape.documentUnits ? { 'data-motion-units': 'document' } : {}) },
        children: shape.children.map((c) => emitShape(c, palette, warnings, rasterAssets)),
      }

    case 'symmetry': {
      const mats = symmetryInstances(shape.symmetry, shape.includeOriginal ?? true)
      const child = emitShape(shape.child, palette, warnings, rasterAssets)
      return {
        tag: 'g',
        attrs: { ...id, ...transformAttr(shape.transform), ...paint },
        children: mats.map((m, index) => {
          // Keep authored ids on exactly one semantic instance. Repeating the same SvgEl object
          // serialized duplicate DOM ids, breaking fragment references and mechanical intake.
          const instance = index === 0 ? child : withoutSvgIds(child)
          return isIdentity(m)
            ? instance
            : { tag: 'g', attrs: { transform: toSvgMatrix(m) }, children: [instance] }
        }),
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

    case 'rasterFragment': {
      const asset = rasterAssets.get(shape.assetId)
      if (!asset) throw new Error(`raster fragment "${shape.id ?? '<anon>'}" references unknown governed asset "${shape.assetId}"`)
      const crop = shape.crop ?? { x: 0, y: 0, width: 1, height: 1 }
      const cropX = crop.x * asset.width
      const cropY = crop.y * asset.height
      const cropWidth = crop.width * asset.width
      const cropHeight = crop.height * asset.height
      const flip = compose(
        translate(shape.center.x, shape.center.y),
        scale(1, -1),
        translate(-shape.center.x, -shape.center.y),
      )
      const m = mul(transformToMat(shape.transform), flip)
      return {
        tag: 'g',
        attrs: {
          ...id,
          role: 'img',
          'aria-label': shape.alt,
          transform: toSvgMatrix(m),
          ...paint,
        },
        children: [{
          tag: 'svg',
          attrs: {
            x: fmt(shape.center.x - shape.width / 2, 4),
            y: fmt(shape.center.y - shape.height / 2, 4),
            width: fmt(shape.width, 4),
            height: fmt(shape.height, 4),
            viewBox: `${fmt(cropX, 4)} ${fmt(cropY, 4)} ${fmt(cropWidth, 4)} ${fmt(cropHeight, 4)}`,
            preserveAspectRatio: 'none',
            overflow: 'hidden',
          },
          children: [{
            tag: 'image',
            attrs: {
              x: 0,
              y: 0,
              width: asset.width,
              height: asset.height,
              href: governedRasterDataUri(asset),
              preserveAspectRatio: 'none',
            },
          }],
        }],
      }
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
          d: commandsToD(shape.commands, identityConv, shape.brushOutline || shape.meshBand ? 6 : 3),
          // A lowered Limb keeps its joints (in this element's own coordinates) for rigging.
          ...(shape.joints ? { 'data-joints': shape.joints.map((p) => `${fmt(p.x, 4)} ${fmt(p.y, 4)}`).join(', ') } : {}),
          ...transformAttr(shape.transform),
          ...paint,
        },
      }

    case 'limb':
      // Lowered to a path by applyConstruction before emission; reaching here is a pipeline bug.
      throw new Error('limb must be lowered before emission')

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
          ...(shape.tracking != null ? { 'letter-spacing': fmt(shape.tracking, 4) } : {}),
          transform: toSvgMatrix(m),
          ...paint,
        },
        // casedContent applied HERE so the draft poster + the kineticText splitter (which reads
        // el.text) + the outline all show the same letters. Absent case ⇒ identical (byte-stable).
        text: casedContent(shape.content, shape.case),
      }
    }

    case 'boolean':
      // A boolean is NOT directly renderable: applyConstruction lowers every
      // boolean to a single `path` BEFORE materials/conics/imperfection/emit. If
      // one reaches here, the pinned pass order was violated (mirror conicGradient
      // defEl guard).
      throw new Error(`boolean "${shape.id ?? '<anon>'}" reached buildShapeEl — applyConstruction must run first`)

    case 'offset':
      // Same as boolean: applyConstruction lowers every offset to a `path` first.
      throw new Error(`offset "${shape.id ?? '<anon>'}" reached buildShapeEl — applyConstruction must run first`)

    case 'extrude':
      // Same as boolean/offset: applyConstruction lowers every extrude to a GROUP
      // of paths first. Reaching here means the pinned pass order was violated.
      throw new Error(`extrude "${shape.id ?? '<anon>'}" reached buildShapeEl — applyConstruction must run first`)

    case 'lens':
      // Same as the other construction kinds: applyConstruction lowers every lens to a clipped,
      // magnify-scaled GROUP first. Reaching here means the pinned pass order was violated.
      throw new Error(`lens "${shape.id ?? '<anon>'}" reached buildShapeEl — applyConstruction must run first`)

    case 'outlineText':
      // Same as the other construction kinds: applyConstruction lowers every outlineText to a single
      // evenodd `path` of glyph outlines first. Reaching here means the pinned pass order was violated.
      throw new Error(`outlineText "${shape.id ?? '<anon>'}" reached buildShapeEl — applyConstruction must run first`)
  }
}

// ---- entry ---------------------------------------------------------------

// ---- content bbox + auto-fit (Document.fit) -------------------------------

const FIT_SAMPLE_SEGS = 24 // circle/ellipse sampling for the fit AABB — deterministic, never size-derived

interface AABB { minX: number; minY: number; maxX: number; maxY: number }

function ellipsePts(c: Vec2, rx: number, ry: number): Vec2[] {
  const out: Vec2[] = []
  for (let i = 0; i < FIT_SAMPLE_SEGS; i++) {
    const a = (2 * Math.PI * i) / FIT_SAMPLE_SEGS
    out.push({ x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) })
  }
  return out
}

/** Local-space sample points whose post-matrix AABB bounds the shape (curves flattened). */
function fitSamplePoints(shape: Shape): Vec2[] {
  switch (shape.kind) {
    case 'circle':
      return ellipsePts(shape.center, shape.r, shape.r)
    case 'ellipse':
      return ellipsePts(shape.center, shape.rx, shape.ry)
    case 'rect': {
      const hw = shape.width / 2
      const hh = shape.height / 2
      const c = shape.center
      return [{ x: c.x - hw, y: c.y - hh }, { x: c.x + hw, y: c.y - hh }, { x: c.x + hw, y: c.y + hh }, { x: c.x - hw, y: c.y + hh }]
    }
    case 'rasterFragment': {
      const hw = shape.width / 2
      const hh = shape.height / 2
      return [
        { x: shape.center.x - hw, y: shape.center.y - hh },
        { x: shape.center.x + hw, y: shape.center.y - hh },
        { x: shape.center.x + hw, y: shape.center.y + hh },
        { x: shape.center.x - hw, y: shape.center.y + hh },
      ]
    }
    case 'line':
      return [shape.a, shape.b]
    case 'polyline':
    case 'polygon':
      return shape.points
    case 'limb':
      return shape.joints
    case 'path':
      return flattenToRings(shape.commands, FLATTEN_TOL).flat().map((p) => ({ x: p[0]!, y: p[1]! }))
    case 'text':
      return [shape.at] // plain <text> extent isn't measured — use outlineText for fit-accurate text
    default:
      return [] // group/symmetry recurse below; construction kinds are already lowered before fit runs
  }
}

function accumulateBBox(shape: Shape, m: Mat, acc: AABB, warnings: string[]): void {
  const lm = mul(m, transformToMat(shape.transform))
  if (shape.kind === 'group') {
    for (const c of shape.children) accumulateBBox(c, lm, acc, warnings)
    return
  }
  if (shape.kind === 'symmetry') {
    for (const im of symmetryInstances(shape.symmetry, shape.includeOriginal ?? true)) accumulateBBox(shape.child, mul(lm, im), acc, warnings)
    return
  }
  if (shape.kind === 'text') {
    // Only the anchor is measurable here — the glyph advance isn't — so fit may clip wide text.
    warnings.push(`fit cannot measure plain text "${shape.id ?? shape.content.slice(0, 16)}" — use outlineText for fit-accurate bounds`)
  }
  for (const p of fitSamplePoints(shape)) {
    const q = apply(lm, p)
    if (q.x < acc.minX) acc.minX = q.x
    if (q.x > acc.maxX) acc.maxX = q.x
    if (q.y < acc.minY) acc.minY = q.y
    if (q.y > acc.maxY) acc.maxY = q.y
  }
}

/** AABB of the whole resolved root in normalized space, INCLUDING root's own transform. null if empty. */
function contentBBox(root: Group, warnings: string[]): AABB | null {
  const acc: AABB = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  accumulateBBox(root, IDENT, acc, warnings)
  return Number.isFinite(acc.minX) ? acc : null
}

/** Map `box` into the [-(1-margin), 1-margin] square (aspect preserved, content recentred). */
function fitMatrix(box: AABB, marginIn: number): Mat {
  // Clamp to the documented (0..1) range: margin<0 would over-fill past the viewBox; margin≥1 would
  // collapse fit to a silent no-op. Out-of-range inputs degrade predictably instead.
  const margin = Math.min(Math.max(marginIn, 0), 0.999)
  const cx = (box.minX + box.maxX) / 2
  const cy = (box.minY + box.maxY) / 2
  const halfW = (box.maxX - box.minX) / 2
  const halfH = (box.maxY - box.minY) / 2
  const target = 1 - margin
  const kx = halfW > 1e-9 ? target / halfW : Infinity
  const ky = halfH > 1e-9 ? target / halfH : Infinity
  const k = Math.min(kx, ky)
  const s = Number.isFinite(k) && k > 0 ? k : 1
  return compose(scale(s, s), translate(-cx, -cy))
}

export function resolve(doc: Document): ResolvedDoc {
  const warnings: string[] = []
  const palette = doc.palette ?? {}
  doc = expandBrushes(buildDesign(expandScenery(doc, warnings), warnings).doc)
  const rasterAssets = validateGovernedRasterDocument(doc)
  // Pinned pass order:
  //   applyConstraints → applyConstruction → applyMaterials → expandConics → applyImperfection → defEl
  const constrained = applyConstraints(doc, warnings)
  const constructed = applyConstruction(constrained, warnings)
  const materialized = applyMaterials(constructed, warnings)
  const expanded = expandConics(materialized, palette)
  const imperfect = applyImperfection(expanded)

  // The resolved scene light (globalLight with defaults filled) — a directly-authored `lighting` Def
  // without an explicit lightDeg/elevation tracks this, so every relit asset shares one light.
  const sceneLight: Required<GlobalLight> = {
    angleDeg: doc.globalLight?.angleDeg ?? DEFAULT_LIGHT.angleDeg,
    intensity: doc.globalLight?.intensity ?? DEFAULT_LIGHT.intensity,
    elevation: doc.globalLight?.elevation ?? DEFAULT_LIGHT.elevation,
  }
  const defs = (imperfect.defs ?? []).map((d) => defEl(d, palette, warnings, doc.size, sceneLight, rasterAssets))

  // One outer group carries the single normalized→pixel conversion, the root's own transform (so a
  // transform on the root group is honoured — not silently dropped), and the optional auto-fit.
  const rootMat = transformToMat(imperfect.root.transform)
  let outerMat = compose(npMatrix(doc.size), rootMat)
  if (doc.fit) {
    const box = contentBBox(imperfect.root, warnings)
    if (box) outerMat = compose(npMatrix(doc.size), fitMatrix(box, doc.fit.margin), rootMat)
    else warnings.push('fit requested but the document has no measurable content — skipping')
  }
  const outer: SvgEl = {
    tag: 'g',
    attrs: { transform: toSvgMatrix(outerMat) },
    children: imperfect.root.children.map((c) => emitShape(c, palette, warnings, rasterAssets)),
  }

  return {
    size: doc.size,
    background: colorToCss(imperfect.background, palette, warnings),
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
