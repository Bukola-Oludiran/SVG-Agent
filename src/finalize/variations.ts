// Mechanical variations from one authoring IR: light / dark / mono / favicon.
// Because color lives in a typed IR (palette + per-shape paint), these are pure
// transforms of the document — no re-generation.

import type { Color, Def, Document, Shape } from '../ir/types'
import { compileToSvg } from '../compile/resolve'

export type VariationName = 'light' | 'dark' | 'mono' | 'favicon' | 'duotone'

export interface Variation {
  name: VariationName
  doc: Document
  svg: string
}

// ---- color walking -------------------------------------------------------

function mapColor(c: Color | undefined, fn: (c: Color) => Color): Color | undefined {
  return c ? fn(c) : c
}

function mapShapeColors(shape: Shape, fn: (c: Color) => Color): Shape {
  const s: Shape = structuredClone(shape)
  if (s.paint) {
    s.paint = {
      ...s.paint,
      fill: mapColor(s.paint.fill, fn),
      stroke: mapColor(s.paint.stroke, fn),
    }
  }
  if (s.kind === 'group') s.children = s.children.map((c) => mapShapeColors(c, fn))
  if (s.kind === 'symmetry') s.child = mapShapeColors(s.child, fn)
  // Recurse into construction children too, so dark/mono/favicon variants recolor a boolean's
  // operands / an offset's or extrude's child (e.g. an extrude whose base color lives on its child).
  if (s.kind === 'boolean') s.children = s.children.map((c) => mapShapeColors(c, fn))
  if (s.kind === 'offset' || s.kind === 'extrude') s.child = mapShapeColors(s.child, fn)
  return s
}

function mapDocColors(doc: Document, fn: (c: Color) => Color): Document {
  const out: Document = structuredClone(doc)
  out.root = mapShapeColors(out.root, fn) as Document['root']
  if (out.background) out.background = fn(out.background)
  if (out.palette) {
    out.palette = Object.fromEntries(
      Object.entries(out.palette).map(([k, v]) => [k, fn(v)]),
    )
  }
  if (out.defs) {
    // Map EVERY color-bearing Def, not just gradient stops: the illustration layer
    // added bevel (light/dark) and drop/inner-shadow color Defs, plus clipPath/mask
    // shapes that may carry paint. Leaving them unmapped let dark/mono variations
    // recolor the shapes but not their material Defs (Fix 8).
    out.defs = out.defs.map((d) => mapDefColors(d, fn))
  }
  return out
}

/** Recolor every Color a Def carries (stops / shadow color / bevel edges / region shapes). */
function mapDefColors(d: Def, fn: (c: Color) => Color): Def {
  if ('stops' in d) return { ...d, stops: d.stops.map((st) => ({ ...st, color: fn(st.color) })) }
  switch (d.kind) {
    case 'dropShadow':
    case 'innerShadow':
      return { ...d, color: fn(d.color) }
    case 'bevel':
      return {
        ...d,
        ...(d.lightColor ? { lightColor: fn(d.lightColor) } : {}),
        ...(d.darkColor ? { darkColor: fn(d.darkColor) } : {}),
      }
    case 'clipPath':
    case 'mask':
      return { ...d, shape: mapShapeColors(d.shape, fn) }
    case 'lighting':
      // INTENTIONALLY not remapped: the lamp is a LIGHT SOURCE, not a pigment. The shape's fill
      // (the pigment) is remapped on the shape and shows through the lighting's multiply, so the
      // shading stays neutral across dark/mono/palette variations (recolouring the lamp to the mono
      // ink would muddy the shade = ink×ink). Keep the lamp as authored.
      return d
    default:
      return d
  }
}

// ---- lightness helpers ---------------------------------------------------

