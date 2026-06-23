// Vendored OFL font set for Sanji's outlined-text engine. Bundling fixed font BYTES is what makes
// glyph outlining deterministic (same IR → byte-identical SVG, the invariant the self-critique loop
// rests on). All four families are OFL-1.1 with embedding + outlining rights, so logo output is
// commercially clean. `font` in the IR is a closed key into this registry — never a free CSS string.

// The closed registry keys, as runtime arrays so the IR type AND the zod enum derive from ONE source
// (a hand-written union + a separate z.enum would silently drift). `as const` → exact literal types.
export const FONT_NAMES = ['grotesk', 'serif', 'mono', 'display'] as const
export type FontName = (typeof FONT_NAMES)[number]
export const FONT_WEIGHTS = ['regular', 'bold'] as const
export type FontWeight = (typeof FONT_WEIGHTS)[number]

export interface FontEntry {
  family: string
  /** Vendored file per weight; `null` ⇒ falls back to regular (e.g. the variable display face). */
  files: Record<FontWeight, string | null>
  license: 'OFL-1.1'
  source: string
}

export const FONTS: Record<FontName, FontEntry> = {
  grotesk: {
    family: 'Inter',
    files: { regular: 'Inter-Regular.ttf', bold: 'Inter-Bold.ttf' },
    license: 'OFL-1.1',
    source: 'github.com/rsms/inter (v4.1, extras/ttf)',
  },
  serif: {
    family: 'Source Serif 4',
    files: { regular: 'SourceSerif4-Regular.ttf', bold: 'SourceSerif4-Bold.ttf' },
    license: 'OFL-1.1',
    source: 'github.com/adobe-fonts/source-serif (release/TTF)',
  },
  mono: {
    family: 'JetBrains Mono',
    files: { regular: 'JetBrainsMono-Regular.ttf', bold: 'JetBrainsMono-Bold.ttf' },
    license: 'OFL-1.1',
    source: 'github.com/JetBrains/JetBrainsMono (master/fonts/ttf)',
  },
  display: {
    family: 'Big Shoulders Display',
    // Variable file used at its default instance; a static Bold is a follow-up. Bytes are fixed,
    // so output is still deterministic (the default-instance selection is part of the pinned file).
    files: { regular: 'BigShouldersDisplay.ttf', bold: null },
    license: 'OFL-1.1',
    source: 'github.com/google/fonts (ofl/bigshouldersdisplay)',
  },
}

/** sha256 of each vendored file — a CI guard so an accidental font swap / version bump fails LOUD
 *  (an unchanged hash that silently re-baselines every golden is the determinism nightmare). */
export const FONT_SHA256: Readonly<Record<string, string>> = {
  'Inter-Regular.ttf': '40d692fce188e4471e2b3cba937be967878f631ad3ebbbdcd587687c7ebe0c82',
  'Inter-Bold.ttf': '288316099b1e0a47a4716d159098005eef7c0066921f34e3200393dbdb01947f',
  'SourceSerif4-Regular.ttf': 'e5a4ee6a3d87bb9024796be390c6771e2a0eb1883dae25effaf57ca01668e24b',
  'SourceSerif4-Bold.ttf': '7cf4f4e1ad74f45058d5bc61716b82560442fbdcd9d3654d2dea96bf6c683d86',
  'JetBrainsMono-Regular.ttf': 'e6fd0d7e91550b3ed2b735d4312474362c4716edc4fc0577a0f61ed782d5aed1',
  'JetBrainsMono-Bold.ttf': 'd22c4f3821d725eb01210d278d95dfcfcaadc34699a06658d47c8a5cc5830ada',
  'BigShouldersDisplay.ttf': '60e208dc276a1c35fc5b62e94f9fb959c40c11783a9eb7548175c14b1fbeb720',
}
