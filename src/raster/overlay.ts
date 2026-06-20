// Construction-guide overlay. Splices grid + symmetry axes + golden rings onto a
// design SVG so the vision critic can judge "centered / symmetric / aligned"
// against VISIBLE references instead of eyeballing. This is what makes the critic
// reliable on exactly the axes the LLM is weakest at.

export interface GuideOptions {
  /** Unit grid divisions across the canvas. Default 8. */
  grid?: number
  /** Draw the two diagonals. Default true. */
  diagonals?: boolean
  /** Golden-ratio construction rings. Default true. */
  rings?: boolean
  color?: string
  opacity?: number
}

/** Build the overlay <g> (in pixel/viewBox space) for a square canvas of `size`. */
export function guideGroup(size: number, opts: GuideOptions = {}): string {
  const { grid = 8, diagonals = true, rings = true, color = '#ff00aa', opacity = 0.35 } = opts
  const c = size / 2
  const lines: string[] = []
  const stroke = `stroke="${color}"`

  // Unit grid.
  for (let i = 1; i < grid; i++) {
    const p = (size / grid) * i
    const major = i === grid / 2
    const w = major ? 1.5 : 0.6
    lines.push(`<line x1="${p}" y1="0" x2="${p}" y2="${size}" stroke="${color}" stroke-width="${w}"/>`)
    lines.push(`<line x1="0" y1="${p}" x2="${size}" y2="${p}" stroke="${color}" stroke-width="${w}"/>`)
  }

  // Center cross (emphasized).
  lines.push(`<line x1="${c}" y1="0" x2="${c}" y2="${size}" ${stroke} stroke-width="1.5"/>`)
  lines.push(`<line x1="0" y1="${c}" x2="${size}" y2="${c}" ${stroke} stroke-width="1.5"/>`)

  if (diagonals) {
    lines.push(`<line x1="0" y1="0" x2="${size}" y2="${size}" ${stroke} stroke-width="0.6"/>`)
    lines.push(`<line x1="${size}" y1="0" x2="0" y2="${size}" ${stroke} stroke-width="0.6"/>`)
  }

  if (rings) {
    for (const r of [0.382, 0.618, 0.8]) {
      lines.push(`<circle cx="${c}" cy="${c}" r="${(size / 2) * r}" fill="none" ${stroke} stroke-width="0.6"/>`)
    }
  }

  // Center dot.
  lines.push(`<circle cx="${c}" cy="${c}" r="2.5" fill="${color}"/>`)

  return `<g opacity="${opacity}" stroke-linecap="round">${lines.join('')}</g>`
}

/** Return a copy of `svg` with construction guides drawn on top. */
export function withGuides(svg: string, size: number, opts: GuideOptions = {}): string {
  const overlay = guideGroup(size, opts)
  const close = svg.lastIndexOf('</svg>')
  if (close === -1) return svg
  return svg.slice(0, close) + overlay + svg.slice(close)
}
