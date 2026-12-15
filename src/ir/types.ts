// The authoring IR — a typed scene graph in normalized (center-origin, y-up)
// coordinates. This is the canonical, editable artifact the LLM emits and the
// critic patches. A deterministic resolver (compile/resolve.ts) expands symmetry
// generators, resolves constraints, and converts to pixel-space SVG.
//
// Design rules that move geometry OFF the LLM:
//  - all coordinates are normalized & center-origin (so "center" = (0,0))
//  - shapes are positioned by their CENTER, not a top-left corner
//  - symmetry is a declarative generator, never hand-mirrored points
//  - paths use structured commands, never raw `d` strings

import type { Vec2 } from '../coords/space'
import type { WallpaperGroup, Cell } from '../coords/wallpaper'
import type { FontName, FontWeight } from '../type/fonts/manifest'

export type { Vec2 } from '../coords/space'

// ---- Color & paint -------------------------------------------------------

export type Color =
  | { kind: 'hex'; value: string } // "#1f2937"
  | { kind: 'hsl'; h: number; s: number; l: number; a?: number }
  | { kind: 'ref'; ref: string } // palette key
  | { kind: 'url'; id: string } // gradient / def reference
  | { kind: 'none' }

export interface Paint {
  fill?: Color
  stroke?: Color
  strokeWidth?: number // normalized length
  opacity?: number // 0..1
  /** Fill winding rule. `evenodd` lets one path with an inner subpath punch a hole. */
  fillRule?: 'nonzero' | 'evenodd'
  /** Dash pattern in NORMALIZED lengths (same space as strokeWidth): on,off,on,off… A single
   * value [n] means dash = gap = n. Absent / [] = a solid stroke. (A `drawOn` animation on the same
   * shape overrides this — they use different unit systems and can't coexist.) */
  strokeDasharray?: number[]
  /** End-cap of open strokes (and of each dash). Default 'butt'. 'round' makes dots from a [n] dash. */
  strokeLinecap?: 'butt' | 'round' | 'square'
  /** How stroke segments meet at corners. Default 'miter'. */
  strokeLinejoin?: 'miter' | 'round' | 'bevel'
  /** 'non-scaling-stroke' draws the stroke at a constant DEVICE width, ignoring the outer fit/size
   * scale — so its width (and dash) are then in px, NOT normalized units. */
  vectorEffect?: 'none' | 'non-scaling-stroke'
  /** Ordered list of Def ids to apply as filters (e.g. dropShadow/innerShadow). */
  filter?: string[]
}

// ---- Transform (structured, never a raw matrix) --------------------------

export interface Transform {
  translate?: Vec2 // normalized
  rotate?: number // degrees, CCW (y-up)
  scale?: number | Vec2
}

// ---- Path commands (normalized, y-up) ------------------------------------

export type PathCmd =
  | { op: 'M'; to: Vec2 }
  | { op: 'L'; to: Vec2 }
  | { op: 'C'; c1: Vec2; c2: Vec2; to: Vec2 }
  | { op: 'Q'; c: Vec2; to: Vec2 }
  | { op: 'Z' }

// ---- Shapes --------------------------------------------------------------

// ---- Illustration ("Picasso") material/light layer -----------------------
// Declarative skeuomorphic hints. The deterministic resolver derives every
// gradient stop, bevel direction, shadow offset and seeded jitter from these —
// the model never authors filter primitives or pixels. All fields are optional
// and inert in logo IR (every resolver pass is a no-op when unset).

export type MaterialPreset =
  | import('./lighting').Surface
  | 'matte-plastic'
  | 'brushed-metal'
  | 'glossy-screen'
  | 'matte-paper'
  | 'rubber'
  | 'glass'

/** One scene light. `angleDeg` is y-up CCW (0=+x, 90=straight up). */
export interface GlobalLight {
  angleDeg: number
  intensity?: number // 0..1, default 1
  elevation?: number // 0..90 surface tilt, default 45
}

