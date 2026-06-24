// The glyph engine — "type IS geometry". Turns a string into a clean polygon-clipping MultiPolygon
// in Sanji's normalized center-origin y-UP space, so outlined text composes with boolean/offset/
// extrude/symmetry/materials through the SAME ring pipeline every construction shape uses.
//
// Determinism: reads RAW `glyph.path.commands` (font units, y-UP — empirically verified: top of a
// glyph is at +y), scales by fontSize/unitsPerEm, NO y-flip (outlined text is a normal y-up path
// riding the single outer npMatrix flip, unlike the live <text> counterflip). Flattens with the
// EXISTING flattenToRings(FLATTEN_TOL) so vertex count is size-independent and reproducible.
//
// The load-bearing correctness move is the UNION heal: per-glyph polygons are unioned into ONE clean
// MultiPolygon, so overlapping/kerned glyphs and diacritics don't cancel under even-odd fill.

import * as opentypeNs from 'opentype.js'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import * as pcNs from 'polygon-clipping'
import type { MultiPolygon } from 'polygon-clipping'
import { flattenToRings, FLATTEN_TOL } from '../compile/flatten'
import type { OutlineTextShape, PathCmd, Vec2, WarpSpec } from '../ir/types'
import { FONTS, type FontName, type FontWeight } from './fonts/manifest'

// ── opentype.js binding (minimal surface; import-shape unwrap like booleans.ts does for pc) ──
interface OtCmd { type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number }
interface OtGlyph { index: number; advanceWidth: number; path: { commands: OtCmd[] } }
/** One GSUB ligature rule: the input glyph-index sequence `sub` is replaced by the single glyph `by`. */
interface OtLigature { sub: number[]; by: number }
interface OtFont {
  unitsPerEm: number
  charToGlyph(c: string): OtGlyph
  getKerningValue(l: OtGlyph, r: OtGlyph): number
  glyphs: { get(index: number): OtGlyph | undefined } // out-of-range index → undefined (corrupt GSUB)
  substitution: { getLigatures(feature: string): OtLigature[] }
}
const opentype = ((opentypeNs as { default?: unknown }).default ?? opentypeNs) as { loadSync(path: string): OtFont }
const pc = ((pcNs as { default?: typeof pcNs }).default ?? pcNs) as typeof pcNs
const { union } = pc

const FONT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fonts')
const fontCache = new Map<string, OtFont>()

/** Apply a case transform to run content at ONE shared point (consumed by the `<text>` emit AND the
 *  outlineText geometry path, so the draft and the cut letters always agree). Pure + deterministic;
 *  `undefined` is the identity (byte-identical when absent). `title` capitalizes each whitespace word. */
export function casedContent(content: string, c?: 'upper' | 'lower' | 'title'): string {
  switch (c) {
    case 'upper': return content.toUpperCase()
    case 'lower': return content.toLowerCase()
    case 'title': return content.replace(/(^|\s)(\S)/g, (_m, pre, ch) => pre + (ch as string).toUpperCase())
    default: return content
  }
}

/** Absolute paths to every vendored font file (de-duplicated) — for resvg's `fontFiles` so the live
 *  <text> draft + the critic see the SAME faces the glyph engine outlines. */
export function vendoredFontFiles(): string[] {
  const files = new Set<string>()
  for (const entry of Object.values(FONTS)) for (const f of Object.values(entry.files)) if (f) files.add(f)
  return [...files].map((f) => join(FONT_DIR, f))
}

/** Load a vendored font (sync + memoized — the resolver is fully synchronous; no Promise/fetch). */
export function loadFont(name: FontName, weight: FontWeight = 'regular'): OtFont {
  const entry = FONTS[name]
  const file = entry.files[weight] ?? entry.files.regular!
  let font = fontCache.get(file)
  if (!font) {
    font = opentype.loadSync(join(FONT_DIR, file))
    fontCache.set(file, font)
  }
  return font
}

