// SVG → PNG via resvg-js (no browser). Used to give the vision critic something
// to look at. resvg loads system fonts for <text>; if a brief leans on exotic
// fonts, the proportional-font/Playwright path is the accuracy fallback (P-later).

import { Resvg } from '@resvg/resvg-js'

export interface RasterizeOptions {
  /** Output width in px; height follows the SVG viewBox aspect ratio. Default 512. */
  width?: number
  /** Background painted under the SVG (e.g. for transparent designs). */
  background?: string
  /** resvg font config. Default `{ loadSystemFonts: true }` (back-compat — existing pixels unchanged).
   *  Outlined text (kind:'outlineText') lowers to a geometry `path` and renders IDENTICALLY regardless
   *  of this — pass `{ loadSystemFonts: false }` to PROVE that font-independence, or point `fontFiles`
   *  at the vendored faces (see type/glyphs.vendoredFontFiles) so the live `<text>` draft + the critic
   *  see the same faces the glyph engine outlines. */
  fonts?: { loadSystemFonts?: boolean; fontFiles?: string[]; defaultFontFamily?: string }
}

export function rasterize(svg: string, opts: RasterizeOptions = {}): Uint8Array {
  const f = opts.fonts
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: opts.width ?? 512 },
    ...(opts.background ? { background: opts.background } : {}),
    font: {
      loadSystemFonts: f?.loadSystemFonts ?? true,
      ...(f?.fontFiles ? { fontFiles: f.fontFiles } : {}),
      ...(f?.defaultFontFamily ? { defaultFontFamily: f.defaultFontFamily } : {}),
    },
  })
  return resvg.render().asPng()
}

/** PNG as a base64 data URL (for embedding in a vision prompt or an <img>). */
export function rasterizeToDataUrl(svg: string, opts: RasterizeOptions = {}): string {
  const png = rasterize(svg, opts)
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`
}