/** Seeded per-shape imperfection hints (handmade feel). */
export interface Jitter {
  rotationDeg?: number
  offset?: number
  peelCorner?: 'tl' | 'tr' | 'bl' | 'br'
}

export interface Base {
  id?: string
  transform?: Transform
  paint?: Paint
  /** Ref a `clipPath` Def id — restricts rendering to that region. */
  clip?: string
  /** Ref a `mask` Def id — luminance-masks rendering (white keeps, black cuts). */
  mask?: string
  /** Skeuomorphic material preset; the resolver derives its gradients/bevel/shadow. */
  material?: MaterialPreset
  /** Shadow-size hint; 0 = flush. */
  elevation?: number
  /** Seeded jitter for a handmade feel. */
  jitter?: Jitter
  /** Ref a `grid` Def id — snaps this shape's center to that construction frame. */
  snap?: string
  /** What to snap to within the referenced grid. Default 'cell'. */
  snapTo?: 'cell' | 'golden' | 'both'
  /** Declarative entrance/draw-on animations (emitted as SMIL <animate>). The element's BASE
   * attributes encode the RESTING (final) state so the static resvg raster is a correct poster
   * frame; the <animate> elements play the intro in a browser. Absent ⇒ a static, byte-identical SVG. */
  animate?: Anim[]
  /** Semantic role for mechanical variations. `wordmark`-tagged nodes (e.g. an outlined wordmark) are
   * dropped by the favicon variation so the icon-only mark reads at tiny sizes. Absent ⇒ kept. */
  role?: 'wordmark' | 'mark'
}

// ---- Animation (kinetic typography / stroke draw-on) ---------------------
// SMIL is emitted because the SVG itself is the editable artifact (the bench thesis: art as code).
// resvg has no SMIL/CSS-animation support, so it renders the resting state (poster); browsers play.
export type Ease = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut'

interface AnimBase {
  /** Seconds. */
  dur: number
  /** Start offset in seconds; default 0. */
  delay?: number
  ease?: Ease
  /** 'once' freezes at the resting state (default); 'loop' repeats indefinitely. */
  repeat?: 'once' | 'loop'
}
/** Stroke draw-on: the path's stroke draws itself in (pathLength-normalized dashoffset 1→0).
 * Requires the shape to have a stroke; warns otherwise. */
export interface DrawOnAnim extends AnimBase {
  kind: 'drawOn'
}
/** Opacity 0→1 entrance. */
export interface FadeInAnim extends AnimBase {
  kind: 'fadeIn'
}
/** Translate-from entrance (composes with any existing transform via additive SMIL). */
export interface SlideInAnim extends AnimBase {
  kind: 'slideIn'
  /** Normalized offset the element slides FROM (resting position is its authored place). */
  from: Vec2
}
/** Kinetic typography: split a <text>'s glyphs into per-letter <tspan>s and stagger their
 * entrance. Only valid on a `text` shape. */
export interface KineticTextAnim extends AnimBase {
  kind: 'kineticText'
  /** Per-letter reveal: 'fade' or 'slide'. */
  mode: 'fade' | 'slide'
  /** Seconds added to each successive letter's begin time. */
  perLetterDelay: number
  /** For mode:'slide', the per-letter slide-from offset (normalized). Default { x:0, y:-0.06 }. */
  from?: Vec2
}
export type Anim = DrawOnAnim | FadeInAnim | SlideInAnim | KineticTextAnim

export interface Group extends Base {
  shade?: import('../illustration/shading').ShadePass
  mesh?: import('../illustration/mesh').GradientMesh
  paintLayer?: {target:string; mode:'clip'|'follow'|'surface'; front?:'start'|'end'; hidden?:string}
  /** Generated rig groups use document-space offsets in the player. */
  documentUnits?: boolean
  design?: import('../illustration/design').Design
  /** A live recipe stores only detached instances in children. */
  scenery?: import('./scenery').SceneryRecipe
  kind: 'group'
  children: Shape[]
}