/** Small-caps reduction: lowercase letters render as uppercase glyphs scaled to this fraction of the
 *  cap height. A fixed constant (not authored) keeps the schema lean + the output deterministic. */
export const SMALLCAPS_SCALE = 0.78
/** Default line height (× fontSize) for multi-line content when `leading` is unset. */
export const DEFAULT_LEADING_RATIO = 1.2

export interface GlyphRunOpts {
  fontSize: number // normalized em height
  weight?: FontWeight
  anchor?: 'start' | 'middle' | 'end'
  tracking?: number // extra advance between glyphs, normalized
  kerning?: boolean // default true
  /** Vertical baseline offset (normalized, +up). Straight: shifts the whole run; on-path: shifts each
   *  glyph PERPENDICULAR to the spine (lift the badge text off the ring). Default 0 (byte-identical). */
  baselineShift?: number
  /** Line height (normalized) for multi-line content split on '\n'. Straight baseline only (on a path
   *  newlines collapse to spaces). Unset + multi-line ⇒ DEFAULT_LEADING_RATIO × fontSize. */
  leading?: number
  /** Render cased lowercase letters as smaller uppercase glyphs (SMALLCAPS_SCALE). Default false. */
  smallcaps?: boolean
  /** Apply the font's standard OpenType ligatures (GSUB 'liga' — e.g. serif "fi"/"ffl"). Opt-in; a font
   *  with no 'liga' table (grotesk/mono here) is a clean no-op. Default false (byte-identical). */
  ligatures?: boolean
  /** Stack the glyphs in a VERTICAL column (top→bottom) instead of a horizontal baseline. `anchor` then
   *  aligns the column vertically (start=top, middle=center, end=bottom). Straight runs only (ignored
   *  under onPath). Default false. */
  vertical?: boolean
  /** Envelope warp (S4): a per-vertex deformation of the assembled outline. Absent ⇒ identity. */
  warp?: WarpSpec
  /** Type-on-a-path (S3): ride a spine curve instead of a straight baseline. `commands` is the spine
   *  (normalized, y-up, same space as `at`); `startOffset` shifts the run's anchor point along its
   *  arc-length. A glyph whose anchor falls past either spine end is dropped + reported.
   *  `side` flips the run to the OTHER side of the spine (the badge-bottom case): `'inside'` is exactly
   *  the `'outside'` run point-reflected 180° about its on-spine anchor — letters keep reading order but
   *  face inward, so a label on the bottom arc of a ring reads upright instead of upside down. */
  onPath?: { commands: PathCmd[]; startOffset?: number; side?: 'outside' | 'inside' }
}

/** Map an `outlineText` IR node to the glyph-run options — the SINGLE place the shape's typographic
 *  fields become run opts, shared by the top-level lowering, the boolean-operand path, and the dropped-
 *  glyph diagnostic scan (so they can never disagree on which fields drive the geometry). */
export function glyphRunOptsOf(s: OutlineTextShape): GlyphRunOpts {
  return {
    fontSize: s.fontSize,
    weight: s.weight,
    anchor: s.anchor,
    tracking: s.tracking,
    kerning: s.kerning,
    smallcaps: s.smallcaps,
    ligatures: s.ligatures,
    vertical: s.vertical,
    baselineShift: s.baselineShift,
    leading: s.leading,
    onPath: s.onPath,
    warp: s.warp,
  }
}

export interface PlacedGlyph {
  char: string
  originX: number // pen x of this glyph's origin (run-local, before anchor/at)
  advance: number // scaled advance width
  cmds: PathCmd[] // glyph outline in run-local y-up space (baseline at y=0)
}

