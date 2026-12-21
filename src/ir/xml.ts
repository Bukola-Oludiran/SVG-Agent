import { gradientMesh } from '../illustration/mesh'
import { shadePass } from '../illustration/shading'
import { parseDesign } from '../illustration/design'
import { sceneryKinds, type SceneryOverride } from './scenery'
// XML authoring surface for the SVG IR — a "visual medium" for the LLM, inspired by
// PCBPnR's .grx: structure carries meaning (containment = parent/child + z-order),
// the semantic TAG is the kind (<Circle> not {"kind":"circle"}), and spatial values
// read spatially ("0.3 0.1"). It is SVG-FLAVORED, not SVG-valid: every coordinate
// stays NORMALIZED, center-origin, y-up, exactly like the JSON IR.
//
// This is a pure relabel — NO coordinate transform, NO pixel math. The flow is:
//   model authors XML  ->  xmlToDocument(xml)  ->  the SAME typed Document
//                       ->  validateDocument()  (zod stays the only validator)
//                       ->  the SAME deterministic resolver.
// A codec bug can at worst cause a zod rejection + retry, never a silently-wrong doc.

import { XMLParser } from 'fast-xml-parser'
import { validateDocument } from './schema'
import type {
  Anim,
  BooleanOp,
  Color,
  Constraint,
  Def,
  Document,
  Ease,
  GradientStop,
  GovernedRasterAsset,
  Group,
  Jitter,
  MaterialPreset,
  OutlineTextShape,
  Paint,
  PathCmd,
  Shape,
  TextCase,
  SymmetryOp,
  Transform,
  Vec2,
  WarpSpec,
} from './types'
import type { WallpaperGroup } from '../coords/wallpaper'
import { processField, type ProcessFieldKind, type ProcessFieldTone } from '../components/processFields'
import { tornPaper } from '../components/tornPaper'

// ─── tag ⇆ kind maps ──────────────────────────────────────────────────────────────
const SHAPE_TAG: Record<Shape['kind'], string> = {
  group: 'Group',
  symmetry: 'Symmetry',
  rect: 'Rect',
  circle: 'Circle',
  ellipse: 'Ellipse',
  line: 'Line',
  polyline: 'Polyline',
  polygon: 'Polygon',
  path: 'Path',
  rasterFragment: 'RasterFragment',
  text: 'Text',
  outlineText: 'OutlineText',
  boolean: 'Boolean',
  offset: 'Offset',
  limb: 'Limb',
  extrude: 'Extrude',
  lens: 'Lens',
}
const TAG_SHAPE = invert(SHAPE_TAG)

const DEF_TAG: Record<Def['kind'], string> = {
  linearGradient: 'LinearGradient',
  radialGradient: 'RadialGradient',
  conicGradient: 'ConicGradient',
  dropShadow: 'DropShadow',
  innerShadow: 'InnerShadow',
  gaussianBlur: 'GaussianBlur',
  pencilTexture: 'PencilTexture',
  chromaticAberration: 'ChromaticAberration',
  bevel: 'Bevel',
  lighting: 'Lighting',
  clipPath: 'ClipPath',
  mask: 'Mask',
  grid: 'Grid',
}
const TAG_DEF = invert(DEF_TAG)

function invert<K extends string>(m: Record<K, string>): Record<string, K> {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [v as string, k as K])) as Record<string, K>
}

// ─── scalar helpers ────────────────────────────────────────────────────────────────
const v2 = (p: Vec2): string => `${num(p.x)} ${num(p.y)}`
function num(n: number): string {
  // compact, deterministic; avoid "-0" and trailing zeros
  const r = Math.abs(n) < 1e-9 ? 0 : n
  return String(Number(r.toFixed(6)))
}
function parseVec2(s: string | undefined): Vec2 {
  if (!s) return { x: 0, y: 0 }
  const [x, y] = s.trim().split(/[\s,]+/).map(Number)
  return { x: x ?? 0, y: y ?? 0 }
}

function colorToAttr(c: Color): string {
  switch (c.kind) {
    case 'hex':
      return c.value
    case 'none':
      return 'none'
    case 'ref':
      return c.ref
    case 'url':
      return `url(${c.id})`
    case 'hsl':
      return `hsl(${num(c.h)} ${num(c.s)} ${num(c.l)}${c.a != null ? ` ${num(c.a)}` : ''})`
  }
}
function parseColor(raw: string | undefined): Color {
  if (raw == null) return { kind: 'none' }
  const s = raw.trim()
  if (s === 'none') return { kind: 'none' }
  if (s.startsWith('#')) return { kind: 'hex', value: s }
  if (s.startsWith('url(') && s.endsWith(')')) return { kind: 'url', id: s.slice(4, -1).trim() }
  if (s.startsWith('hsl(') && s.endsWith(')')) {
    const n = s.slice(4, -1).trim().split(/[\s,]+/).map(Number)
    const hsl: Color = { kind: 'hsl', h: n[0] ?? 0, s: n[1] ?? 0, l: n[2] ?? 0 }
    if (n[3] != null && !Number.isNaN(n[3])) (hsl as { a?: number }).a = n[3]
    return hsl
  }
  // any other bare token is a palette reference (the resolver warns on unknown refs)
  return { kind: 'ref', ref: s }
}

// ─── paint / transform / base ───────────────────────────────────────────────────────
function paintAttrs(p?: Paint): Record<string, string> {
  if (!p) return {}
  const a: Record<string, string> = {}
  if (p.fill) a.fill = colorToAttr(p.fill)
  if (p.stroke) a.stroke = colorToAttr(p.stroke)
  if (p.strokeWidth != null) a.strokeWidth = num(p.strokeWidth)
  if (p.opacity != null) a.opacity = num(p.opacity)
  if (p.fillRule) a.fillRule = p.fillRule
  if (p.strokeDasharray?.length) a.strokeDasharray = p.strokeDasharray.map(num).join(' ')
  if (p.strokeLinecap) a.strokeLinecap = p.strokeLinecap
  if (p.strokeLinejoin) a.strokeLinejoin = p.strokeLinejoin
  if (p.vectorEffect) a.vectorEffect = p.vectorEffect
  if (p.filter?.length) a.filter = p.filter.join(' ')
  return a
}
function parsePaint(at: Attrs): Paint | undefined {
  const p: Paint = {}
  if (at.fill != null) p.fill = parseColor(at.fill)
  if (at.stroke != null) p.stroke = parseColor(at.stroke)
  if (at.strokeWidth != null) p.strokeWidth = Number(at.strokeWidth)
  if (at.opacity != null) p.opacity = Number(at.opacity)
  if (at.fillRule != null) p.fillRule = at.fillRule as Paint['fillRule']
  if (at.strokeDasharray != null) p.strokeDasharray = at.strokeDasharray.trim().split(/[\s,]+/).filter(Boolean).map(Number)
  if (at.strokeLinecap != null) p.strokeLinecap = at.strokeLinecap as Paint['strokeLinecap']
  if (at.strokeLinejoin != null) p.strokeLinejoin = at.strokeLinejoin as Paint['strokeLinejoin']
  if (at.vectorEffect != null) p.vectorEffect = at.vectorEffect as Paint['vectorEffect']
  if (at.filter != null) p.filter = at.filter.trim().split(/[\s,]+/).filter(Boolean)
  return Object.keys(p).length ? p : undefined
}

// A scale error is amplified by the full extent of its local drawing.
function exactPoint(p: Vec2) { return String(p.x) + ' ' + String(p.y) }
function transformAttrs(t?: Transform): Record<string, string> {
  if (!t) return {}
  const a: Record<string, string> = {}
  if (t.translate) a.translate = exactPoint(t.translate)
  if (t.rotate != null) a.rotate = String(t.rotate)
  if (t.scale != null) a.scale = typeof t.scale === 'number' ? String(t.scale) : exactPoint(t.scale)
  return a
}
function parseTransform(at: Attrs): Transform | undefined {
  const t: Transform = {}
  if (at.translate != null) t.translate = parseVec2(at.translate)
  if (at.rotate != null) t.rotate = Number(at.rotate)
  if (at.scale != null) {
    const parts = at.scale.trim().split(/[\s,]+/).map(Number)
    t.scale = parts.length > 1 ? { x: parts[0]!, y: parts[1]! } : parts[0]!
  }
  return Object.keys(t).length ? t : undefined
}