export type SymmetryOp =
  | { op: 'mirror'; axis: 'vertical' | 'horizontal' | 'both' }
  | { op: 'radial'; count: number; around?: Vec2 }
  | { op: 'repeat'; count: number; step: Vec2 }
  | { op: 'array'; rows: number; cols: number; step: Vec2 }
  // One of the 17 plane wallpaper groups: the motif is tiled by the group's unit-cell isometries ×
  // an rows×cols translation lattice over the two basis vectors `cell.a`/`cell.b`.
  | { op: 'wallpaper'; group: WallpaperGroup; cell: Cell; rows: number; cols: number }

/** Generative symmetry: draw `child` once; the resolver instantiates exact copies. */
export interface SymmetryNode extends Base {
  kind: 'symmetry'
  symmetry: SymmetryOp
  child: Shape
  /** Include the original/un-transformed instance. Default true. */
  includeOriginal?: boolean
}

export interface RectShape extends Base {
  kind: 'rect'
  center: Vec2
  width: number
  height: number
  rx?: number // corner radius, normalized
}
export interface CircleShape extends Base {
  kind: 'circle'
  center: Vec2
  r: number
}
export interface EllipseShape extends Base {
  kind: 'ellipse'
  center: Vec2
  rx: number
  ry: number
}
export interface LineShape extends Base {
  kind: 'line'
  a: Vec2
  b: Vec2
}
export interface PolylineShape extends Base {
  kind: 'polyline'
  points: Vec2[]
}
export interface PolygonShape extends Base {
  kind: 'polygon'
  points: Vec2[]
}
export interface PathShape extends Base {
  /** Stable local IDs, one per authored command, including M and Z. */
  segments?: string[]
  morphTo?: string
  phase?: number
  brush?: import('../illustration/brush').BrushRecipe
  /** Compiler-only flag for fine pressure contours. */
  brushOutline?: boolean
  /** Keep small generated mesh bands distinct during SVG emission. */
  meshBand?: boolean
  kind: 'path'
  commands: PathCmd[]
  /** Set only when a `limb` lowers to this path: its joints, emitted as `data-joints` so a rig
   * can place bones along them. Never authored directly and not part of the XML codec. */
  joints?: Vec2[]
}
/** A filled tube through joints (hip → knee → ankle): per-joint widths ease between joints, round
 * caps at both ends. A construction kind: it lowers to one path whose joints stay addressable. */
export interface LimbShape extends Base {
  kind: 'limb'
  joints: Vec2[]
  /** One width for the whole limb, or one per joint. */
  widths: number[]
  /** Smooth curve through the joints (default true) or straight segments. */
  smooth?: boolean
}

export type RasterAssetLicense = 'owned' | 'cc0' | 'licensed'

export interface RasterAssetProvenance {
  license: RasterAssetLicense
  /** Durable metadata/reference only; the compiler never fetches it. */
  sourceRef: string
  attestedBy: string
  creator?: string
  /** Required for `licensed`; optional for owned/CC0. */
  licenseId?: string
}

/** An accepted, self-contained PNG asset. Dimensions and digest are verified from decoded bytes. */
export interface GovernedRasterAsset {
  id: string
  mediaType: 'image/png'
  dataBase64: string
  width: number
  height: number
  sha256: string
  description: string
  provenance: RasterAssetProvenance
}

export interface RasterCrop {
  /** Fractional source-space crop, all in 0..1. */
  x: number
  y: number
  width: number
  height: number
}

/** A governed raster slot. `assetId` must resolve to a validated Document.rasterAssets entry. */
export interface RasterFragmentShape extends Base {
  kind: 'rasterFragment'
  assetId: string
  center: Vec2
  width: number
  height: number
  crop?: RasterCrop
  alt: string
}

// ---- Geometric construction (boolean / offset) ---------------------------
// Recursive feature shapes: declarative construction the resolver LOWERS to a
// single `kind:'path'` (the `applyConstruction` pass) before any later pass. They
// `extends Base` so the boolean/offset RESULT carries its own paint/transform/id;
// operand children contribute geometry only (their individual paint is ignored).