// ── opentype command → Sanji PathCmd (raw y-up font units → scaled, pen-translated; NO flip) ──
function glyphToPathCmds(cmds: OtCmd[], scale: number, penX: number): PathCmd[] {
  const p = (x: number, y: number): Vec2 => ({ x: penX + x * scale, y: y * scale })
  const out: PathCmd[] = []
  for (const c of cmds) {
    switch (c.type) {
      case 'M': out.push({ op: 'M', to: p(c.x!, c.y!) }); break
      case 'L': out.push({ op: 'L', to: p(c.x!, c.y!) }); break
      case 'Q': out.push({ op: 'Q', c: p(c.x1!, c.y1!), to: p(c.x!, c.y!) }); break
      case 'C': out.push({ op: 'C', c1: p(c.x1!, c.y1!), c2: p(c.x2!, c.y2!), to: p(c.x!, c.y!) }); break
      case 'Z': out.push({ op: 'Z' }); break
    }
  }
  return out
}

/** A cased lowercase letter (has a distinct uppercase) — the chars small-caps shrinks. */
function isLowerLetter(ch: string): boolean {
  return ch !== ch.toUpperCase() && ch === ch.toLowerCase()
}

/** A glyph chosen for one (or, after a ligature fold, several) source chars + the scale it renders at. */
interface GlyphToken { glyph: OtGlyph; gScale: number; char: string }

/** Fold consecutive full-scale tokens that match a font GSUB 'liga' rule into the single ligature glyph
 *  (longest match first). A font with no 'liga' (or no GSUB) is a clean no-op. Small-caps-shrunk tokens
 *  are never ligated — their glyph indices are the uppercase forms, which lowercase 'liga' rules don't
 *  match anyway, and the explicit gScale === baseScale guard keeps that invariant. */
function applyLigatures(font: OtFont, tokens: GlyphToken[], baseScale: number): GlyphToken[] {
  // A font with no GSUB/'liga' returns [] cleanly (it does NOT throw) → the length check below handles
  // it. We deliberately do NOT catch here: a real getLigatures throw means a CORRUPT table, which should
  // propagate to lowerOutlineText's outer catch (→ a warning + null that blocks the adopt gate) rather
  // than silently rendering unligated.
  const ligs = font.substitution.getLigatures('liga')
  if (ligs.length === 0) return tokens
  const byLongest = [...ligs].sort((a, b) => b.sub.length - a.sub.length) // greedy longest-match
  const out: GlyphToken[] = []
  let i = 0
  while (i < tokens.length) {
    let matched: OtLigature | null = null
    for (const lig of byLongest) {
      const n = lig.sub.length
      if (n < 1 || i + n > tokens.length) continue
      let ok = true
      for (let k = 0; k < n; k++) {
        if (tokens[i + k]!.glyph.index !== lig.sub[k] || tokens[i + k]!.gScale !== baseScale) { ok = false; break }
      }
      if (ok) { matched = lig; break }
    }
    if (matched) {
      const ligGlyph = font.glyphs.get(matched.by)
      // A missing `by` index is a corrupt GSUB table — fail loud + named (not an opaque undefined.path crash).
      if (!ligGlyph) throw new Error(`ligature 'liga' rule references missing glyph index ${matched.by} (corrupt font)`)
      out.push({ glyph: ligGlyph, gScale: baseScale, char: tokens.slice(i, i + matched.sub.length).map((t) => t.char).join('') })
      i += matched.sub.length
    } else {
      out.push(tokens[i]!)
      i++
    }
  }
  return out
}

/** Lay out a run on a straight baseline (y=0), applying kerning + tracking to the advance. With
 *  `smallcaps`, a cased lowercase char is substituted by its uppercase glyph at SMALLCAPS_SCALE — both
 *  its outline and its advance shrink, so the run stays correctly spaced. With `ligatures`, standard
 *  GSUB ligatures fold first. (Both off ⇒ byte-identical: isLowerLetter is never consulted, gScale ===
 *  scale for every glyph, and the token list passes through unfolded.) */