/** id / clip / mask / transform / paint / material — shared across every shape tag. */
function baseAttrs(s: Shape): Record<string, string> {
  const a: Record<string, string> = {}
  if (s.id) a.id = s.id
  if (s.kind === 'path' && s.segments) a.segments = s.segments.join(' ')
  if (s.clip) a.clip = s.clip
  if (s.mask) a.mask = s.mask
  if (s.material) a.material = s.material
  if (s.elevation != null) a.elevation = num(s.elevation)
  // Jitter emits as FLAT, separate camelCase attrs (matching strokeWidth/fontSize) —
  // no packed mini-language, so absent sub-keys are simply omitted (deep-equal round-trip).
  if (s.jitter?.rotationDeg != null) a.jitterRot = num(s.jitter.rotationDeg)
  if (s.jitter?.offset != null) a.jitterOff = num(s.jitter.offset)
  if (s.jitter?.peelCorner) a.jitterPeel = s.jitter.peelCorner
  if (s.snap) a.snap = s.snap
  if (s.snapTo) a.snapTo = s.snapTo
  if (s.role) a.role = s.role
  return { ...a, ...transformAttrs(s.transform), ...paintAttrs(s.paint) }
}
function applyBase(
  at: Attrs,
): Pick<Shape, 'id' | 'clip' | 'mask' | 'transform' | 'paint' | 'material' | 'elevation' | 'jitter' | 'snap' | 'snapTo' | 'role'> {
  const b: Pick<Shape, 'id' | 'clip' | 'mask' | 'transform' | 'paint' | 'material' | 'elevation' | 'jitter' | 'snap' | 'snapTo' | 'role'> = {}
  if (at.id != null) b.id = at.id
  if (at.clip != null) b.clip = at.clip
  if (at.mask != null) b.mask = at.mask
  if (at.material != null) b.material = at.material as MaterialPreset
  if (at.elevation != null) b.elevation = Number(at.elevation)
  if (at.snap != null) b.snap = at.snap
  if (at.snapTo != null) b.snapTo = at.snapTo as Shape['snapTo']
  if (at.role != null) b.role = at.role as Shape['role']
  const j = parseJitter(at)
  if (j) b.jitter = j
  const t = parseTransform(at)
  if (t) b.transform = t
  const p = parsePaint(at)
  if (p) b.paint = p
  return b
}
/** Reconstruct `jitter` only from present sub-keys; omit entirely if all absent (never `{}`). */
function parseJitter(at: Attrs): Jitter | undefined {
  const j: Jitter = {}
  if (at.jitterRot != null) j.rotationDeg = Number(at.jitterRot)
  if (at.jitterOff != null) j.offset = Number(at.jitterOff)
  if (at.jitterPeel != null) j.peelCorner = at.jitterPeel as Jitter['peelCorner']
  return Object.keys(j).length ? j : undefined
}

const points = (pts: Vec2[]): string => pts.map(v2).join(', ')
function parsePoints(s: string | undefined): Vec2[] {
  if (!s) return []
  return s
    .trim()
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map(parseVec2)
}

// ─── symmetry op ⇆ attrs ────────────────────────────────────────────────────────────
function symmetryAttrs(op: SymmetryOp): Record<string, string> {
  switch (op.op) {
    case 'mirror':
      return { mirror: op.axis }
    case 'radial':
      return { radial: num(op.count), ...(op.around ? { around: v2(op.around) } : {}) }
    case 'repeat':
      return { repeat: num(op.count), step: v2(op.step) }
    case 'array':
      return { array: `${op.rows}x${op.cols}`, step: v2(op.step) }
    case 'wallpaper':
      return { wallpaper: op.group, rows: String(op.rows), cols: String(op.cols), cellA: v2(op.cell.a), cellB: v2(op.cell.b) }
  }
}
function parseSymmetryOp(at: Attrs): SymmetryOp {
  if (at.mirror != null) return { op: 'mirror', axis: at.mirror as 'vertical' | 'horizontal' | 'both' }
  if (at.radial != null)
    return { op: 'radial', count: Number(at.radial), ...(at.around ? { around: parseVec2(at.around) } : {}) }
  if (at.repeat != null) return { op: 'repeat', count: Number(at.repeat), step: parseVec2(at.step ?? '0 0') }
  if (at.array != null) {
    const [rows, cols] = at.array.split(/x/i).map(Number)
    return { op: 'array', rows: rows ?? 1, cols: cols ?? 1, step: parseVec2(at.step ?? '0 0') }
  }
  if (at.wallpaper != null) {
    return {
      op: 'wallpaper',
      group: at.wallpaper as WallpaperGroup,
      cell: { a: parseVec2(at.cellA ?? '0 0'), b: parseVec2(at.cellB ?? '0 0') },
      rows: Number(at.rows),
      cols: Number(at.cols),
    }
  }
  throw new XmlError('<Symmetry> needs one of: mirror | radial | repeat | array | wallpaper')
}

// ════════════════════════════════════════════════════════════════════════════════════
// EMIT  (Document → XML)
// ════════════════════════════════════════════════════════════════════════════════════
export function documentToXml(doc: Document): string {
  const w = new Writer()
  const rootAttrs: Record<string, string> = { size: String(doc.size) }
  if (doc.background) rootAttrs.background = colorToAttr(doc.background)
  if (doc.globalLight) {
    const g = doc.globalLight
    // NAMED flat attrs so the codec is exactly invertible: each optional field is
    // self-identifying, so omitting one (e.g. intensity) can't shift another's value.
    rootAttrs.lightAngle = num(g.angleDeg)
    if (g.intensity != null) rootAttrs.lightIntensity = num(g.intensity)
    if (g.elevation != null) rootAttrs.lightElevation = num(g.elevation)
  }
  if (doc.imperfection) rootAttrs.seed = String(doc.imperfection.seed)
  if (doc.fit) rootAttrs.fit = num(doc.fit.margin)
  w.open('Document', rootAttrs)

  if (doc.perspective) {
    const { views, points, planes, pins, grip, directions, ellipses, ...fields } = doc.perspective
    const attrs = (obj: object) => Object.fromEntries(Object.entries(obj)
      .filter(([,v]) => v != null && (!Array.isArray(v) || v.length))
      .map(([k,v]) => [k,Array.isArray(v) ? v.join(' ') : String(v)]))
    w.open('Perspective', attrs(fields))
    for (const v of views) w.leaf('View',attrs(v))
    for (const axis of directions) w.leaf('Direction',{ axis: axis.join(' ') })
    for (const pt of points) w.leaf('Point',attrs(pt))
    for (const e of ellipses) w.leaf('EllipseGuide',attrs(e))
    for (const l of planes) w.leaf('Plane',attrs(l))
    for (const b of pins) w.leaf('Pin',attrs(b))
    if (grip) w.leaf('Grip',attrs(grip))
    w.close('Perspective')
  }

  if(doc.brushes?.length){
    w.open('Brushes',{})
    for(const brush of doc.brushes)w.leaf('InkBrush',Object.fromEntries(Object.entries(brush).filter(([,v])=>v!=null)
      .map(([k,v])=>[k,Array.isArray(v)?v.join(' '):String(v)])))
    w.close('Brushes')
  }
  if (doc.palette && Object.keys(doc.palette).length) {
    w.open('Palette', {})
    for (const [name, c] of Object.entries(doc.palette)) w.leaf('Color', { name, ...colorValueAttr(c) })
    w.close('Palette')
  }
  if (doc.rasterAssets?.length) {
    w.open('RasterAssets', {})
    for (const asset of doc.rasterAssets) {
      w.leaf('RasterAsset', {
        id: asset.id,
        mediaType: asset.mediaType,
        dataBase64: asset.dataBase64,
        width: String(asset.width),
        height: String(asset.height),
        sha256: asset.sha256,
        description: asset.description,
        license: asset.provenance.license,
        sourceRef: asset.provenance.sourceRef,
        attestedBy: asset.provenance.attestedBy,
        ...(asset.provenance.creator ? { creator: asset.provenance.creator } : {}),
        ...(asset.provenance.licenseId ? { licenseId: asset.provenance.licenseId } : {}),
      })
    }
    w.close('RasterAssets')
  }
  if (doc.defs?.length) {
    w.open('Defs', {})
    for (const d of doc.defs) emitDef(w, d)
    w.close('Defs')
  }
  w.open('Root', baseAttrs(doc.root))
  for (const child of doc.root.children) emitShape(w, child)
  w.close('Root')
  if (doc.constraints?.length) {
    w.open('Constraints', {})
    for (const c of doc.constraints) emitConstraint(w, c)
    w.close('Constraints')
  }
  w.close('Document')
  return w.toString()
}