export type BooleanOp = 'union' | 'intersect' | 'subtract' | 'exclude'
export interface BooleanShape extends Base {
  kind: 'boolean'
  op: BooleanOp
  /** ≥2 operands. subtract/exclude: children[0] is the base; the rest are cut from it. */
  children: Shape[]
  /** Curve flatten tolerance (normalized); default FLATTEN_TOL. */
  flattenTol?: number
}
export interface OffsetShape extends Base {
  kind: 'offset'
  /** + outset, − inset; normalized distance. */
  by: number
  /** Convex-corner join style; default 'round'. */
  join?: 'round' | 'miter' | 'bevel'
  /** Single child whose lowered outline is grown/shrunk. */
  child: Shape
  /** Curve flatten tolerance (normalized); default FLATTEN_TOL. */
  flattenTol?: number
}
// 2.5D fake-isometric extrusion: sweep a flat shape into a faux-3D block. Lowers
// (in applyConstruction) to a GROUP of plain paths — a dark base band, per-edge
// light-shaded side walls, and the top face — so resvg renders it with no filter.
// Face shading is derived from doc.globalLight + the OKLCH color helpers.
export interface ExtrudeShape extends Base {
  kind: 'extrude'
  /** The flat face to extrude; lowered to its silhouette, then swept by `depth`. */
  child: Shape
  /** Extrusion distance (normalized). 0 ⇒ a flat face (no walls); keep ≲0.4 for a readable block. */
  depth: number
  /** 2.5D projection azimuth, y-up CCW degrees; default 315 (body trails screen down-right). */
  angleDeg?: number
  /** Curve flatten tolerance (normalized); default FLATTEN_TOL. */
  flattenTol?: number
}
// A case transform applied to a run's CONTENT at one shared point (resolve.casedContent), so the live
// `<text>` draft and the lowered outline never disagree. `title` = capitalize each whitespace-delimited
// word. (Small caps is a separate two-size feature — `OutlineTextShape.smallcaps` — since it varies the
// glyph SIZE per letter, not the codepoint.)
export type TextCase = 'upper' | 'lower' | 'title'

// Envelope warp (S4) — a deterministic per-vertex deformation of the WHOLE lowered wordmark (applied
// after the union heal, so letters bend as one piece of geometry, not rigidly per-glyph like onPath):
//   arc   — bend the baseline onto a circular arc (banner / rainbow text; bend>0 arches ∩, <0 smiles ∪)
//   bulge — vertical fish-eye: glyph height scales up (bend>0) / down (<0) toward the run's center
//   flag  — a sinusoidal wave runs along the baseline
//   rise  — a linear shear that tilts the baseline up toward one end
export type WarpStyle = 'arc' | 'bulge' | 'flag' | 'rise'
/** Envelope warp. `bend` ∈ [−1,1] (clamped) is the intensity; 0 / absent is identity (byte-identical). */
export interface WarpSpec {
  style: WarpStyle
  bend: number
}

export interface TextShape extends Base {
  kind: 'text'
  at: Vec2
  content: string
  fontSize: number // normalized length
  fontFamily?: string
  fontWeight?: number
  anchor?: 'start' | 'middle' | 'end'
  /** Case transform applied to `content` (shared with outlineText via casedContent). */
  case?: TextCase
  /** Uniform letter-spacing → SVG `letter-spacing` (normalized units), so the draft previews the
   *  spacing the outline already applies geometrically. */
  tracking?: number
}