export function layoutRun(content: string, name: FontName, opts: GlyphRunOpts): PlacedGlyph[] {
  const font = loadFont(name, opts.weight)
  const scale = opts.fontSize / font.unitsPerEm
  const tracking = opts.tracking ?? 0
  const kern = opts.kerning ?? true
  const smallcaps = opts.smallcaps ?? false
  // Phase 1: chars → glyph tokens (with small-caps substitution).
  const tokens: GlyphToken[] = []
  for (const ch of [...content]) {
    // Small-caps substitutes a SINGLE-codepoint uppercase (e.g. 'a'→'A'). A multi-char uppercase
    // (German ß→'SS', etc.) can't be one glyph — render the original char unscaled rather than silently
    // dropping the second codepoint (charToGlyph looks up only the first char of the string).
    const up = ch.toUpperCase()
    const small = smallcaps && isLowerLetter(ch) && up.length === 1
    tokens.push({ glyph: font.charToGlyph(small ? up : ch), gScale: small ? scale * SMALLCAPS_SCALE : scale, char: ch })
  }
  // Phase 2: optional ligature fold over the token list.
  const laid = opts.ligatures ? applyLigatures(font, tokens, scale) : tokens
  // Phase 3: pen layout (kern at the CURRENT glyph's scale so a shrunken small-cap's lead-in shrinks too).
  const placed: PlacedGlyph[] = []
  let penX = 0
  let prev: OtGlyph | null = null
  for (const t of laid) {
    const g = t.glyph
    if (prev && kern) penX += font.getKerningValue(prev, g) * t.gScale
    placed.push({ char: t.char, originX: penX, advance: g.advanceWidth * t.gScale, cmds: glyphToPathCmds(g.path.commands, t.gScale, penX) })
    penX += g.advanceWidth * t.gScale + tracking
    prev = g
  }
  return placed
}

function runWidth(placed: PlacedGlyph[]): number {
  if (placed.length === 0) return 0
  const last = placed[placed.length - 1]!
  return last.originX + last.advance
}

function anchorShift(anchor: GlyphRunOpts['anchor'], width: number): number {
  return anchor === 'middle' ? -width / 2 : anchor === 'end' ? -width : 0
}

// ── ring geometry: signed area + ray-cast containment (glyph contours never mutually intersect) ──
function ringArea(r: number[][]): number {
  let a = 0
  for (let i = 0; i < r.length; i++) {
    const x1 = r[i]![0]!, y1 = r[i]![1]!
    const n = r[(i + 1) % r.length]!
    a += x1 * n[1]! - n[0]! * y1
  }
  return a / 2
}

function pointInRing(px: number, py: number, r: number[][]): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i]![0]!, yi = r[i]![1]!, xj = r[j]![0]!, yj = r[j]![1]!
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function withWinding(r: number[][], ccw: boolean): number[][] {
  return ringArea(r) > 0 === ccw ? r : [...r].reverse()
}

/** Classify a flat ring list into [outer, ...holes] polygons by EVEN-ODD nesting depth — correct for
 *  counters ('O','e','B') AND disjoint-body glyphs ('i','j','=','!') where "largest = outer" fails. */
function buildPolygons(rings: number[][][]): MultiPolygon {
  if (rings.length === 0) return []
  const rep = rings.map((r) => [r[0]![0]!, r[0]![1]!] as [number, number]) // a vertex (never on another ring)
  const depth = rings.map((_, i) => {
    let d = 0
    for (let j = 0; j < rings.length; j++) if (j !== i && pointInRing(rep[i]![0], rep[i]![1], rings[j]!)) d++
    return d
  })
  const outers: number[] = []
  const holesOf = new Map<number, number[]>()
  rings.forEach((_, i) => {
    if (depth[i]! % 2 === 0) {
      outers.push(i)
      holesOf.set(i, [])
    }
  })
  rings.forEach((_, i) => {
    if (depth[i]! % 2 === 1) {
      let best = -1
      let bestArea = Infinity
      for (const o of outers) {
        if (pointInRing(rep[i]![0], rep[i]![1], rings[o]!)) {
          const a = Math.abs(ringArea(rings[o]!))
          if (a < bestArea) {
            bestArea = a
            best = o
          }
        }
      }
      if (best >= 0) holesOf.get(best)!.push(i)
    }
  })
  return outers.map((o) => [withWinding(rings[o]!, true), ...holesOf.get(o)!.map((h) => withWinding(rings[h]!, false))] as MultiPolygon[number])
}