// A palette <Color name> uses an explicit form attribute so the value type is unambiguous.
function colorValueAttr(c: Color): Record<string, string> {
  switch (c.kind) {
    case 'hex':
      return { hex: c.value }
    case 'hsl':
      return { hsl: `${num(c.h)} ${num(c.s)} ${num(c.l)}${c.a != null ? ` ${num(c.a)}` : ''}` }
    case 'ref':
      return { ref: c.ref }
    case 'url':
      return { url: c.id }
    case 'none':
      return { none: 'true' }
  }
}
function parseColorValue(at: Attrs): Color {
  if (at.hex != null) return { kind: 'hex', value: at.hex }
  if (at.hsl != null) return parseColor(`hsl(${at.hsl})`)
  if (at.ref != null) return { kind: 'ref', ref: at.ref }
  if (at.url != null) return { kind: 'url', id: at.url }
  if (at.none != null) return { kind: 'none' }
  throw new XmlError('<Color> needs one of: hex | hsl | ref | url | none')
}

function emitDef(w: Writer, d: Def): void {
  const tag = DEF_TAG[d.kind]
  switch (d.kind) {
    case 'linearGradient':
      w.open(tag, { id: d.id, from: v2(d.from), to: v2(d.to) })
      for (const s of d.stops) w.leaf('Stop', stopAttrs(s))
      w.close(tag)
      return
    case 'radialGradient':
      w.open(tag, { id: d.id, center: v2(d.center), r: num(d.r) })
      for (const s of d.stops) w.leaf('Stop', stopAttrs(s))
      w.close(tag)
      return
    case 'conicGradient': {
      const a: Record<string, string> = { id: d.id, center: v2(d.center) }
      if (d.fromAngleDeg != null) a.fromAngleDeg = num(d.fromAngleDeg)
      if (d.segments != null) a.segments = num(d.segments)
      w.open(tag, a)
      for (const s of d.stops) w.leaf('Stop', conicStopAttrs(s))
      w.close(tag)
      return
    }
    case 'dropShadow':
    case 'innerShadow':
      w.leaf(tag, { id: d.id, dx: num(d.dx), dy: num(d.dy), blur: num(d.blur), color: colorToAttr(d.color) })
      return
    case 'gaussianBlur':
      w.leaf(tag, { id: d.id, blur: num(d.blur) })
      return
    case 'pencilTexture': {
      // Optional scalars emitted only when present (absent → round-trip absent).
      const a: Record<string, string> = { id: d.id }
      if (d.roughnessPx != null) a.roughnessPx = num(d.roughnessPx)
      if (d.edgePx != null) a.edgePx = num(d.edgePx)
      if (d.grain != null) a.grain = num(d.grain)
      if (d.grainPx != null) a.grainPx = num(d.grainPx)
      if (d.stroke != null) a.stroke = num(d.stroke)
      if (d.strokePx != null) a.strokePx = num(d.strokePx)
      if (d.blotch != null) a.blotch = num(d.blotch)
      if (d.blotchPx != null) a.blotchPx = num(d.blotchPx)
      if (d.seed != null) a.seed = num(d.seed)
      w.leaf(tag, a)
      return
    }
    case 'chromaticAberration':
      w.leaf(tag, { id: d.id, dx: num(d.dx), dy: num(d.dy) })
      return
    case 'bevel': {
      // Optional attrs emitted only when present, so absent fields round-trip as absent.
      const a: Record<string, string> = { id: d.id }
      if (d.widthPx != null) a.widthPx = num(d.widthPx)
      if (d.intensity != null) a.intensity = num(d.intensity)
      if (d.lightColor) a.lightColor = colorToAttr(d.lightColor)
      if (d.darkColor) a.darkColor = colorToAttr(d.darkColor)
      if (d.dir) a.dir = v2(d.dir)
      w.leaf(tag, a)
      return
    }
    case 'lighting': {
      // Optional attrs emitted only when present, so absent fields round-trip as absent.
      const a: Record<string, string> = { id: d.id }
      if (d.depth != null) a.depth = num(d.depth)
      if (d.relief != null) a.relief = d.relief
      if (d.reliefPx != null) a.reliefPx = num(d.reliefPx)
      if (d.lightDeg != null) a.lightDeg = num(d.lightDeg)
      if (d.elevationDeg != null) a.elevationDeg = num(d.elevationDeg)
      if (d.lightColor) a.lightColor = colorToAttr(d.lightColor)
      if (d.diffuse != null) a.diffuse = num(d.diffuse)
      if (d.specular != null) a.specular = num(d.specular)
      if (d.shininess != null) a.shininess = num(d.shininess)
      if (d.ambient != null) a.ambient = num(d.ambient)
      if (d.seed != null) a.seed = num(d.seed)
      w.leaf(tag, a)
      return
    }
    case 'clipPath':
    case 'mask':
      w.open(tag, { id: d.id })
      emitShape(w, d.shape)
      w.close(tag)
      return
    case 'grid': {
      // Optional scalars emitted only when present (absent → round-trip absent).
      const a: Record<string, string> = { id: d.id }
      if (d.divisions != null) a.divisions = num(d.divisions)
      if (d.golden != null) a.golden = String(d.golden)
      if (d.extent != null) a.extent = num(d.extent)
      w.leaf(tag, a)
      return
    }
  }
}
function stopAttrs(s: GradientStop): Record<string, string> {
  const a: Record<string, string> = { offset: num(s.offset), color: colorToAttr(s.color) }
  if (s.opacity != null) a.opacity = num(s.opacity)
  return a
}
/** Conic stops are otherwise identical to gradient stops but may carry a per-stop `angle`. */
function conicStopAttrs(s: GradientStop & { angle?: number }): Record<string, string> {
  const a = stopAttrs(s)
  if (s.angle != null) a.angle = num(s.angle)
  return a
}

function emitConstraint(w: Writer, c: Constraint): void {
  switch (c.kind) {
    case 'centerOn':
      return w.leaf('CenterOn', { a: c.a, b: c.b })
    case 'concentric':
      return w.leaf('Concentric', { ids: c.ids.join(',') })
    case 'align':
      return w.leaf('Align', { a: c.a, b: c.b, edge: c.edge })
    case 'distribute':
      return w.leaf('Distribute', { ids: c.ids.join(','), axis: c.axis })
    case 'snapGrid':
      return w.leaf('SnapGrid', { ids: c.ids.join(','), grid: c.grid })
    case 'goldenRatio':
      return w.leaf('GoldenRatio', { a: c.a, b: c.b, axis: c.axis })
  }
}

// Animations are emitted as <Animate> CHILD elements (a structured list doesn't fit one attribute).
// They are siblings of a shape's own children; the parser filters them out via shapeChildren().
function animAttrs(a: Anim): Record<string, string> {
  const at: Record<string, string> = { kind: a.kind, dur: num(a.dur) }
  if (a.delay != null) at.delay = num(a.delay)
  if (a.ease) at.ease = a.ease
  if (a.repeat) at.repeat = a.repeat
  if (a.kind === 'slideIn') at.from = v2(a.from)
  if (a.kind === 'kineticText') {
    at.mode = a.mode
    at.perLetterDelay = num(a.perLetterDelay)
    if (a.from) at.from = v2(a.from)
  }
  return at
}
function emitAnimations(w: Writer, anims?: Anim[]): void {
  for (const a of anims ?? []) w.leaf('Animate', animAttrs(a))
}
/** Leaf shape that may carry <Animate> children: open/close when animated, else a self-closing leaf
 * (so a shape with no animations is byte-identical to before). */
function emitLeafShape(w: Writer, tag: string, attrs: Record<string, string>, s: Shape): void {
  if (s.animate && s.animate.length > 0) {
    w.open(tag, attrs)
    emitAnimations(w, s.animate)
    w.close(tag)
  } else {
    w.leaf(tag, attrs)
  }
}