// ---- Outlined text — "type IS geometry" (the Sanji wordmark engine) -------
// Unlike `text` (a font-DEPENDENT live <text> draft, byte-identical for every existing doc), this
// is a CONSTRUCTION kind: applyConstruction lowers it to ONE evenodd `path` of real glyph outlines
// via the deterministic glyph engine (type/glyphs.ts), so it COMPOSES with boolean/offset/extrude/
// symmetry/materials through the same ring pipeline as every other construction shape. Self-contained
// (carries its own content/font/size — not a {child:text} wrapper) so its flat core is weak-model-
// schema friendly. `font` is a CLOSED vendored-registry key, never a free CSS string — determinism
// rests on fixed font bytes + pinned opentype options. Coordinates ride the single outer npMatrix
// y-flip (raw glyph commands are y-UP); it does NOT get the live-<text> per-node counterflip.
export interface OutlineTextShape extends Base {
  kind: 'outlineText'
  at: Vec2
  content: string
  fontSize: number // normalized em height
  font: FontName // closed vendored-font key
  weight?: FontWeight // default 'regular'
  anchor?: 'start' | 'middle' | 'end'
  /** Uniform extra advance between glyphs (normalized letter-spacing). */
  tracking?: number
  /** Apply the font's kerning pairs to the advance. Default true. */
  kerning?: boolean
  /** Case transform applied to `content` BEFORE outlining (shared with `text` via casedContent), so a
   *  draft `<text>` and this outline cut the same letters. */
  case?: TextCase
  /** Render cased lowercase letters as smaller uppercase glyphs (small caps). Pairs naturally with NO
   *  `case` (it does the upcasing itself); use it for refined lockups. Default false. */
  smallcaps?: boolean
  /** Apply the font's standard OpenType ligatures (GSUB 'liga', e.g. serif "fi"/"ffl"). Opt-in; a no-op
   *  for a font without a 'liga' table (grotesk/mono in the vendored set). Default false. */
  ligatures?: boolean
  /** Stack the glyphs as a VERTICAL column (top→bottom) — a vertical lockup/spine. `anchor` aligns the
   *  column vertically (start=top, middle=center, end=bottom). Ignored under `onPath`. Default false. */
  vertical?: boolean
  /** Vertical baseline offset (normalized, +up). Straight: lifts the whole run; on a path: lifts each
   *  glyph PERPENDICULAR to the spine (raise the badge text off the ring). Default 0. */
  baselineShift?: number
  /** Line height (normalized) for MULTI-LINE content (split on '\n'). Straight baseline only — on a path
   *  newlines collapse to spaces. Unset on multi-line content ⇒ a default 1.2 × fontSize. */
  leading?: number
  /** Type-on-a-path (S3): ride a spine curve instead of a straight baseline. Each glyph is placed at
   *  its arc-length along `commands` (normalized, y-up, same space as `at`) and rotated to the tangent;
   *  `startOffset` shifts the run's anchor along the arc-length. Glyphs past a spine end are dropped +
   *  warned. Recursive-only in the schema (the flat weak-model outlineText core omits it).
   *  `side:'inside'` flips the run to the spine's other side (reading order preserved) so a label on the
   *  bottom arc of a ring reads upright — the badge-bottom case. Default `'outside'` (byte-identical). */
  onPath?: { commands: PathCmd[]; startOffset?: number; side?: 'outside' | 'inside' }
  /** Envelope warp (S4): a per-vertex deformation of the whole lowered outline (arc/bulge/flag/rise).
   *  Unlike onPath (rigid per-glyph placement on a curve), warp bends the letters' own geometry, so the
   *  word reads as one continuously-deformed piece. Recursive-only in the schema. Absent ⇒ identity. */
  warp?: WarpSpec
  /** Curve flatten tolerance (normalized); default FLATTEN_TOL. */
  flattenTol?: number
}

