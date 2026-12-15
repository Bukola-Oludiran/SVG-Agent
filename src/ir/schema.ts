import { perspectiveSchema } from '../illustration/perspective'
import { shadePass } from '../illustration/shading'
import { gradientMesh } from '../illustration/mesh'
import { designSchema } from '../illustration/design'
import { inkProfile, brushRecipe } from '../illustration/brush'
import { surfaces } from './lighting'
import { sceneryParameters } from './scenery'
import { validateScenery } from '../components/scenery'
// Runtime validation for the authoring IR + the JSON Schema handed to Claude's
// forced tool-call. zod is the single source; the JSON Schema is derived from it,
// so the model's COMPOSE output and our runtime check can never drift apart.

import { z } from 'zod'
import { zodToJsonSchema } from 'zod-to-json-schema'
import type { Document } from './types'
import { WALLPAPER_GROUPS } from '../coords/wallpaper'
import { LENS_PRESET_NAMES } from './lens-presets'
import { FONT_NAMES, FONT_WEIGHTS } from '../type/fonts/manifest'
import { validateGovernedRasterDocument } from '../raster/governed-fragment'

const Vec2 = z.object({ x: z.number(), y: z.number() })

const Color = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hex'), value: z.string() }),
  z.object({
    kind: z.literal('hsl'),
    h: z.number(),
    s: z.number(),
    l: z.number(),
    a: z.number().optional(),
  }),
  z.object({ kind: z.literal('ref'), ref: z.string() }),
  z.object({ kind: z.literal('url'), id: z.string() }),
  z.object({ kind: z.literal('none') }),
])

const Paint = z.object({
  fill: Color.optional(),
  stroke: Color.optional(),
  strokeWidth: z.number().optional(),
  opacity: z.number().optional(),
  fillRule: z.enum(['nonzero', 'evenodd']).optional(),
  strokeDasharray: z.array(z.number()).optional(),
  strokeLinecap: z.enum(['butt', 'round', 'square']).optional(),
  strokeLinejoin: z.enum(['miter', 'round', 'bevel']).optional(),
  vectorEffect: z.enum(['none', 'non-scaling-stroke']).optional(),
  filter: z.array(z.string()).optional(),
})

const Transform = z.object({
  translate: Vec2.optional(),
  rotate: z.number().optional(),
  scale: z.union([z.number(), Vec2]).optional(),
})

// ── Illustration ("Picasso") material/light layer (optional, inert in logo IR) ──
const MaterialPreset = z.enum(['matte-plastic', 'brushed-metal', 'glossy-screen', 'matte-paper', 'rubber', 'glass', ...surfaces])
const Jitter = z.object({
  rotationDeg: z.number().optional(),
  offset: z.number().optional(),
  peelCorner: z.enum(['tl', 'tr', 'bl', 'br']).optional(),
})
const GlobalLight = z.object({
  angleDeg: z.number(),
  intensity: z.number().min(0).max(1).optional(),
  elevation: z.number().min(0).max(90).optional(),
})
const Imperfection = z.object({ seed: z.number() })

const PathCmd = z.discriminatedUnion('op', [
  z.object({ op: z.literal('M'), to: Vec2 }),
  z.object({ op: z.literal('L'), to: Vec2 }),
  z.object({ op: z.literal('C'), c1: Vec2, c2: Vec2, to: Vec2 }),
  z.object({ op: z.literal('Q'), c: Vec2, to: Vec2 }),
  z.object({ op: z.literal('Z') }),
])

const SymmetryOp = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('mirror'),
    axis: z.enum(['vertical', 'horizontal', 'both']),
  }),
  z.object({ op: z.literal('radial'), count: z.number().int().min(1), around: Vec2.optional() }),
  z.object({ op: z.literal('repeat'), count: z.number().int().min(1), step: Vec2 }),
  z.object({ op: z.literal('array'), rows: z.number().int().min(1), cols: z.number().int().min(1), step: Vec2 }),
  z.object({
    op: z.literal('wallpaper'),
    group: z.enum(WALLPAPER_GROUPS as unknown as [string, ...string[]]),
    cell: z.object({ a: Vec2, b: Vec2 }),
    rows: z.number().int().min(1),
    cols: z.number().int().min(1),
  }),
])