export interface GlyphRunResult {
  mp: MultiPolygon
  /** Non-whitespace chars that produced no contours (sub-tolerance) — the lowering layer warns. */
  droppedGlyphs: string[]
  /** Non-whitespace chars whose on-path anchor fell BEYOND the spine ends (onPath only) — warned. */
  offPathGlyphs: string[]
}

/** UNION heal: per-glyph polygons merged into ONE clean MultiPolygon so overlapping/kerned glyphs +
 *  diacritics don't cancel under even-odd. polygon-clipping normalizes winding + nesting on output. */
function healRings(allRings: number[][][]): MultiPolygon {
  const geoms = buildPolygons(allRings).map((p) => [p] as MultiPolygon)
  return geoms.length === 0 ? [] : geoms.length === 1 ? union(geoms[0]!) : union(geoms[0]!, ...geoms.slice(1))
}

// ── type-on-a-path (S3): place each glyph at its arc-length along a spine, rotated to the tangent ──
// y-up throughout; angles are RADIANS (atan2/cos/sin) — never the IR's degree `rotate`. The single
// npMatrix flip at serialize time handles screen orientation, exactly like the straight-baseline path.

/** Flatten the spine's FIRST subpath to a polyline + cumulative arc-lengths. */
function spinePolyline(commands: PathCmd[], tol: number): { pts: number[][]; cum: number[]; total: number } {
  const pts = flattenToRings(commands, tol)[0] ?? []
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1]! + Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!))
  }
  return { pts, cum, total: cum.length > 1 ? cum[cum.length - 1]! : 0 }
}

/** Point + tangent ANGLE (radians) at arc-length s; null if s is off the spine or the spine is degenerate. */
function pointAndTangentAt(pts: number[][], cum: number[], total: number, s: number): { x: number; y: number; angle: number } | null {
  if (!Number.isFinite(s) || pts.length < 2 || total <= 0 || s < 0 || s > total) return null
  let i = 1
  while (i < pts.length - 1 && cum[i]! < s) i++
  const a = pts[i - 1]!, b = pts[i]!
  const segLen = cum[i]! - cum[i - 1]!
  const t = segLen > 1e-12 ? (s - cum[i - 1]!) / segLen : 0
  const x = a[0]! + (b[0]! - a[0]!) * t
  const y = a[1]! + (b[1]! - a[1]!) * t
  const angle = Math.atan2(b[1]! - a[1]!, b[0]! - a[0]!)
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(angle) ? { x, y, angle } : null
}

/** Place glyphs along a spine: each anchored at its advance-midpoint to an arc-length position,
 *  recentered about that midpoint, rotated to the tangent, then translated to the curve point (+ `at`).
 *  A glyph whose anchor falls past either spine end is dropped + reported in offPathGlyphs. */