// ---- Optical lens / loupe (the "lens" primitive, P2 — the SVG/vector twin of Scopper's raster lens) -
// A recursive container that MAGNIFIES its children inside a disc. Lowered (applyConstruction, like
// extrude) to: a disc `clipPath` + a copy of the children scaled by `magnify` ABOUT `center` + an
// optional glass meniscus (radialGradient) + a specular glint. Magnification is REAL crisp vector
// magnification (geometry re-scaled, never pixels) — the shared LensSpec magnify core (`sample at
// c + (p−c)/M`) realized as a `scale M about c` of the vector subtree.
export interface LensShape extends Base {
  kind: 'lens'
  /** Loupe center (normalized center-origin, y-up). */
  center: Vec2
  /** Disc radius R (normalized half-units). */
  radius: number
  /** Magnification M (clamped ≥ 1e-3). M=1 = identity. Shared LensSpec field with Scopper's `lens`. */
  magnify: number
  /** The subtree the loupe magnifies (recursive — a Lens can contain any shapes, incl. another Lens). */
  children: Shape[]
  /** Glass-rim meniscus (radialGradient: faint inner highlight + thin dark edge). Default true. */
  meniscus?: boolean
  /** Specular glint streak in the upper-left of the disc. Default true. */
  glint?: boolean
  /** Vignette (P3): rim darkening 0..1 — a dark-rim `radialGradient` overlay whose opacity profile
   * mirrors Scopper's `rn²·lt` cmul (peak just inside the rim, SEAMLESS to 0 at/outside the disc).
   * 0/absent = none. Shared LensSpec field with Scopper's `lens` (there a scalar cmul). NOTE: Scopper
   * also scales vignette by the layer `amount`; this static SVG has none, so depth matches at amount=1. */
  vignette?: number
  /** Named optical preset ("jeweler", "spotlight", …) — a DEFAULTS layer for meniscus/glint/vignette
   * resolved in `lowerLens`. Explicit fields above always win; absent preset = byte-identical lowering.
   * Geometry (center/radius/magnify) is never preset-driven. See `lens-presets.ts`. */
  preset?: string
}

export type Shape =
  | Group
  | SymmetryNode
  | RectShape
  | CircleShape
  | EllipseShape
  | LineShape
  | PolylineShape
  | LimbShape
  | PolygonShape
  | PathShape
  | RasterFragmentShape
  | TextShape
  | OutlineTextShape
  | BooleanShape
  | OffsetShape
  | ExtrudeShape
  | LensShape

// ---- Defs (gradients / shadows) ------------------------------------------

