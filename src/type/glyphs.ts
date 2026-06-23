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
import type { PathCmd, Vec2 } from '../ir/types'
import { FONTS, type FontName, type FontWeight } from './fonts/manifest'

// ── opentype.js binding (minimal surface; import-shape unwrap like booleans.ts does for pc) ──
interface OtCmd { type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number }
interface OtGlyph { advanceWidth: number; path: { commands: OtCmd[] } }
interface OtFont { unitsPerEm: number; charToGlyph(c: string): OtGlyph; getKerningValue(l: OtGlyph, r: OtGlyph): number }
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

export interface GlyphRunOpts {
  fontSize: number // normalized em height
  weight?: FontWeight
  anchor?: 'start' | 'middle' | 'end'
  tracking?: number // extra advance between glyphs, normalized
  kerning?: boolean // default true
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

/** Lay out a run on a straight baseline (y=0), applying kerning + tracking to the advance. */
export function layoutRun(content: string, name: FontName, opts: GlyphRunOpts): PlacedGlyph[] {
  const font = loadFont(name, opts.weight)
  const scale = opts.fontSize / font.unitsPerEm
  const tracking = opts.tracking ?? 0
  const kern = opts.kerning ?? true
  const placed: PlacedGlyph[] = []
  let penX = 0
  let prev: OtGlyph | null = null
  for (const ch of [...content]) {
    const g = font.charToGlyph(ch)
    if (prev && kern) penX += font.getKerningValue(prev, g) * scale
    placed.push({ char: ch, originX: penX, advance: g.advanceWidth * scale, cmds: glyphToPathCmds(g.path.commands, scale, penX) })
    penX += g.advanceWidth * scale + tracking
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
}

/** The keystone: a string → ONE clean unioned MultiPolygon in y-up space, anchored at `at`. */
export function glyphRunToMultiPolygon(content: string, name: FontName, at: Vec2, opts: GlyphRunOpts, tol: number = FLATTEN_TOL): GlyphRunResult {
  const placed = layoutRun(content, name, opts)
  const dx = at.x + anchorShift(opts.anchor, runWidth(placed))
  const dy = at.y
  const allRings: number[][][] = []
  const dropped: string[] = []
  for (const g of placed) {
    if (g.char.trim() === '') continue // whitespace advances, no geometry
    const rings = flattenToRings(g.cmds, tol)
      .filter((r) => r.length >= 3)
      .map((r) => r.map(([x, y]) => [x! + dx, y! + dy]))
    if (rings.length === 0) {
      dropped.push(g.char) // a non-space glyph vanished sub-tolerance — caller must warn, not silently drop
      continue
    }
    allRings.push(...rings)
  }
  const polys = buildPolygons(allRings)
  const geoms = polys.map((p) => [p] as MultiPolygon)
  // UNION heal: overlapping/kerned glyphs + diacritics merge into one clean MultiPolygon so they
  // don't cancel under even-odd. polygon-clipping normalizes winding + nesting on output.
  const mp = geoms.length === 0 ? [] : geoms.length === 1 ? union(geoms[0]!) : union(geoms[0]!, ...geoms.slice(1))
  return { mp, droppedGlyphs: dropped }
}