function emitShape(w: Writer, s: Shape): void {
  const tag = SHAPE_TAG[s.kind]
  const base = baseAttrs(s)
  if (s.kind === 'path' && s.brush) {
    const { type, ...params } = s.brush
    const name = type === 'ink' ? 'InkStroke' : 'DetailBrush'
    w.open(name, { ...base, ...Object.fromEntries(Object.entries(params).filter(([k,v])=>v!=null && !(k==='brush' && 'profile' in params && params.profile))
      .map(([k,v])=>[k,Array.isArray(v)?v.join(' '):String(v)])) })
    for (const cmd of s.commands) emitPathCmd(w, cmd, !!s.segments)
    emitAnimations(w, s.animate)
    w.close(name)
    return
  }
  if (s.kind === 'group' && s.shade) {
    const { pivot, reference, backdrop, ...props } = s.shade
    w.open('Shade', { ...base, ...props, ...(backdrop && { backdrop }), pivot: pivot.join(' '), reference: String(reference) })
    for (const child of s.children) emitShape(w, child)
    emitAnimations(w, s.animate)
    w.close('Shade')
    return
  }
  if (s.kind === 'group' && s.mesh) {
    const { columns, rows, tolerance, maxStrips, fallback } = s.mesh
    w.open('GradientMesh', { ...base, columns: columns.join(' '), tolerance: String(tolerance),
      maxStrips: String(maxStrips), ...(fallback && { fallback: fallback.join(' ') }) })
    for (const row of rows) {
      w.open('Row', {})
      for (const p of row) w.leaf('Node', { y: String(p.y), slope: String(p.slope), color: p.color })
      w.close('Row')
    }
    emitAnimations(w, s.animate)
    w.close('GradientMesh')
    return
  }
  if(s.kind==='group'&&s.paintLayer){
    w.open('PaintLayer',{...base,...s.paintLayer})
    for(const child of s.children)emitShape(w,child)
    emitAnimations(w,s.animate)
    w.close('PaintLayer')
    return
  }
  if (s.kind === 'group' && s.design) {
    const { type, ...params } = s.design
    w.open(type, { ...base, ...Object.fromEntries(Object.entries(params)
      .filter(([, v]) => v != null).map(([k, v]) => [k, Array.isArray(v) ? v.join(' ') : String(v)])) })
    emitAnimations(w, s.animate)
    w.close(type)
    return
  }
  if (s.kind === 'group' && s.scenery) {
    const { type, center, overrides, ...params } = s.scenery
    w.open(type, {
      ...base,
      center: [center.x, center.y].join(' '),
      ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    })
    for (const o of overrides) {
      w.leaf('Override', { target: o.target, ...paintAttrs(o.paint), ...transformAttrs(o.transform) })
    }
    for (const child of s.children) emitShape(w, child)
    emitAnimations(w, s.animate)
    w.close(type)
    return
  }
  switch (s.kind) {
    case 'group':
      w.open(tag, base)
      for (const c of s.children) emitShape(w, c)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'symmetry':
      w.open(tag, {
        ...symmetryAttrs(s.symmetry),
        ...(s.includeOriginal === false ? { includeOriginal: 'false' } : {}),
        ...base,
      })
      emitShape(w, s.child)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'rect':
      return emitLeafShape(w, tag, {
        center: v2(s.center),
        width: num(s.width),
        height: num(s.height),
        ...(s.rx != null ? { rx: num(s.rx) } : {}),
        ...base,
      }, s)
    case 'circle':
      return emitLeafShape(w, tag, { center: v2(s.center), r: num(s.r), ...base }, s)
    case 'ellipse':
      return emitLeafShape(w, tag, { center: v2(s.center), rx: num(s.rx), ry: num(s.ry), ...base }, s)
    case 'line':
      return emitLeafShape(w, tag, { a: v2(s.a), b: v2(s.b), ...base }, s)
    case 'polyline':
    case 'polygon':
      return emitLeafShape(w, tag, { points: points(s.points), ...base }, s)
    case 'limb':
      return emitLeafShape(
        w,
        tag,
        {
          joints: points(s.joints),
          widths: s.widths.map(num).join(', '),
          ...(s.smooth != null ? { smooth: String(s.smooth) } : {}),
          ...base,
        },
        s,
      )
    case 'path':
      w.open(tag, {...base,...(s.morphTo?{morphTo:s.morphTo}:{}),...(s.phase!=null?{phase:String(s.phase)}:{})})
      for (const cmd of s.commands) emitPathCmd(w, cmd, !!s.segments)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'rasterFragment':
      return emitLeafShape(w, tag, {
        assetId: s.assetId,
        center: v2(s.center),
        width: num(s.width),
        height: num(s.height),
        alt: s.alt,
        ...(s.crop ? { crop: `${num(s.crop.x)} ${num(s.crop.y)} ${num(s.crop.width)} ${num(s.crop.height)}` } : {}),
        ...base,
      }, s)
    case 'boolean':
      w.open(tag, {
        op: s.op,
        ...(s.flattenTol != null ? { flattenTol: num(s.flattenTol) } : {}),
        ...base,
      })
      for (const c of s.children) emitShape(w, c)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'offset':
      w.open(tag, {
        by: num(s.by),
        ...(s.join != null ? { join: s.join } : {}),
        ...(s.flattenTol != null ? { flattenTol: num(s.flattenTol) } : {}),
        ...base,
      })
      emitShape(w, s.child)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'extrude':
      w.open(tag, {
        depth: num(s.depth),
        ...(s.angleDeg != null ? { angleDeg: num(s.angleDeg) } : {}),
        ...(s.flattenTol != null ? { flattenTol: num(s.flattenTol) } : {}),
        ...base,
      })
      emitShape(w, s.child)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'lens':
      // meniscus/glint default true → emit only the explicit `false` so round-trip stays minimal.
      w.open(tag, {
        center: v2(s.center),
        radius: num(s.radius),
        magnify: num(s.magnify),
        ...(s.meniscus === false ? { meniscus: 'false' } : {}),
        ...(s.glint === false ? { glint: 'false' } : {}),
        ...(s.vignette != null ? { vignette: num(s.vignette) } : {}),
        ...(s.preset != null ? { preset: s.preset } : {}),
        ...base,
      })
      for (const c of s.children) emitShape(w, c)
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    case 'text':
      return emitLeafShape(w, tag, {
        at: v2(s.at),
        content: s.content,
        fontSize: num(s.fontSize),
        ...(s.fontFamily ? { fontFamily: s.fontFamily } : {}),
        ...(s.fontWeight != null ? { fontWeight: String(s.fontWeight) } : {}),
        ...(s.anchor ? { anchor: s.anchor } : {}),
        ...(s.case ? { case: s.case } : {}),
        ...(s.tracking != null ? { tracking: num(s.tracking) } : {}),
        ...base,
      }, s)
    case 'outlineText': {
      // kerning defaults true → emit only the explicit `false` so round-trip stays minimal (mirrors lens).
      const otAttrs = {
        at: v2(s.at),
        content: s.content,
        fontSize: num(s.fontSize),
        font: s.font,
        ...(s.weight != null ? { weight: s.weight } : {}),
        ...(s.anchor ? { anchor: s.anchor } : {}),
        ...(s.tracking != null ? { tracking: num(s.tracking) } : {}),
        ...(s.kerning === false ? { kerning: 'false' } : {}),
        ...(s.case ? { case: s.case } : {}),
        ...(s.smallcaps === true ? { smallcaps: 'true' } : {}),
        ...(s.ligatures === true ? { ligatures: 'true' } : {}),
        ...(s.vertical === true ? { vertical: 'true' } : {}),
        ...(s.baselineShift != null ? { baselineShift: num(s.baselineShift) } : {}),
        ...(s.leading != null ? { leading: num(s.leading) } : {}),
        ...(s.flattenTol != null ? { flattenTol: num(s.flattenTol) } : {}),
        ...base,
      }
      // No spine AND no warp → a self-closing leaf (S1b/S2 form, byte-identical). Otherwise a container:
      // the spine rides in an <OnPath> child (path commands reuse the <Path> emit), the envelope warp in
      // a <Warp> leaf child.
      if (!s.onPath && !s.warp) return emitLeafShape(w, tag, otAttrs, s)
      w.open(tag, otAttrs)
      if (s.onPath) {
        w.open('OnPath', {
          ...(s.onPath.startOffset != null ? { startOffset: num(s.onPath.startOffset) } : {}),
          // side defaults to 'outside' → emit only the non-default 'inside' (mirrors kerning/meniscus/glint
          // default-suppression) so an explicit 'outside' round-trips as absent, byte-identical to the default.
          ...(s.onPath.side === 'inside' ? { side: s.onPath.side } : {}),
        })
        for (const cmd of s.onPath.commands) emitPathCmd(w, cmd)
        w.close('OnPath')
      }
      if (s.warp) w.leaf('Warp', { style: s.warp.style, bend: num(s.warp.bend) })
      emitAnimations(w, s.animate)
      w.close(tag)
      return
    }
  }
}
function emitPathCmd(w: Writer, c: PathCmd, exact = false): void {
  const point = exact ? (p: Vec2) => String(p.x) + ' ' + String(p.y) : v2
  switch (c.op) {
    case 'M':
    case 'L':
      return w.leaf(c.op, { to: point(c.to) })
    case 'C':
      return w.leaf('C', { c1: point(c.c1), c2: point(c.c2), to: point(c.to) })
    case 'Q':
      return w.leaf('Q', { c: point(c.c), to: point(c.to) })
    case 'Z':
      return w.leaf('Z', {})
  }
}