function placeOnPath(placed: PlacedGlyph[], at: Vec2, opts: GlyphRunOpts, tol: number): GlyphRunResult {
  const op = opts.onPath!
  const { pts, cum, total } = spinePolyline(op.commands, tol)
  // The reference arc-length follows the anchor so an un-offset run sits sensibly ON the spine:
  // start→spine start, middle→spine MIDPOINT, end→spine end. (Without this, anchor='middle' would
  // center the run at arc-length 0 and drop its whole left half off the START.) An explicit
  // startOffset overrides the anchor default; anchorShift then aligns the run about that reference.
  const ref = op.startOffset ?? (opts.anchor === 'middle' ? total / 2 : opts.anchor === 'end' ? total : 0)
  const runW = runWidth(placed)
  const startArc = ref + anchorShift(opts.anchor, runW)
  // `side:'inside'` flips the run to the spine's other side, reading order preserved: mirror each
  // glyph's arc position WITHIN the run [startArc, startArc+runW] AND rotate it an extra 180°. On a
  // straight spine these compose to a global 180° point-reflection about the anchor; on a curve the
  // glyphs stay ON the spine but face inward (the badge-bottom label reads upright). The arc span is
  // unchanged, so off-path detection is identical either way.
  const flip = op.side === 'inside'
  const bShift = opts.baselineShift ?? 0 // raises glyphs PERPENDICULAR to the spine (along glyph-up)
  const allRings: number[][][] = []
  const dropped: string[] = []
  const offPath: string[] = []
  for (const g of placed) {
    if (g.char.trim() === '') continue
    const mid = g.originX + g.advance / 2
    const hit = pointAndTangentAt(pts, cum, total, flip ? startArc + runW - mid : startArc + mid)
    if (!hit) {
      offPath.push(g.char) // anchor ran past a spine end — surfaced, never silently misplaced
      continue
    }
    const ang = flip ? hit.angle + Math.PI : hit.angle
    const ca = Math.cos(ang), sa = Math.sin(ang)
    const rings = flattenToRings(g.cmds, tol)
      .filter((r) => r.length >= 3)
      .map((r) => r.map(([x, y]) => {
        const vx = x! - mid, vy = y! + bShift // recenter about the midpoint (+ baseline shift), then rotate to tangent
        return [at.x + hit.x + vx * ca - vy * sa, at.y + hit.y + vx * sa + vy * ca]
      }))
    if (rings.length === 0) {
      dropped.push(g.char)
      continue
    }
    allRings.push(...rings)
  }
  return { mp: healRings(allRings), droppedGlyphs: dropped, offPathGlyphs: offPath }
}

/** Vertical line step (× fontSize) between stacked glyph baselines in `vertical` mode. */
export const VERTICAL_STEP_RATIO = 1.0

/** Stack the run's glyphs in a column: each glyph horizontally centered on `at.x`, baselines `step`
 *  apart going DOWN (y-up ⇒ −). `anchor` aligns the column vertically by BASELINE: start = first
 *  baseline at `at.y` (ink ascends above it), end = last baseline at `at.y`, middle = centered.
 *  Whitespace chars hold a blank row (they advance the column like any glyph). */
function verticalColumnRings(content: string, name: FontName, at: Vec2, opts: GlyphRunOpts, tol: number): { rings: number[][][]; dropped: string[] } {
  const placed = layoutRun(content, name, opts)
  const step = opts.fontSize * VERTICAL_STEP_RATIO
  const n = placed.length
  // `anchor` reinterpreted as VERTICAL alignment in column mode (by baseline): the first baseline sits
  // at `at.y` (start), the column is centered on it (middle), or the last baseline sits at it (end).
  const vShift = opts.anchor === 'middle' ? ((n - 1) * step) / 2 : opts.anchor === 'end' ? (n - 1) * step : 0
  const rings: number[][][] = []
  const dropped: string[] = []
  placed.forEach((g, i) => {
    if (g.char.trim() === '') return // whitespace holds its row but draws nothing
    const dx = at.x - g.originX - g.advance / 2 // recenter the glyph (strip its run-local pen x, center its advance)
    const dy = at.y + vShift - i * step
    const gr = flattenToRings(g.cmds, tol)
      .filter((r) => r.length >= 3)
      .map((r) => r.map(([x, y]) => [x! + dx, y! + dy]))
    if (gr.length === 0) { dropped.push(g.char); return }
    rings.push(...gr)
  })
  return { rings, dropped }
}