const Ease = z.enum(['linear', 'easeIn', 'easeOut', 'easeInOut'])
const animBase = {
  dur: z.number().positive(),
  delay: z.number().min(0).optional(),
  ease: Ease.optional(),
  repeat: z.enum(['once', 'loop']).optional(),
}
const Anim = z.discriminatedUnion('kind', [
  z.object({ ...animBase, kind: z.literal('drawOn') }),
  z.object({ ...animBase, kind: z.literal('fadeIn') }),
  z.object({ ...animBase, kind: z.literal('slideIn'), from: Vec2 }),
  z.object({
    ...animBase,
    kind: z.literal('kineticText'),
    mode: z.enum(['fade', 'slide']),
    perLetterDelay: z.number().min(0),
    from: Vec2.optional(),
  }),
])

const baseFields = {
  id: z.string().optional(),
  transform: Transform.optional(),
  paint: Paint.optional(),
  clip: z.string().optional(),
  mask: z.string().optional(),
  material: MaterialPreset.optional(),
  elevation: z.number().optional(),
  jitter: Jitter.optional(),
  // Construction-frame snapping (lands in BOTH the recursive and flat schemas via
  // baseFields — a flat leaf may reference a flat `grid` Def).
  snap: z.string().optional(),
  snapTo: z.enum(['cell', 'golden', 'both']).optional(),
  // Declarative SMIL entrance/draw-on animations (kinetic typography / stroke draw-on).
  animate: z.array(Anim).optional(),
  // Semantic role: a `wordmark`-tagged node is dropped by the favicon variation. Lands in BOTH the
  // recursive and flat schemas via baseFields (a flat outlineText leaf can be a wordmark).
  role: z.enum(['wordmark', 'mark']).optional(),
}

// Case transform shared by `text` and `outlineText` (applied once via resolve.casedContent).
const TextCaseEnum = z.enum(['upper', 'lower', 'title'])

// Outlined text CORE — self-contained + NON-recursive, so it lives in BOTH the recursive union AND the
// flat weak-model schema (leafSchemas). `font`/`weight` enums derive from the vendored-font manifest so
// the schema can't drift from the IR.
const OutlineTextLeaf = z.object({
  ...baseFields,
  kind: z.literal('outlineText'),
  at: Vec2,
  content: z.string(),
  fontSize: z.number(),
  font: z.enum(FONT_NAMES),
  weight: z.enum(FONT_WEIGHTS).optional(),
  anchor: z.enum(['start', 'middle', 'end']).optional(),
  tracking: z.number().optional(),
  kerning: z.boolean().optional(),
  case: TextCaseEnum.optional(),
  smallcaps: z.boolean().optional(),
  ligatures: z.boolean().optional(),
  vertical: z.boolean().optional(),
  baselineShift: z.number().optional(),
  leading: z.number().positive().optional(),
  flattenTol: z.number().positive().optional(),
})

// Type-on-a-path (S3): the spine is a PathCmd[] (not a nested Shape, so still non-recursive), but it is
// an ADVANCED feature kept OUT of the flat weak-model schema — the full `OutlineText` (with onPath) goes
// only in the recursive Shape union; `OutlineTextLeaf` (no onPath) is what weak models get.
const OnPath = z.object({ commands: z.array(PathCmd).min(2), startOffset: z.number().optional(), side: z.enum(['outside', 'inside']).optional() })
// Envelope warp (S4): a per-vertex deformation of the whole outline. Like onPath, an ADVANCED feature
// kept OUT of the flat weak-model schema — only the recursive `OutlineText` carries it.
// bend is bounded in the schema (like intensity/elevation) so an out-of-range value fails LOUD at
// validation rather than being silently clamped. `clampBend` in the glyph engine stays as defense in
// depth for direct (non-validated) engine callers.
const Warp = z.object({ style: z.enum(['arc', 'bulge', 'flag', 'rise']), bend: z.number().min(-1).max(1) })
const OutlineText = OutlineTextLeaf.extend({ onPath: OnPath.optional(), warp: Warp.optional() })

