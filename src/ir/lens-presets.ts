// Named optical presets for the `lens` (loupe) primitive — the SVG/vector twin of Scopper's
// `lens-presets.ts`. The lens SHAPE already exposes the glass character as raw fields
// (`meniscus` / `glint` / `vignette`); these presets give that vocabulary NAMES so the model can
// author "a jeweler's loupe" instead of guessing three numbers — the same authorability win the
// Scopper lens presets deliver for cinematography.
//
// Scope: a preset only supplies the OPTICAL look (meniscus / glint / vignette). The GEOMETRY of the
// loupe — where it sits and how much it enlarges (`center` / `radius` / `magnify`) — is always the
// author's call, so those stay required fields the preset never touches.
//
// Applied as a DEFAULTS layer in `lowerLens` (explicit field > preset > hardcoded default), so an
// absent preset leaves lowering byte-identical and an explicit `vignette="0"` still wins over a
// vignette-heavy preset.

import type { LensShape } from './types'

/** The optical fields a preset may fill. Geometry (center/radius/magnify) is never preset-driven. */
export type LensOptics = Partial<Pick<LensShape, 'meniscus' | 'glint' | 'vignette'>>

export const LENS_PRESET_NAMES = [
  'loupe', // clean reading loupe — glass, faint rim
  'jeweler', // high-drama macro — strong rim darkening
  'bubble', // glassy sphere — soft rim, full glints
  'crystal', // crystal-ball — heavy rim
  'flat', // pure geometric magnifier — no glass at all
  'spotlight', // vignette-forward, no glint — draws the eye inward
] as const

export type LensPresetName = (typeof LENS_PRESET_NAMES)[number]

export const LENS_PRESETS: Readonly<Record<LensPresetName, Readonly<LensOptics>>> = {
  loupe: { meniscus: true, glint: true, vignette: 0.1 },
  jeweler: { meniscus: true, glint: true, vignette: 0.4 },
  bubble: { meniscus: true, glint: true, vignette: 0.25 },
  crystal: { meniscus: true, glint: true, vignette: 0.55 },
  flat: { meniscus: false, glint: false, vignette: 0 },
  spotlight: { meniscus: true, glint: false, vignette: 0.45 },
}

/** Resolve a preset name to its optical fields. Unknown / absent → `{}` (no defaults applied). */
export function lensPreset(name: string | undefined): Readonly<LensOptics> {
  if (!name) return {}
  return (LENS_PRESETS as Record<string, Readonly<LensOptics>>)[name] ?? {}
}