/** Lay out ONE straight line at baseline `baselineY`, anchor-aligned, → its glyph rings (+ dropped). */
function straightLineRings(line: string, name: FontName, at: Vec2, opts: GlyphRunOpts, baselineY: number, tol: number): { rings: number[][][]; dropped: string[] } {
  const placed = layoutRun(line, name, opts)
  const dx = at.x + anchorShift(opts.anchor, runWidth(placed))
  const rings: number[][][] = []
  const dropped: string[] = []
  for (const g of placed) {
    if (g.char.trim() === '') continue // whitespace advances, no geometry
    const gr = flattenToRings(g.cmds, tol)
      .filter((r) => r.length >= 3)
      .map((r) => r.map(([x, y]) => [x! + dx, y! + baselineY]))
    if (gr.length === 0) {
      dropped.push(g.char) // a non-space glyph vanished sub-tolerance — caller must warn, not silently drop
      continue
    }
    rings.push(...gr)
  }
  return { rings, dropped }
}

// ── envelope warp (S4): a deterministic per-vertex deformation of the whole lowered outline ──
// Applied AFTER the union heal so the word bends as ONE piece of geometry (continuous, unlike onPath's
// rigid per-glyph placement). All maps are pure sin/cos arithmetic over the run's bbox; bend is clamped
// to [−1,1] and W is guarded > 0, so the output is finite + deterministic. bend≈0 ⇒ identity.
const WARP_MAX_ARC = Math.PI * 0.8 // |bend|=1 → a 144° arc (strong but below the π self-overlap wall)
const WARP_FLAG_WAVES = 2 // sinusoid cycles across the run width

const clampBend = (b: number): number => (b < -1 ? -1 : b > 1 ? 1 : b)

interface WarpBox { minX: number; maxX: number; minY: number; maxY: number; W: number; H: number; cx: number; yb: number }

/** Per-vertex remap for one warp style over the run's bbox. `yb` is the run's BOTTOM (minY) — the
 *  height-above-baseline reference. Deriving it from the geometry (not the `at` origin) keeps the warp
 *  translation-equivariant AND keeps `h = y − yb ≥ 0`, so the arc radius `R + h` is always positive and
 *  the polar map stays injective (no inside-out ring at high bend). */
function warpVertex(style: WarpSpec['style'], bend: number, b: WarpBox): (x: number, y: number) => [number, number] {
  switch (style) {
    case 'arc': {
      // Bend the baseline onto a circle: a vertex's x → arc angle, its height above the baseline → radius.
      const phi = bend * WARP_MAX_ARC
      const R = b.W / Math.abs(phi) // arc length along the baseline ≈ run width
      return (x, y) => {
        const t = (x - b.cx) / b.W
        const a = t * phi
        const h = y - b.yb // ≥ 0 ⇒ R + h ≥ R > 0, no inner-radius inversion
        return [b.cx + (R + h) * Math.sin(a), b.yb - R + (R + h) * Math.cos(a)]
      }
    }
    case 'bulge': {
      // Vertical fish-eye: scale height ABOUT the baseline by a factor peaking (1+bend) at the center,
      // →1 at the edges. bend∈[−1,1] ⇒ factor∈[0,2] (never negative ⇒ no flip).
      return (x, y) => {
        const u = (x - b.cx) / b.W // ∈ ~[−0.5, 0.5]
        const factor = 1 + bend * (1 - (2 * u) * (2 * u))
        return [x, b.yb + (y - b.yb) * factor]
      }
    }
    case 'flag': {
      // A sinusoidal wave runs along the baseline; amplitude scales with the run height.
      const amp = bend * b.H
      return (x, y) => [x, y + amp * Math.sin(2 * Math.PI * WARP_FLAG_WAVES * ((x - b.minX) / b.W))]
    }
    case 'rise': {
      // Linear shear: the baseline tilts up toward the right end by bend·H.
      return (x, y) => [x, y + bend * b.H * ((x - b.minX) / b.W)]
    }
    default: {
      const _exhaustive: never = style // a new WarpStyle added without a case fails loud here
      throw new Error(`warp: unhandled style ${String(_exhaustive)}`)
    }
  }
}