const RasterFragment = z.object({
  ...baseFields,
  kind: z.literal('rasterFragment'),
  assetId: z.string(),
  center: Vec2,
  width: z.number().positive(),
  height: z.number().positive(),
  crop: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().positive().max(1),
    height: z.number().positive().max(1),
  }).refine((crop) => crop.x + crop.width <= 1 && crop.y + crop.height <= 1, 'crop must remain inside source bounds').optional(),
  alt: z.string().min(1).max(240),
})

const GovernedRasterAsset = z.object({
  id: z.string(),
  mediaType: z.literal('image/png'),
  dataBase64: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  description: z.string().min(1),
  provenance: z.object({
    license: z.enum(['owned', 'cc0', 'licensed']),
    sourceRef: z.string().min(1),
    attestedBy: z.string().min(1),
    creator: z.string().optional(),
    licenseId: z.string().optional(),
  }),
})

const Scenery = sceneryParameters.extend({
  overrides: z.array(z.object({
    target: z.string().min(1),
    paint: Paint.optional(),
    transform: Transform.optional(),
  }).strict()).max(4096),
})

// Recursive Shape union (group/symmetry contain shapes).
export const Shape: z.ZodType<unknown> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({ ...baseFields, kind: z.literal('group'), children: z.array(Shape), scenery: Scenery.optional(), design: designSchema.optional(), shade: shadePass.optional(), mesh: gradientMesh.optional(), paintLayer: z.object({target:z.string().min(1),mode:z.enum(["clip","follow","surface"]),front:z.enum(["start","end"]).optional(),hidden:z.string().optional()}).strict().optional() }),
    z.object({
      ...baseFields,
      kind: z.literal('symmetry'),
      symmetry: SymmetryOp,
      child: Shape,
      includeOriginal: z.boolean().optional(),
    }),
    z.object({ ...baseFields, kind: z.literal('rect'), center: Vec2, width: z.number(), height: z.number(), rx: z.number().optional() }),
    z.object({ ...baseFields, kind: z.literal('circle'), center: Vec2, r: z.number() }),
    z.object({ ...baseFields, kind: z.literal('ellipse'), center: Vec2, rx: z.number(), ry: z.number() }),
    z.object({ ...baseFields, kind: z.literal('line'), a: Vec2, b: Vec2 }),
    z.object({ ...baseFields, kind: z.literal('polyline'), points: z.array(Vec2) }),
    z.object({ ...baseFields, kind: z.literal('polygon'), points: z.array(Vec2) }),
    z.object({ ...baseFields, kind: z.literal('path'), commands: z.array(PathCmd), brush: brushRecipe.optional(), segments: z.array(z.string().regex(/^[a-zA-Z][\w-]{0,63}$/)).max(4096).optional(), morphTo:z.string().min(1).optional(), phase:z.number().finite().min(0).max(1).optional() }),
    RasterFragment,
    z.object({
      ...baseFields,
      kind: z.literal('text'),
      at: Vec2,
      content: z.string(),
      fontSize: z.number(),
      fontFamily: z.string().optional(),
      fontWeight: z.number().optional(),
      anchor: z.enum(['start', 'middle', 'end']).optional(),
      case: TextCaseEnum.optional(),
      tracking: z.number().optional(),
    }),
    // Outlined text (the Sanji wordmark engine) — a construction leaf; non-recursive so it ALSO lives
    // in leafSchemas below (weak models can request outlining). Lowered to one evenodd glyph `path`.
    OutlineText,
    // Boolean construction — recursive-only (mirrors clipPath/mask): the flat
    // weak-model schema omits recursive features; the full DocumentSchema still
    // validates every resolved result.
    z.object({
      ...baseFields,
      kind: z.literal('boolean'),
      op: z.enum(['union', 'intersect', 'subtract', 'exclude']),
      children: z.array(Shape).min(2),
      flattenTol: z.number().positive().optional(),
    }),
    // Limb construction — recursive-only (same rationale as boolean above).
    z.object({
      ...baseFields,
      kind: z.literal('limb'),
      joints: z.array(Vec2).min(2),
      widths: z.array(z.number().positive()).min(1),
      smooth: z.boolean().optional(),
    }),
    // Offset construction — recursive-only (same rationale as boolean above).
    z.object({
      ...baseFields,
      kind: z.literal('offset'),
      by: z.number(),
      join: z.enum(['round', 'miter', 'bevel']).optional(),
      child: Shape,
      flattenTol: z.number().positive().optional(),
    }),
    // Extrude construction (2.5D) — recursive-only (same rationale as boolean above).
    z.object({
      ...baseFields,
      kind: z.literal('extrude'),
      child: Shape,
      depth: z.number(),
      angleDeg: z.number().optional(),
      flattenTol: z.number().positive().optional(),
    }),
    // Lens / loupe (P2) — recursive-only (same rationale as boolean above): magnifies its children
    // inside a disc. Lowered (applyConstruction) to a clipped, magnify-scaled group + meniscus + glint.
    z.object({
      ...baseFields,
      kind: z.literal('lens'),
      center: Vec2,
      radius: z.number(),
      magnify: z.number(),
      children: z.array(Shape),
      meniscus: z.boolean().optional(),
      glint: z.boolean().optional(),
      vignette: z.number().optional(),
      preset: z.enum(LENS_PRESET_NAMES).optional(),
    }),
  ]),
)