// ════════════════════════════════════════════════════════════════════════════════════
// PARSE  (XML → Document, validated)
// ════════════════════════════════════════════════════════════════════════════════════
export class XmlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'XmlError'
  }
}

type Attrs = Record<string, string>
/** A fast-xml-parser preserveOrder node: { [tag]: childNode[], ':@'?: Attrs }. */
interface PoNode {
  ':@'?: Attrs
  [tag: string]: unknown
}

function tagOf(node: PoNode): string {
  const k = Object.keys(node).find((key) => key !== ':@')
  if (!k) throw new XmlError('malformed XML node (no tag)')
  return k
}
const attrsOf = (node: PoNode): Attrs => node[':@'] ?? {}
function childrenOf(node: PoNode): PoNode[] {
  const kids = node[tagOf(node)]
  if (!Array.isArray(kids)) return []
  // keep only real element nodes — drop #text / #comment and stray attr-only nodes
  return (kids as PoNode[]).filter(
    (c) => typeof c === 'object' && c != null && Object.keys(c).some((k) => k !== ':@' && !k.startsWith('#')),
  )
}
const elementChildren = (nodes: PoNode[], tag: string): PoNode[] => nodes.filter((n) => tagOf(n) === tag)

/** A shape's element children EXCLUDING <Animate> (those are parsed separately via parseAnimations). */
const shapeChildren = (node: PoNode): PoNode[] => childrenOf(node).filter((n) => tagOf(n) !== 'Animate')

function parseAnim(at: Attrs): Anim {
  const base = {
    dur: Number(at.dur),
    ...(at.delay != null ? { delay: Number(at.delay) } : {}),
    ...(at.ease ? { ease: at.ease as Ease } : {}),
    ...(at.repeat ? { repeat: at.repeat as 'once' | 'loop' } : {}),
  }
  switch (at.kind) {
    case 'drawOn':
      return { kind: 'drawOn', ...base }
    case 'fadeIn':
      return { kind: 'fadeIn', ...base }
    case 'slideIn':
      return { kind: 'slideIn', ...base, from: parseVec2(at.from) }
    case 'kineticText':
      return {
        kind: 'kineticText',
        ...base,
        mode: at.mode as 'fade' | 'slide',
        perLetterDelay: Number(at.perLetterDelay),
        ...(at.from != null ? { from: parseVec2(at.from) } : {}),
      }
    default:
      throw new XmlError(`unknown <Animate kind="${at.kind}">`)
  }
}
function parseAnimations(node: PoNode): Anim[] | undefined {
  const nodes = elementChildren(childrenOf(node), 'Animate')
  return nodes.length ? nodes.map((n) => parseAnim(attrsOf(n))) : undefined
}

/** Parse an authoring-XML string into a validated Document. Throws on malformed XML or zod failure. */
export interface XmlDocumentOptions {
  /** Caller-approved assets injected out-of-band; these replace any embedded asset payload. */
  rasterAssets?: readonly GovernedRasterAsset[]
  /** Agent tools set this false so the model cannot invent data/license attestations. Default true for codec round-trips. */
  allowEmbeddedRasterAssets?: boolean
}

export function xmlToDocument(xml: string, options: XmlDocumentOptions = {}): Document {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    preserveOrder: true,
    trimValues: true,
    parseAttributeValue: false,
    parseTagValue: false,
    ignoreDeclaration: true,
    commentPropName: '#comment',
  })
  let tree: PoNode[]
  try {
    tree = parser.parse(xml) as PoNode[]
  } catch (e) {
    throw new XmlError(`XML parse error: ${e instanceof Error ? e.message : String(e)}`)
  }
  const docNode = tree.find((n) => tagOf(n) === 'Document')
  if (!docNode) throw new XmlError('missing root <Document> element')

  const obj = parseDocument(docNode) as Record<string, unknown>
  if (options.allowEmbeddedRasterAssets === false && Array.isArray(obj.rasterAssets) && obj.rasterAssets.length > 0) {
    throw new XmlError('embedded <RasterAssets> are not allowed on this authoring surface; reference a caller-approved asset id')
  }
  if (options.rasterAssets) obj.rasterAssets = options.rasterAssets.map((asset) => structuredClone(asset))
  const res = validateDocument(obj)
  if (!res.ok || !res.doc) throw new XmlError(`schema validation failed: ${res.error}`)
  return res.doc
}

function inkOptions(at: Record<string,string>) {
  const numeric = ['smoothing', 'texture', 'angle', 'aspect', 'seed', 'bias', 'spacing', 'dry', 'angleJitter', 'sizeJitter']
  const params=Object.fromEntries(numeric.filter(k=>at[k]!=null).map(k=>[k,Number(at[k])]))
  const arrays=Object.fromEntries(['pressure', 'stops', 'nib', 'pivot'].filter(k=>at[k]!=null)
    .map(k=>[k,at[k]!.trim().split(/[\s,]+/).map(Number)]))
  return {
    brush: at.brush ?? 'anime-ink',
    ...params, ...arrays,
    ...(at.orientation != null ? { orientation: at.orientation } : {}),
    ...(at.cap != null ? { cap: at.cap } : {}),
  }
}
function parseDocument(node: PoNode): unknown {
  const at = attrsOf(node)
  const kids = childrenOf(node)
  const doc: Record<string, unknown> = { size: Number(at.size) }
  if (at.background != null) doc.background = parseColor(at.background)
  if (at.lightAngle != null) {
    const g: { angleDeg: number; intensity?: number; elevation?: number } = { angleDeg: Number(at.lightAngle) }
    if (at.lightIntensity != null) g.intensity = Number(at.lightIntensity)
    if (at.lightElevation != null) g.elevation = Number(at.lightElevation)
    doc.globalLight = g
  }
  if (at.seed != null) doc.imperfection = { seed: Number(at.seed) }
  if (at.fit != null) doc.fit = { margin: Number(at.fit) }

  const rigs = kids.filter(n => tagOf(n) === 'Perspective')
  if (rigs.length > 1) throw new XmlError('Use one Perspective per drawing')
  if (rigs[0]) {
    const fields = (n: PoNode) => Object.fromEntries(Object.entries(attrsOf(n)).map(([k,v]) => {
      const values = v.trim().split(/[ ,]+/)
      if (!v.trim()) throw new XmlError('Empty perspective attribute ' + k)
      if (['axis','position','principal','at','origin','direction','center','u','v','right','up','across','inward'].includes(k))
        return [k,values.map(Number)]
      if (['knuckles','tips','edges','order','hide'].includes(k)) return [k,values]
      if (['height','ground','step','extent','yaw','pitch','roll','near','focal','width','radius','index'].includes(k)
        && !(k === 'near' && tagOf(n) === 'Grip')) return [k,Number(v)]
      return [k,v]
    }))
    const rig = fields(rigs[0])
    const lists = new Map(Object.entries({ View:'views', Direction:'directions', Point:'points',
      EllipseGuide:'ellipses', Plane:'planes', Pin:'pins' }))
    for (const n of childrenOf(rigs[0])) {
      const tag = tagOf(n), key = lists.get(tag)
      if (childrenOf(n).length) throw new XmlError('Unexpected child in ' + tag)
      if (tag === 'Grip' && !rig.grip) rig.grip = fields(n)
      else if (key) {
        const item = fields(n)
        if (tag === 'Direction' && Object.keys(item).length !== 1) throw new XmlError('Expected Direction axis')
        const items = (rig[key] ??= []) as unknown[]
        items.push(tag === 'Direction' ? item.axis : item)
      } else throw new XmlError('Unexpected perspective element ' + tag)
    }
    doc.perspective = rig
  }

  const libraries=kids.filter(n=>tagOf(n)==='Brushes')
  if(libraries.length>1)throw new XmlError('Use one Brushes library')
  if(libraries[0])doc.brushes=childrenOf(libraries[0]).map(n=>{
    if(tagOf(n)!=='InkBrush')throw new XmlError('Expected InkBrush')
    const props=attrsOf(n)
    return {id:props.id,...inkOptions(props)}
  })
  const paletteNode = kids.find((n) => tagOf(n) === 'Palette')
  if (paletteNode) {
    const palette: Record<string, Color> = {}
    for (const c of elementChildren(childrenOf(paletteNode), 'Color')) {
      const ca = attrsOf(c)
      if (ca.name) palette[ca.name] = parseColorValue(ca)
    }
    doc.palette = palette
  }

  const assetsNode = kids.find((n) => tagOf(n) === 'RasterAssets')
  if (assetsNode) {
    doc.rasterAssets = elementChildren(childrenOf(assetsNode), 'RasterAsset').map((item) => {
      const value = attrsOf(item)
      return {
        id: value.id ?? '',
        mediaType: value.mediaType ?? '',
        dataBase64: value.dataBase64 ?? '',
        width: Number(value.width),
        height: Number(value.height),
        sha256: value.sha256 ?? '',
        description: value.description ?? '',
        provenance: {
          license: value.license ?? '',
          sourceRef: value.sourceRef ?? '',
          attestedBy: value.attestedBy ?? '',
          ...(value.creator ? { creator: value.creator } : {}),
          ...(value.licenseId ? { licenseId: value.licenseId } : {}),
        },
      }
    })
  }

  const defsNode = kids.find((n) => tagOf(n) === 'Defs')
  if (defsNode) doc.defs = childrenOf(defsNode).map(parseDef)

  const rootNode = kids.find((n) => tagOf(n) === 'Root')
  if (!rootNode) throw new XmlError('missing <Root> element')
  const root: Group = {
    kind: 'group',
    ...applyBase(attrsOf(rootNode)),
    children: childrenOf(rootNode).map(parseShape),
  }
  doc.root = root

  const consNode = kids.find((n) => tagOf(n) === 'Constraints')
  if (consNode) doc.constraints = childrenOf(consNode).map(parseConstraint)

  return doc
}