export interface GradientStop {
  offset: number // 0..1
  color: Color
  opacity?: number // 0..1 — emits stop-opacity (white→transparent gloss)
}
export type Def =
  | { kind: 'linearGradient'; id: string; from: Vec2; to: Vec2; stops: GradientStop[] }
  | { kind: 'radialGradient'; id: string; center: Vec2; r: number; stops: GradientStop[] }
  | { kind: 'dropShadow'; id: string; dx: number; dy: number; blur: number; color: Color }
  | { kind: 'innerShadow'; id: string; dx: number; dy: number; blur: number; color: Color }
  // P5 — the lens-primitive FILTER part on the SVG side (the (B) half; the (A) magnify half is the
  // recursive `lens` shape). Both are plain filter Defs referenced via `paint.filter`, mirroring how
  // Scopper's `lensFilter` is a post-composite pass independent of the `lens` displacement.
  // A depth-of-field blur: a uniform gaussian over a whole shape. SVG DoF is per-shape (blur the
  // out-of-focus layer, keep the focal layer sharp) — the honest-ceiling analog of Scopper's focus
  // mask. `blur` = stdDeviation in normalized user units (same space as dropShadow.blur).
  | { kind: 'gaussianBlur'; id: string; blur: number }
  // Colored-pencil / hand-drawn texture: a gentle edge waver (feTurbulence → feDisplacementMap) plus THREE
  // stacked noise layers at different scales — directional pigment STROKES (dark, multiply), coarse paper
  // BLOTCH (light, screen), and fine paper TOOTH (light, screen). Tooth/blotch LIGHTEN (the paper showing
  // through, not dark grime); only the strokes darken (pencil marks). The multi-scale stack makes it read
  // as layered, built-up pencil ("not a smooth airbrush"). Applied via `paint.filter`, so it textures a shape's
  // fill AND stroke together over whatever gradient it carries. All sizes are in PIXELS at the doc's `size`
  // (defEl divides by size/2 into the normalized filter space, like `bevel.widthPx`), so the look is
  // resolution-independent. Use ONE shared instance across a scene → the noise field is global (one sheet
  // of paper), giving spatially-coherent texture rather than per-shape reseeding.
  | {
      kind: 'pencilTexture'
      id: string
      /** Edge-waver displacement magnitude in px (default 1.4). 0 = no edge wobble. */
      roughnessPx?: number
      /** Wavelength of the edge waver in px (default 26); larger = a gentler, longer waver. */
      edgePx?: number
      /** Fine paper-tooth strength 0..1 (default 0.16) — peak darkening of the high-freq speckle. */
      grain?: number
      /** Tooth feature size in px (default 2.4); smaller = finer grain. */
      grainPx?: number
      /** Directional pencil-stroke strength 0..1 (default 0.22). 0 = no strokes. Streaks run ~horizontal
       * (anisotropic noise); one shared instance = a consistent stroke direction across the scene. */
      stroke?: number
      /** Stroke thickness in px (default 3.5); the streaks are ~3.5× longer than thick. */
      strokePx?: number
      /** Coarse pigment-blotch strength 0..1 (default 0.14) — low-freq unevenness = the layered "depth". */
      blotch?: number
      /** Blotch feature size in px (default 22); larger = broader pigment patches. */
      blotchPx?: number
      /** Deterministic feTurbulence seed (default 1). */
      seed?: number
    }
  // Chromatic aberration: a UNIFORM per-channel lateral split (R offset +(dx,dy), B offset −(dx,dy),
  // recombined). This is the resvg-safe form; the RADIAL (r²-growing) CA Scopper's lensFilter does
  // needs 3 live taps and is browser-only in SVG. `dx`/`dy` are in normalized user units, filter-space
  // (y-DOWN, like dropShadow.dx/dy); CA direction is rarely semantic so it is emitted unflipped.
  | { kind: 'chromaticAberration'; id: string; dx: number; dy: number }
  // Two-tone directional bevel — a correct inset (light + dark edges), NOT a smear.
  // The resolver derives the per-shape light direction in Slice 3 (applyMaterials)
  // and sets `dir` (in resolved filter y-DOWN space, from toFilterDir(lightDir)). When
  // `dir` is absent the bevel defaults to a fixed down-right; edge colors default
  // white/black. `dir` is resolver-internal — it is NOT authored in MoonXML.
  | { kind: 'bevel'; id: string; widthPx?: number; intensity?: number; lightColor?: Color; darkColor?: Color; dir?: Vec2 }
  // Relightable BUMP-MAP shading — "a flat region as a window into 3D". Derives a HEIGHT FIELD from the
  // shape's own alpha (SVG lighting reads ALPHA as height), lights it with a directional lamp, and
  // composites the shading back over the shape's EXISTING fill so its colour survives (the shape reads
  // as a lit 3D surface, not a recolor). Light direction defaults to the scene `globalLight` — so every
  // relit asset in a design shares ONE light = coherent shading — via the SAME single y-flip
  // (toFilterDir) as bevel/specular. `relief` picks the height source: 'dome' (rounded inflate = blurred
  // alpha — fully domes parts up to ~2×reliefPx wide, lights a soft rim on bigger ones), 'noise' (bumpy
  // stucco = turbulence), or 'flat' (rim-only emboss = raw alpha). `reliefPx` is a PIXEL feature size at
  // the doc's `size`; `depth` is a unitless bump STRENGTH (a multiplier on the per-device-pixel gradient,
  // not a length). Applied via `paint.filter`; pairs with `pencilTexture` (surface texture) and `bevel`
  // (edge). resvg-rendered (feDiffuseLighting/feSpecularLighting/feDistantLight all rasterize).
  | {
      kind: 'lighting'
      id: string
      /** Relief DEPTH / bump strength (unitless, default 4) — a multiplier on the surface gradient. Higher
       * = a steeper apparent surface = stronger shading. 0 ≈ flat. Calibrated for typical render sizes; at
       * very high raster resolutions the per-pixel gradient softens, so raise `depth`. */
      depth?: number
      /** Height-field source: 'dome' rounded inflate (default), 'noise' bumpy relief, 'flat' rim-only emboss. */
      relief?: 'dome' | 'noise' | 'flat'
      /** Relief feature size in px (default 26): gaussian blur radius for 'dome', noise wavelength for 'noise'. */
      reliefPx?: number
      /** Light azimuth in AUTHORING y-up degrees (0=east, 90=north/top). Absent → tracks scene globalLight. */
      lightDeg?: number
      /** Light elevation 0..90 degrees above the plane. Absent → tracks scene globalLight (default ~45). */
      elevationDeg?: number
      /** Lamp colour (default white). A tinted lamp tints the shading (warm sun, cool moonlight). */
      lightColor?: Color
      /** Diffuse (matte) strength (default 1). */
      diffuse?: number
      /** Specular/gloss strength (default 0 = matte). >0 adds a directional highlight (glossy/wet look). */
      specular?: number
      /** Specular exponent / shininess (default 20); higher = a tighter, sharper highlight. */
      shininess?: number
      /** Ambient floor 0..1 (default 0.35) so shadowed faces keep some base colour instead of going black. */
      ambient?: number
      /** Deterministic feTurbulence seed for relief='noise' (default 1). */
      seed?: number
    }
  // A conic (angular) gradient. SVG has no native conic primitive that resvg renders,
  // so the resolver's `expandConics` pass synthesizes it as a clipped wedge-fan: the
  // host fill is replaced by N colored wedge <path>s clipped to the host geometry.
  // `center` is in bbox 0..1 (a "centered" conic is 0.5/0.5, NOT 0/0).
  | { kind: 'conicGradient'; id: string; center: Vec2; fromAngleDeg?: number; segments?: number; stops: (GradientStop & { angle?: number })[] }
  // Region primitives authored in the SAME normalized center-origin space.
  | { kind: 'clipPath'; id: string; shape: Shape }
  | { kind: 'mask'; id: string; shape: Shape }
  // A named construction frame the agent SNAPS to (grid lattice + optional golden
  // rings). Resolver-only: `grid` Defs are DROPPED before defEl (a defEl guard
  // throws if one leaks), so they never render — they are pure author-time guides.
  | { kind: 'grid'; id: string; divisions?: number; golden?: boolean; extent?: number }