const GradientStop = z.object({ offset: z.number(), color: Color, opacity: z.number().optional() })
// A conic stop carries an optional `angle` for per-stop angular placement.
const ConicStop = z.object({ offset: z.number(), color: Color, opacity: z.number().optional(), angle: z.number().optional() })

// Gradient/shadow defs are non-recursive — safe for both the full and flat schemas.
const gradientShadowDefs = [
  z.object({ kind: z.literal('linearGradient'), id: z.string(), from: Vec2, to: Vec2, stops: z.array(GradientStop) }),
  z.object({ kind: z.literal('radialGradient'), id: z.string(), center: Vec2, r: z.number(), stops: z.array(GradientStop) }),
  z.object({ kind: z.literal('conicGradient'), id: z.string(), center: Vec2, fromAngleDeg: z.number().optional(), segments: z.number().optional(), stops: z.array(ConicStop) }),
  z.object({ kind: z.literal('dropShadow'), id: z.string(), dx: z.number(), dy: z.number(), blur: z.number(), color: Color }),
  z.object({ kind: z.literal('innerShadow'), id: z.string(), dx: z.number(), dy: z.number(), blur: z.number(), color: Color }),
  // P5 lens-filter Defs (DoF blur + uniform chromatic aberration) — non-recursive, safe for both schemas.
  // `.finite()` rejects ±Infinity (zod's bare z.number() admits it) so it can't reach the SVG as
  // stdDeviation="Infinity"/dx="Infinity" — matching the finite-guarded Scopper twin (lensFilter bokeh/chroma).
  z.object({ kind: z.literal('gaussianBlur'), id: z.string(), blur: z.number().finite().min(0) }),
  // Colored-pencil texture (edge waver + coarse blotch + directional strokes + fine tooth). px sizes
  // finite/positive; strengths clamped 0..1.
  z.object({
    kind: z.literal('pencilTexture'),
    id: z.string(),
    roughnessPx: z.number().finite().min(0).optional(),
    edgePx: z.number().finite().positive().optional(),
    grain: z.number().finite().min(0).max(1).optional(),
    grainPx: z.number().finite().positive().optional(),
    stroke: z.number().finite().min(0).max(1).optional(),
    strokePx: z.number().finite().positive().optional(),
    blotch: z.number().finite().min(0).max(1).optional(),
    blotchPx: z.number().finite().positive().optional(),
    seed: z.number().finite().optional(),
  }),
  z.object({ kind: z.literal('chromaticAberration'), id: z.string(), dx: z.number().finite(), dy: z.number().finite() }),
  z.object({ kind: z.literal('bevel'), id: z.string(), widthPx: z.number().optional(), intensity: z.number().optional(), lightColor: Color.optional(), darkColor: Color.optional(), dir: Vec2.optional() }),
  // Relightable bump-map shading (height field from alpha → directional lamp → multiply over fill).
  // px sizes finite (heightPx ≥0, reliefPx >0); strengths ≥0; elevation 0..90; ambient 0..1.
  z.object({
    kind: z.literal('lighting'),
    id: z.string(),
    depth: z.number().finite().min(0).optional(),
    relief: z.enum(['dome', 'noise', 'flat']).optional(),
    reliefPx: z.number().finite().positive().optional(),
    lightDeg: z.number().finite().optional(),
    elevationDeg: z.number().finite().min(0).max(90).optional(),
    lightColor: Color.optional(),
    diffuse: z.number().finite().min(0).optional(),
    specular: z.number().finite().min(0).optional(),
    shininess: z.number().finite().positive().optional(),
    ambient: z.number().finite().min(0).max(1).optional(),
    seed: z.number().finite().optional(),
  }),
  // A construction frame the agent snaps to — non-recursive scalars, so it is safe
  // for BOTH the full Def union and the flat DefFlat (a flat leaf can snap to it).
  z.object({ kind: z.literal('grid'), id: z.string(), divisions: z.number().int().min(1).optional(), golden: z.boolean().optional(), extent: z.number().positive().optional() }),
] as const

