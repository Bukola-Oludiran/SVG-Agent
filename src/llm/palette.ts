// Deterministic legibility guarantee for the PLAN stage.
//
// Today the planner asks the LLM to *invent* contrasting hex and the critic eyeballs contrast. This
// REPAIRS the result only when it actually fails WCAG, so a spec that is already legible is returned
// unchanged. It never removes the LLM's brand colors — it adds (or, only when the palette is full,
// swaps the least-useful entry for) the minimum needed so at least one palette ink clears AA body-text
// contrast (4.5) against the chosen background. Pure + deterministic.

import type { DesignSpec } from './schemas'
import { contrastRatio, pickInk } from '../compile/color'

const AA_BODY = 4.5
const PALETTE_MAX = 6 // mirrors DesignSpecSchema.palette.max(6)

/** Guarantee the DesignSpec's palette has at least one ink that clears AA contrast vs its background.
 *  No-op when one already does (returns the same spec); otherwise inserts a derived legible ink. */
export function ensureLegiblePalette(spec: DesignSpec): DesignSpec {
  const bg = spec.background
  if (spec.palette.some((p) => contrastRatio(p.hex, bg) >= AA_BODY)) return spec

  const entry = { name: 'ink', hex: pickInk(bg) }
  const palette = [...spec.palette]
  if (palette.length < PALETTE_MAX) {
    palette.push(entry)
  } else {
    // Full: replace the entry with the WORST contrast against bg (the least useful as an ink).
    let worst = 0
    let worstC = Infinity
    palette.forEach((p, i) => {
      const c = contrastRatio(p.hex, bg)
      if (c < worstC) {
        worstC = c
        worst = i
      }
    })
    palette[worst] = entry
  }
  return { ...spec, palette }
}