function parseDef(node: PoNode): Def {
  const tag = tagOf(node)
  const kind = TAG_DEF[tag]
  if (!kind) throw new XmlError(`unknown def <${tag}>`)
  const at = attrsOf(node)
  switch (kind) {
    case 'linearGradient':
      return { kind, id: at.id ?? '', from: parseVec2(at.from), to: parseVec2(at.to), stops: parseStops(node) }
    case 'radialGradient':
      return { kind, id: at.id ?? '', center: parseVec2(at.center), r: Number(at.r), stops: parseStops(node) }
    case 'conicGradient': {
      const def: Extract<Def, { kind: 'conicGradient' }> = { kind, id: at.id ?? '', center: parseVec2(at.center), stops: parseConicStops(node) }
      if (at.fromAngleDeg != null) def.fromAngleDeg = Number(at.fromAngleDeg)
      if (at.segments != null) def.segments = Number(at.segments)
      return def
    }
    case 'dropShadow':
    case 'innerShadow':
      return { kind, id: at.id ?? '', dx: Number(at.dx), dy: Number(at.dy), blur: Number(at.blur), color: parseColor(at.color) }
    case 'gaussianBlur':
      return { kind, id: at.id ?? '', blur: Number(at.blur) }
    case 'pencilTexture': {
      const def: Extract<Def, { kind: 'pencilTexture' }> = { kind, id: at.id ?? '' }
      if (at.roughnessPx != null) def.roughnessPx = Number(at.roughnessPx)
      if (at.edgePx != null) def.edgePx = Number(at.edgePx)
      if (at.grain != null) def.grain = Number(at.grain)
      if (at.grainPx != null) def.grainPx = Number(at.grainPx)
      if (at.stroke != null) def.stroke = Number(at.stroke)
      if (at.strokePx != null) def.strokePx = Number(at.strokePx)
      if (at.blotch != null) def.blotch = Number(at.blotch)
      if (at.blotchPx != null) def.blotchPx = Number(at.blotchPx)
      if (at.seed != null) def.seed = Number(at.seed)
      return def
    }
    case 'chromaticAberration':
      return { kind, id: at.id ?? '', dx: Number(at.dx), dy: Number(at.dy) }
    case 'bevel': {
      const def: Extract<Def, { kind: 'bevel' }> = { kind, id: at.id ?? '' }
      if (at.widthPx != null) def.widthPx = Number(at.widthPx)
      if (at.intensity != null) def.intensity = Number(at.intensity)
      if (at.lightColor != null) def.lightColor = parseColor(at.lightColor)
      if (at.darkColor != null) def.darkColor = parseColor(at.darkColor)
      if (at.dir != null) def.dir = parseVec2(at.dir)
      return def
    }
    case 'lighting': {
      const def: Extract<Def, { kind: 'lighting' }> = { kind, id: at.id ?? '' }
      if (at.depth != null) def.depth = Number(at.depth)
      if (at.relief != null) def.relief = at.relief as 'dome' | 'noise' | 'flat'
      if (at.reliefPx != null) def.reliefPx = Number(at.reliefPx)
      if (at.lightDeg != null) def.lightDeg = Number(at.lightDeg)
      if (at.elevationDeg != null) def.elevationDeg = Number(at.elevationDeg)
      if (at.lightColor != null) def.lightColor = parseColor(at.lightColor)
      if (at.diffuse != null) def.diffuse = Number(at.diffuse)
      if (at.specular != null) def.specular = Number(at.specular)
      if (at.shininess != null) def.shininess = Number(at.shininess)
      if (at.ambient != null) def.ambient = Number(at.ambient)
      if (at.seed != null) def.seed = Number(at.seed)
      return def
    }
    case 'clipPath':
    case 'mask': {
      const child = childrenOf(node)[0]
      if (!child) throw new XmlError(`<${tag} id="${at.id}"> needs exactly one child shape`)
      return { kind, id: at.id ?? '', shape: parseShape(child) }
    }
    case 'grid': {
      const def: Extract<Def, { kind: 'grid' }> = { kind, id: at.id ?? '' }
      if (at.divisions != null) def.divisions = Number(at.divisions)
      if (at.golden != null) def.golden = at.golden === 'true'
      if (at.extent != null) def.extent = Number(at.extent)
      return def
    }
  }
}
function parseStops(node: PoNode): GradientStop[] {
  return elementChildren(childrenOf(node), 'Stop').map((s) => {
    const a = attrsOf(s)
    const stop: GradientStop = { offset: Number(a.offset), color: parseColor(a.color) }
    if (a.opacity != null) stop.opacity = Number(a.opacity)
    return stop
  })
}
/** Identical to parseStops, but also reads an optional per-stop `angle`. */
function parseConicStops(node: PoNode): (GradientStop & { angle?: number })[] {
  return elementChildren(childrenOf(node), 'Stop').map((s) => {
    const a = attrsOf(s)
    const stop: GradientStop & { angle?: number } = { offset: Number(a.offset), color: parseColor(a.color) }
    if (a.opacity != null) stop.opacity = Number(a.opacity)
    if (a.angle != null) stop.angle = Number(a.angle)
    return stop
  })
}

function parseConstraint(node: PoNode): Constraint {
  const at = attrsOf(node)
  switch (tagOf(node)) {
    case 'CenterOn':
      return { kind: 'centerOn', a: at.a ?? '', b: at.b ?? '' }
    case 'Concentric':
      return { kind: 'concentric', ids: splitIds(at.ids) }
    case 'Align':
      return { kind: 'align', a: at.a ?? '', b: at.b ?? '', edge: (at.edge ?? 'cx') as 'left' | 'right' | 'top' | 'bottom' | 'cx' | 'cy' }
    case 'Distribute':
      return { kind: 'distribute', ids: splitIds(at.ids), axis: (at.axis ?? 'x') as 'x' | 'y' }
    case 'SnapGrid':
      return { kind: 'snapGrid', ids: splitIds(at.ids), grid: at.grid ?? '' }
    case 'GoldenRatio':
      return { kind: 'goldenRatio', a: at.a ?? '', b: at.b ?? '', axis: (at.axis ?? 'r') as 'x' | 'y' | 'r' }
    default:
      throw new XmlError(`unknown constraint <${tagOf(node)}>`)
  }
}
const splitIds = (s: string | undefined): string[] => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean)