// clipPath/mask reference a Shape authored in the same normalized space, so they are
// recursive — they live ONLY in the full DocumentSchema, never the flat weak-model one.
const Def = z.discriminatedUnion('kind', [
  ...gradientShadowDefs,
  z.object({ kind: z.literal('clipPath'), id: z.string(), shape: Shape }),
  z.object({ kind: z.literal('mask'), id: z.string(), shape: Shape }),
])
const DefFlat = z.discriminatedUnion('kind', [...gradientShadowDefs])

const Constraint = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('centerOn'), a: z.string(), b: z.string() }),
  z.object({ kind: z.literal('concentric'), ids: z.array(z.string()) }),
  z.object({ kind: z.literal('align'), a: z.string(), b: z.string(), edge: z.enum(['left', 'right', 'top', 'bottom', 'cx', 'cy']) }),
  z.object({ kind: z.literal('distribute'), ids: z.array(z.string()), axis: z.enum(['x', 'y']) }),
  z.object({ kind: z.literal('snapGrid'), ids: z.array(z.string()), grid: z.string() }),
  z.object({ kind: z.literal('goldenRatio'), a: z.string(), b: z.string(), axis: z.enum(['x', 'y', 'r']) }),
])

const GroupSchema = z.object({
  ...baseFields,
  kind: z.literal('group'),
  children: z.array(Shape),
})

export const DocumentSchema = z.object({
  perspective: perspectiveSchema.optional(),
  brushes: z.array(inkProfile).max(128).optional(),
  size: z.number().int().positive(),
  background: Color.optional(),
  palette: z.record(z.string(), Color).optional(),
  defs: z.array(Def).optional(),
  rasterAssets: z.array(GovernedRasterAsset).optional(),
  root: GroupSchema,
  constraints: z.array(Constraint).optional(),
  fit: z.object({ margin: z.number() }).optional(),
  globalLight: GlobalLight.optional(),
  imperfection: Imperfection.optional(),
})