// ---- Constraints (resolver enforces; v1 = centerOn + concentric) ---------

export type Constraint =
  | { kind: 'centerOn'; a: string; b: string }
  | { kind: 'concentric'; ids: string[] }
  | { kind: 'align'; a: string; b: string; edge: 'left' | 'right' | 'top' | 'bottom' | 'cx' | 'cy' }
  | { kind: 'distribute'; ids: string[]; axis: 'x' | 'y' }
  // Snap each id's effective center onto the named grid's lattice.
  | { kind: 'snapGrid'; ids: string[]; grid: string }
  // Set b's size/position from a by the golden ratio along the given axis.
  | { kind: 'goldenRatio'; a: string; b: string; axis: 'x' | 'y' | 'r' }

// ---- Document ------------------------------------------------------------

export type Palette = Record<string, Color>

export interface Document {
  perspective?: import('../illustration/perspective').Perspective
  /** Square viewBox edge in pixels (e.g. 512). */
  size: number
  background?: Color
  brushes?: import("../illustration/brush").InkProfile[]
  palette?: Palette
  defs?: Def[]
  /** In-memory accepted raster fragments. Never fetched by URL; each entry is digest-verified PNG. */
  rasterAssets?: GovernedRasterAsset[]
  root: Group
  constraints?: Constraint[]
  /** Auto-fit the resolved content to the viewBox, leaving `margin` (0..1) of slack on each side
   * (so content fills the [-(1-margin), 1-margin] box, aspect preserved). Absent = no fit (content
   * is assumed to already fill [-1,1]). Use this instead of a manual scale-wrap. */
  fit?: { margin: number }
  /** One scene light driving every derived shadow + bevel direction. */
  globalLight?: GlobalLight
  /** Seed for deterministic per-shape jitter (PRNG, never Math.random). */
  imperfection?: { seed: number }
}