function parseShape(node: PoNode): Shape {
  const tag = tagOf(node)
  const design = parseDesign(tag, attrsOf(node))
  if (design) {
    if (!attrsOf(node).id || shapeChildren(node).length) throw new XmlError('A design requires an id and no child shapes')
    return {kind:'group', ...applyBase(attrsOf(node)), design, children:[], animate:parseAnimations(node)}
  }
  const type = sceneryKinds.find((name) => name === tag)
  if (type) {
    const at = attrsOf(node)
    if (at.center != null && at.center.trim().split(/[\s,]+/).length !== 2)
      throw new XmlError('Scenery center needs two coordinates')
    const overrides: SceneryOverride[] = []
    const children: Shape[] = []
    for (const item of shapeChildren(node)) {
      if (tagOf(item) === 'Override') {
        const attrs = attrsOf(item)
        const paint = parsePaint(attrs)
        const transform = parseTransform(attrs)
        if (!paint && !transform) throw new XmlError('Override needs a paint or transform')
        overrides.push({ target: attrs.target ?? '', paint, transform })
      } else children.push(parseShape(item))
    }
    return {
      kind: 'group', ...applyBase(at), animate: parseAnimations(node), children,
      scenery: {
        type, version: Number(at.version ?? 1) as 1, seed: Number(at.seed ?? 1),
        center: parseVec2(at.center), width: Number(at.width), height: Number(at.height),
        density: Number(at.density), spread: Number(at.spread ?? (type === 'PineForest' ? .06 : .55)),
        roughness: Number(at.roughness ?? .65), maxElements: Number(at.maxElements ?? 4096),
        base: at.base ?? '', light: at.light ?? '', shadow: at.shadow ?? '', overrides,
      },
    }
  }
  if (tag === 'TornPaper') {
    const at = attrsOf(node)
    const base = applyBase(at)
    try {
      const lowered = tornPaper({
        center: parseVec2(at.center),
        width: Number(at.width),
        height: Number(at.height),
        ...(at.teethPerEdge != null ? { teethPerEdge: Number(at.teethPerEdge) } : {}),
        ...(at.roughness != null ? { roughness: Number(at.roughness) } : {}),
        ...(at.seed != null ? { seed: Number(at.seed) } : {}),
        ...(at.id ? { id: at.id } : {}),
      })
      return { ...lowered, ...base, points: lowered.points }
    } catch (error) {
      throw new XmlError(`<TornPaper> ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const processKind: ProcessFieldKind | undefined = tag === 'HalftoneField'
    ? 'halftone'
    : tag === 'StippleField'
      ? 'stipple'
      : tag === 'PixelGrid'
        ? 'pixel'
        : undefined
  if (processKind) {
    const at = attrsOf(node)
    const base = applyBase(at)
    const values = at.values == null
      ? undefined
      : at.values.split(/[\s,]+/).filter(Boolean).map(Number)
    try {
      const lowered = processField({
        kind: processKind,
        center: parseVec2(at.center),
        width: Number(at.width),
        height: Number(at.height),
        columns: Number(at.columns),
        rows: Number(at.rows),
        ...(values ? { values } : {}),
        ...(at.tone ? { tone: at.tone as ProcessFieldTone } : {}),
        ...(at.angleDeg != null ? { angleDeg: Number(at.angleDeg) } : {}),
        ...(at.minTone != null ? { minTone: Number(at.minTone) } : {}),
        ...(at.maxTone != null ? { maxTone: Number(at.maxTone) } : {}),
        ...(at.density != null ? { density: Number(at.density) } : {}),
        ...(at.seed != null ? { seed: Number(at.seed) } : {}),
        ...(at.maxDotsPerCell != null ? { maxDotsPerCell: Number(at.maxDotsPerCell) } : {}),
        ...(at.id ? { id: at.id } : {}),
      })
      return { ...lowered, ...base, children: lowered.children }
    } catch (error) {
      throw new XmlError(`<${tag}> ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (tag === 'Shade' || tag === 'GradientMesh') {
    const a = attrsOf(node)
    if (!a.id) throw new XmlError(tag + ' needs an id')
    const common = { kind: 'group' as const, ...applyBase(a), animate: parseAnimations(node) }
    const numbers = (s: string) => s.trim().split(/[ ,]+/).map(Number)
    const optional = (key: string) => a[key] == null ? undefined : Number(a[key])
    if (tag === 'Shade') return { ...common, children: shapeChildren(node).map(parseShape),
      shade: shadePass.parse({ pass: a.pass, space: a.space, reference: optional('reference'), blend: a.blend,
        backdrop: a.backdrop, pivot: a.pivot == null ? undefined : numbers(a.pivot) }) }
    const rows = shapeChildren(node).map(row => {
      if (tagOf(row) !== 'Row') throw new XmlError('GradientMesh expects Row')
      return shapeChildren(row).map(p => {
        if (tagOf(p) !== 'Node' || childrenOf(p).length) throw new XmlError('Row expects Node')
        const { y, slope, color } = attrsOf(p)
        return { y: Number(y), slope: slope == null ? undefined : Number(slope), color }
      })
    })
    return { ...common, children: [], mesh: gradientMesh.parse({ rows, columns: numbers(a.columns ?? ''),
      tolerance: optional('tolerance'), maxStrips: optional('maxStrips'), fallback: a.fallback?.trim().split(/ +/) }) }
  }
  if(tag==='PaintLayer'){
    const at=attrsOf(node)
    return {kind:'group',...applyBase(at),paintLayer:{target:at.target??'',mode:(at.mode??'clip') as 'clip'|'follow'|'surface',
      ...(at.front ? {front:at.front as 'start'|'end'} : {}),...(at.hidden ? {hidden:at.hidden} : {})},
      children:shapeChildren(node).map(parseShape),animate:parseAnimations(node)}
  }
  if (tag === 'InkStroke' || tag === 'DetailBrush') {
    const at = attrsOf(node)
    const base = applyBase(at)
    const commands = shapeChildren(node).map(item => {
      const op = tagOf(item)
      const keys = op === 'C' ? ['c1','c2','to'] : op === 'Q' ? ['c','to'] : ['to']
      for (const key of keys) {
        const pair = attrsOf(item)[key]?.trim().split(/[\s,]+/).map(Number)
        if (pair?.length !== 2 || !pair.every(Number.isFinite)) throw new XmlError('Expected brush coordinate ' + key)
      }
      return parsePathCmd(item)
    })
    const detail = tag === 'DetailBrush'
    const keys = ['angle','variation','density','count','seed']
    const params = Object.fromEntries(keys
      .filter(k=>at[k]!=null).map(k=>[k,Number(at[k])]))
    const brush = detail ? { type:'detail', preset:at.preset, size:Number(at.size), ...params,
      ...(at.region ? {region:at.region} : {}) } : { type:'ink',width:Number(at.width), ...inkOptions(at),
      ...(at.profile!=null ? {profile:at.profile} : {}) }
    return { kind:'path', ...base, commands, ...(at.segments ? { segments: at.segments.trim().split(/\s+/) } : {}), brush: brush as import('../illustration/brush').BrushRecipe,
      paint:{ ...base.paint,fill:parseColor(at.color ?? at.fill ?? '#171638') },animate:parseAnimations(node) }
  }
  const kind = TAG_SHAPE[tag]
  if (!kind) throw new XmlError(`unknown shape <${tag}>`)
  const at = attrsOf(node)
  const base = applyBase(at) as ReturnType<typeof applyBase> & { animate?: Anim[] }
  const animate = parseAnimations(node)
  if (animate) base.animate = animate
  switch (kind) {
    case 'group':
      return { kind, ...base, children: shapeChildren(node).map(parseShape) }
    case 'symmetry': {
      const child = shapeChildren(node)[0]
      if (!child) throw new XmlError('<Symmetry> needs exactly one child shape')
      const sym: Shape = { kind, ...base, symmetry: parseSymmetryOp(at), child: parseShape(child) }
      if (at.includeOriginal === 'false') (sym as { includeOriginal?: boolean }).includeOriginal = false
      return sym
    }
    case 'rect':
      return {
        kind,
        ...base,
        center: parseVec2(at.center),
        width: Number(at.width),
        height: Number(at.height),
        ...(at.rx != null ? { rx: Number(at.rx) } : {}),
      }
    case 'circle':
      return { kind, ...base, center: parseVec2(at.center), r: Number(at.r) }
    case 'ellipse':
      return { kind, ...base, center: parseVec2(at.center), rx: Number(at.rx), ry: Number(at.ry) }
    case 'line':
      return { kind, ...base, a: parseVec2(at.a), b: parseVec2(at.b) }
    case 'polyline':
    case 'polygon':
      return { kind, ...base, points: parsePoints(at.points) }
    case 'limb': {
      const widths = (at.widths ?? '').split(/[\s,]+/).filter(Boolean).map(Number)
      if (!widths.length || widths.some((w) => !(w > 0)))
        throw new XmlError('<Limb> needs widths="…" with one positive width, or one per joint')
      return {
        kind,
        ...base,
        joints: parsePoints(at.joints),
        widths,
        ...(at.smooth != null ? { smooth: at.smooth === 'true' } : {}),
      }
    }
    case 'path':
      return { kind, ...base, commands: shapeChildren(node).map(parsePathCmd),
        ...(at.segments ? { segments: at.segments.trim().split(/\s+/) } : {}),
        ...(at.morphTo!=null?{morphTo:at.morphTo}:{}),...(at.phase!=null?{phase:Number(at.phase)}:{}) }
    case 'rasterFragment': {
      const cropValues = at.crop?.trim().split(/[\s,]+/).map(Number)
      if (cropValues && cropValues.length !== 4) throw new XmlError('<RasterFragment> crop needs exactly four values: x y width height')
      return {
        kind,
        ...base,
        assetId: at.assetId ?? '',
        center: parseVec2(at.center),
        width: Number(at.width),
        height: Number(at.height),
        alt: at.alt ?? '',
        ...(cropValues ? { crop: { x: cropValues[0]!, y: cropValues[1]!, width: cropValues[2]!, height: cropValues[3]! } } : {}),
      }
    }
    case 'boolean':
      return {
        kind,
        ...base,
        op: (at.op ?? 'union') as BooleanOp,
        children: shapeChildren(node).map(parseShape),
        ...(at.flattenTol != null ? { flattenTol: Number(at.flattenTol) } : {}),
      }
    case 'offset': {
      const child = shapeChildren(node)[0]
      if (!child) throw new XmlError('<Offset> needs exactly one child shape')
      return {
        kind,
        ...base,
        by: Number(at.by),
        child: parseShape(child),
        ...(at.join != null ? { join: at.join as 'round' | 'miter' | 'bevel' } : {}),
        ...(at.flattenTol != null ? { flattenTol: Number(at.flattenTol) } : {}),
      }
    }
    case 'extrude': {
      const child = shapeChildren(node)[0]
      if (!child) throw new XmlError('<Extrude> needs exactly one child shape')
      return {
        kind,
        ...base,
        depth: Number(at.depth),
        child: parseShape(child),
        ...(at.angleDeg != null ? { angleDeg: Number(at.angleDeg) } : {}),
        ...(at.flattenTol != null ? { flattenTol: Number(at.flattenTol) } : {}),
      }
    }
    case 'lens':
      return {
        kind,
        ...base,
        center: parseVec2(at.center),
        radius: Number(at.radius),
        magnify: Number(at.magnify),
        children: shapeChildren(node).map(parseShape),
        ...(at.meniscus === 'false' ? { meniscus: false } : {}),
        ...(at.glint === 'false' ? { glint: false } : {}),
        ...(at.vignette != null ? { vignette: Number(at.vignette) } : {}),
        ...(at.preset != null ? { preset: at.preset } : {}),
      }
    case 'text':
      return {
        kind,
        ...base,
        at: parseVec2(at.at),
        content: at.content ?? '',
        fontSize: Number(at.fontSize),
        ...(at.fontFamily != null ? { fontFamily: at.fontFamily } : {}),
        ...(at.fontWeight != null ? { fontWeight: Number(at.fontWeight) } : {}),
        ...(at.anchor != null ? { anchor: at.anchor as 'start' | 'middle' | 'end' } : {}),
        ...(at.case != null ? { case: at.case as TextCase } : {}),
        ...(at.tracking != null ? { tracking: Number(at.tracking) } : {}),
      }
    case 'outlineText': {
      // `font`/`weight` are validated downstream by the zod enum; the codec keeps them as the raw
      // strings (a bad value fails the schema, never silently). kerning defaults true (omit when absent).
      const onPathNode = shapeChildren(node).find((n) => tagOf(n) === 'OnPath')
      const onPath = onPathNode
        ? {
            commands: shapeChildren(onPathNode).map(parsePathCmd),
            ...(attrsOf(onPathNode).startOffset != null ? { startOffset: Number(attrsOf(onPathNode).startOffset) } : {}),
            ...(attrsOf(onPathNode).side != null ? { side: attrsOf(onPathNode).side as 'outside' | 'inside' } : {}),
          }
        : undefined
      const warpNode = shapeChildren(node).find((n) => tagOf(n) === 'Warp')
      const warp: WarpSpec | undefined = warpNode
        ? { style: attrsOf(warpNode).style as WarpSpec['style'], bend: Number(attrsOf(warpNode).bend) }
        : undefined
      return {
        kind,
        ...base,
        at: parseVec2(at.at),
        content: at.content ?? '',
        fontSize: Number(at.fontSize),
        font: at.font as OutlineTextShape['font'],
        ...(at.weight != null ? { weight: at.weight as OutlineTextShape['weight'] } : {}),
        ...(at.anchor != null ? { anchor: at.anchor as 'start' | 'middle' | 'end' } : {}),
        ...(at.tracking != null ? { tracking: Number(at.tracking) } : {}),
        ...(at.kerning === 'false' ? { kerning: false } : {}),
        ...(at.case != null ? { case: at.case as TextCase } : {}),
        ...(at.smallcaps === 'true' ? { smallcaps: true } : {}),
        ...(at.ligatures === 'true' ? { ligatures: true } : {}),
        ...(at.vertical === 'true' ? { vertical: true } : {}),
        ...(at.baselineShift != null ? { baselineShift: Number(at.baselineShift) } : {}),
        ...(at.leading != null ? { leading: Number(at.leading) } : {}),
        ...(onPath ? { onPath } : {}),
        ...(warp ? { warp } : {}),
        ...(at.flattenTol != null ? { flattenTol: Number(at.flattenTol) } : {}),
      }
    }
  }
}
function parsePathCmd(node: PoNode): PathCmd {
  const op = tagOf(node)
  const at = attrsOf(node)
  switch (op) {
    case 'M':
      return { op: 'M', to: parseVec2(at.to) }
    case 'L':
      return { op: 'L', to: parseVec2(at.to) }
    case 'C':
      return { op: 'C', c1: parseVec2(at.c1), c2: parseVec2(at.c2), to: parseVec2(at.to) }
    case 'Q':
      return { op: 'Q', c: parseVec2(at.c), to: parseVec2(at.to) }
    case 'Z':
      return { op: 'Z' }
    default:
      throw new XmlError(`unknown path command <${op}>`)
  }
}

// ─── tiny indented XML writer ────────────────────────────────────────────────────────
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
function attrStr(at: Record<string, string>): string {
  return Object.entries(at)
    .map(([k, v]) => {
      // Study plans are JSON. Single-quoted XML keeps the JSON quotes literal
      // and readable, even for a large scene. Retain parser entity limits.
      if (k === 'recipe') {
        const value = v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;')
        return " recipe='" + value + "'"
      }
      return ` ${k}="${esc(v)}"`
    })
    .join('')
}
class Writer {
  private out: string[] = []
  private depth = 0
  private pad(): string {
    return '  '.repeat(this.depth)
  }
  open(tag: string, at: Record<string, string>): void {
    this.out.push(`${this.pad()}<${tag}${attrStr(at)}>`)
    this.depth++
  }
  close(tag: string): void {
    this.depth--
    this.out.push(`${this.pad()}</${tag}>`)
  }
  leaf(tag: string, at: Record<string, string>): void {
    this.out.push(`${this.pad()}<${tag}${attrStr(at)} />`)
  }
  toString(): string {
    return `${this.out.join('\n')}\n`
  }
}