/** Luma fallback for inputs OKLCH can't represent. Returns 0..100, or null. */
function lightnessOf(c: Color): number | null {
  if (c.kind === 'hsl') return c.l
  if (c.kind === 'hex') {
    const raw = c.value.replace('#', '')
    const v = raw.length === 3 || raw.length === 4 ? [...raw].map(d => d + d).join('') : raw
    if (v.length < 6) return null
    const r = parseInt(v.slice(0, 2), 16)
    const g = parseInt(v.slice(2, 4), 16)
    const b = parseInt(v.slice(4, 6), 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 2.55 // 0..100
  }
  return null
}

// ---- the variations ------------------------------------------------------

function ensureBackground(doc: Document, bg: Color): Document {
  return { ...structuredClone(doc), background: bg }
}

/** Dark mode: dark canvas; very-dark inks lifted to near-white so they stay visible.
 *  Uses the HSL/luma `lightnessOf` metric (0..100 luma) — its `<45` threshold is
 *  tuned for that scale. NOTE: do NOT swap in an OKLCH perceptual-lightness metric
 *  here; OKLCH lightness reads mid-tone saturated inks (e.g. #2563eb≈55) well above
 *  45 so they'd stop lifting and vanish on the dark canvas. OKLCH lightness is for
 *  the Picasso/illustration ramps in color.ts, not for this back-compat lift. */
function darken(doc: Document): Document {
  const lifted = mapDocColors(doc, (c) => {
    if (c.kind === 'url' || c.kind === 'none' || c.kind === 'ref') return c
    const l = lightnessOf(c)
    if (l != null && l < 45) return { kind: 'hex', value: '#f4f4f5' }
    return c
  })
  return ensureBackground(lifted, { kind: 'hex', value: '#0b0b0e' })
}

/** Single-ink monochrome on transparent. */
function monoize(doc: Document, ink: Color = { kind: 'hex', value: '#111111' }): Document {
  const out = mapDocColors(doc, (c) => (c.kind === 'none' ? c : ink))
  out.background = undefined
  return out
}

/** Favicon: the icon only — strip text so the mark reads at tiny sizes. Drops both live `<text>` and
 *  any node tagged `role:'wordmark'` (e.g. an outlined wordmark). RECURSES into construction children
 *  (boolean/offset/extrude/lens) so a wordmark buried inside a construction doesn't silently survive
 *  into the icon-only favicon; a construction left with no children collapses to null. */
function faviconize(doc: Document): Document {
  const stripText = (shape: Shape): Shape | null => {
    if (shape.kind === 'text') return null
    if (shape.role === 'wordmark') return null
    if (shape.kind === 'group') {
      const children = shape.children.map(stripText).filter((c): c is Shape => c != null)
      return { ...shape, children }
    }
    if (shape.kind === 'boolean' || shape.kind === 'lens') {
      const children = shape.children.map(stripText).filter((c): c is Shape => c != null)
      return children.length ? { ...shape, children } : null
    }
    if (shape.kind === 'symmetry' || shape.kind === 'offset' || shape.kind === 'extrude') {
      const child = stripText(shape.child)
      return child ? { ...shape, child } : null
    }
    return shape
  }
  const out = structuredClone(doc)
  out.root = (stripText(out.root) as Document['root']) ?? { kind: 'group', children: [] }
  return out
}

// ---- duotone -------------------------------------------------------------

/**
 * Duotone: collapse the palette with a single `feColorMatrix saturate` on the
 * ROOT GROUP rather than a per-shape color walk. The filter desaturates the
 * whole composited image at once, so it composes with the `mono` mapping
 * without double-applying (mono replaces ink colors; duotone leaves the IR
 * colors intact and lets the filter do the collapse). `compileToSvg` already
 * wraps the body in one outer `<g>` carrying the npMatrix; we wrap that outer
 * group in `filter="url(#duotone)"` so the matrix sees the fully-painted shapes.
 */
const DUOTONE_FILTER =
  '  <defs>\n' +
  '    <filter id="duotone" color-interpolation-filters="sRGB">\n' +
  '      <feColorMatrix type="saturate" values="0.1"/>\n' +
  '    </filter>\n' +
  '  </defs>'

/** Inject the duotone defs + wrap the outer body group in the filter. */
function duotoneSvg(doc: Document): string {
  const svg = compileToSvg(doc).svg
  // Insert the filter defs just after the opening <svg ...> tag, and wrap every
  // top-level body group (the single npMatrix outer <g>) in the filter via a
  // parent <g filter=...>. We do this at the string level because the filter
  // lives on the root group, not on any IR shape.
  const open = svg.indexOf('>') + 1
  const closeIdx = svg.lastIndexOf('</svg>')
  const head = svg.slice(0, open)
  const inner = svg.slice(open, closeIdx)
  const tail = svg.slice(closeIdx)
  return `${head}\n${DUOTONE_FILTER}\n  <g filter="url(#duotone)">${inner}</g>\n${tail}`
}

export function makeVariations(doc: Document): Variation[] {
  const light = ensureBackground(doc, doc.background ?? { kind: 'hex', value: '#ffffff' })
  const variants: Array<{ name: VariationName; doc: Document; svg?: string }> = [
    { name: 'light', doc: light },
    { name: 'dark', doc: darken(doc) },
    { name: 'mono', doc: monoize(doc) },
    { name: 'favicon', doc: faviconize(light) },
    // The IR is unchanged; the feColorMatrix on the root group does the collapse.
    { name: 'duotone', doc, svg: duotoneSvg(doc) },
  ]
  return variants.map((v) => ({ name: v.name, doc: v.doc, svg: v.svg ?? compileToSvg(v.doc).svg }))
}