/** Deform an assembled MultiPolygon by an envelope warp. Pure + deterministic; identity at bend≈0. The
 *  baseline reference is the run's own minY (geometry-derived) so the warp is translation-equivariant
 *  and correct for onPath runs (which don't sit at the `at` origin). */
function warpMultiPolygon(mp: MultiPolygon, warp: WarpSpec): MultiPolygon {
  const bend = clampBend(warp.bend)
  if (mp.length === 0 || Math.abs(bend) < 1e-6) return mp
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x!); minY = Math.min(minY, y!); maxX = Math.max(maxX, x!); maxY = Math.max(maxY, y!)
  }
  const W = maxX - minX
  if (!(W > 1e-9)) return mp // a degenerate (zero-width) run has no axis to warp along
  const box: WarpBox = { minX, maxX, minY, maxY, W, H: maxY - minY, cx: (minX + maxX) / 2, yb: minY }
  const f = warpVertex(warp.style, bend, box)
  return mp.map((poly) => poly.map((ring) => ring.map(([x, y]) => f(x!, y!)))) as MultiPolygon
}

/** The keystone: a string → ONE clean unioned MultiPolygon in y-up space. Straight baseline anchored at
 *  `at` (multi-line via '\n' + `leading`, baseline-shifted by `baselineShift`), OR — when `opts.onPath`
 *  is set — riding the spine curve (single line; each glyph tangent-rotated). An optional `opts.warp`
 *  then deforms the whole assembled outline (envelope warp). */
export function glyphRunToMultiPolygon(content: string, name: FontName, at: Vec2, opts: GlyphRunOpts, tol: number = FLATTEN_TOL): GlyphRunResult {
  let result: GlyphRunResult
  if (opts.onPath) {
    // Type-on-a-path is inherently one line: collapse any newlines to spaces (no per-line stacking).
    result = placeOnPath(layoutRun(content.replace(/\n/g, ' '), name, opts), at, opts, tol)
  } else if (opts.vertical) {
    // Vertical column: glyphs stacked top→bottom (newlines collapse to spaces — the column is one run).
    const { rings, dropped } = verticalColumnRings(content.replace(/\n/g, ' '), name, at, opts, tol)
    result = { mp: healRings(rings), droppedGlyphs: dropped, offPathGlyphs: [] }
  } else {
    const shift = opts.baselineShift ?? 0
    const lines = content.split('\n')
    // A trailing newline ("X\n" → ['X','']) must NOT add a phantom blank line that silently grows the
    // run's height (and a clip/mask box) by one `leading`. Interior blanks (intentional spacing) are kept.
    while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
    // First line at the baseline; each subsequent line one `leading` lower (y-up ⇒ −). leading only
    // matters when there's >1 line, so a single line stays at `at.y + shift` regardless of `leading`.
    const leading = lines.length > 1 ? (opts.leading ?? opts.fontSize * DEFAULT_LEADING_RATIO) : 0
    const allRings: number[][][] = []
    const dropped: string[] = []
    lines.forEach((line, i) => {
      const { rings, dropped: d } = straightLineRings(line, name, at, opts, at.y + shift - i * leading, tol)
      allRings.push(...rings)
      dropped.push(...d)
    })
    result = { mp: healRings(allRings), droppedGlyphs: dropped, offPathGlyphs: [] }
  }
  // Envelope warp deforms the FINAL outline (so the word bends as one piece); identity when absent.
  // No re-union/heal is needed: every warp is injective within the clamped bend range — flag/rise/bulge
  // are vertical-displacement fields (x↦x), and arc is an injective polar map (φ<2π, R+h>0) — so a valid
  // input MultiPolygon stays valid (no self-overlap to clean up).
  if (opts.warp) result = { ...result, mp: warpMultiPolygon(result.mp, opts.warp) }
  return result
}