// ── Flat (non-recursive) IR schema for OpenAI-compatible function-calling ──────────
// The recursive Shape ($ref to itself) makes models like NVIDIA/minimax return prose
// instead of a tool call. This depth-capped, fully-inlined variant removes the self-
// reference while still covering logos: root → (leaf | group-of-leaves | symmetry of a
// leaf-or-motif-group). The full recursive DocumentSchema still VALIDATES the result, so
// nothing downstream changes — this is only the tool's input schema.
const leafSchemas = [
  z.object({ ...baseFields, kind: z.literal('rect'), center: Vec2, width: z.number(), height: z.number(), rx: z.number().optional() }),
  z.object({ ...baseFields, kind: z.literal('circle'), center: Vec2, r: z.number() }),
  z.object({ ...baseFields, kind: z.literal('ellipse'), center: Vec2, rx: z.number(), ry: z.number() }),
  z.object({ ...baseFields, kind: z.literal('line'), a: Vec2, b: Vec2 }),
  z.object({ ...baseFields, kind: z.literal('polyline'), points: z.array(Vec2) }),
  z.object({ ...baseFields, kind: z.literal('polygon'), points: z.array(Vec2) }),
  z.object({ ...baseFields, kind: z.literal('path'), commands: z.array(PathCmd), brush: brushRecipe.optional() }),
  z.object({ ...baseFields, kind: z.literal('text'), at: Vec2, content: z.string(), fontSize: z.number(), fontFamily: z.string().optional(), fontWeight: z.number().optional(), anchor: z.enum(['start', 'middle', 'end']).optional(), case: TextCaseEnum.optional(), tracking: z.number().optional() }),
  OutlineTextLeaf,
] as const

const GroupOfLeaves = z.object({ ...baseFields, kind: z.literal('group'), children: z.array(z.discriminatedUnion('kind', [...leafSchemas])) })
const SymmetryFlat = z.object({
  ...baseFields,
  kind: z.literal('symmetry'),
  symmetry: SymmetryOp,
  child: z.discriminatedUnion('kind', [...leafSchemas, GroupOfLeaves]),
  includeOriginal: z.boolean().optional(),
})
const FlatChild = z.discriminatedUnion('kind', [...leafSchemas, GroupOfLeaves, SymmetryFlat])
const FlatRoot = z.object({ ...baseFields, kind: z.literal('group'), children: z.array(FlatChild) })

export const DocumentFlatSchema = z.object({
  size: z.number().int().positive(),
  background: Color.optional(),
  palette: z.record(z.string(), Color).optional(),
  defs: z.array(DefFlat).optional(),
  root: FlatRoot,
  constraints: z.array(Constraint).optional(),
  globalLight: GlobalLight.optional(),
  imperfection: Imperfection.optional(),
})

/**
 * Non-recursive IR JSON Schema for recursion-averse function-calling. Uses $refStrategy:'seen'
 * to factor repeated sub-schemas into NON-recursive $defs (~7KB vs ~105KB fully inlined) — the
 * 105KB inlined form overflows some models' function-calling (Kimi drops the stream). The client
 * unwraps the root $ref; nested non-recursive $refs are fine for both minimax and Kimi.
 */
export function documentFlatJsonSchema(): Record<string, unknown> {
  return zodToJsonSchema(DocumentFlatSchema, { $refStrategy: 'seen' }) as Record<string, unknown>
}

export interface ValidationResult {
  ok: boolean
  doc?: Document
  error?: string
}

export function validateDocument(data: unknown): ValidationResult {
  const parsed = DocumentSchema.safeParse(data)
  if (parsed.success) {
    // The schema mirrors types.ts; cast through unknown to the canonical type.
    const doc = parsed.data as unknown as Document
    try {
      validateGovernedRasterDocument(doc)
    } catch (error) {
      return { ok: false, error: `rasterAssets: ${error instanceof Error ? error.message : String(error)}` }
    }
    try {
      validateScenery(doc)
    } catch (error) {
      return { ok: false, error: String(error) }
    }
    return { ok: true, doc }
  }
  return { ok: false, error: formatZodError(parsed.error) }
}

function formatZodError(err: z.ZodError): string {
  return err.issues
    .map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`)
    .slice(0, 20)
    .join('; ')
}

/** JSON Schema for the IR, for use as a Claude tool's `input_schema`. */
export function documentJsonSchema(): Record<string, unknown> {
  return zodToJsonSchema(DocumentSchema, {
    name: 'SvgDocument',
    $refStrategy: 'root',
  }) as Record<string, unknown>
}
