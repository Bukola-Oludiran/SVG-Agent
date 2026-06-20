// Construction-guide overlay. Splices grid + symmetry axes + golden rings onto a
// design SVG so the vision critic can judge "centered / symmetric / aligned"
// against VISIBLE references instead of eyeballing. This is what makes the critic
// reliable on exactly the axes the LLM is weakest at.

import { DEFAULT_GRID_DIVISIONS, OVERLAY_GOLDEN_RINGS } from '../coords/space'

export interface GuideOptions {
  /** Unit grid divisions across the canvas. Default 8. */
  grid?: number
  /** Draw the two diagonals. Default true. */
  diagonals?: boolean
  /** Golden-ratio construction rings. Default true. */
  rings?: boolean
  color?: string
  opacity?: number
  /**
   * Which construction overlay to splice. `'rings'` (default) = the golden-ring logo
   * guides (byte-identical to before). `'light'` = the illustration light-direction
   * arrow + depth-order legend (Slice 7).
   */
  kind?: 'rings' | 'light'
  /** Scene light angle (y-up CCW, 0=right, 90=up) for the `'light'` overlay. Default 90. */
  angleDeg?: number
}

/**
 * Build the light-direction overlay <g> for an illustration render: an arrow from
 * the canvas center pointing in the scene-light direction (so the critic can verify
 * highlights sit on the lit side and shadows fall on the far side), plus a small
 * back→front depth-order legend. In pixel/viewBox space (y-down), so the y-up CCW
 * `angleDeg` is flipped on the y axis.
 */
export function lightArrow(size: number, angleDeg = 90, opts: GuideOptions = {}): string {
  const { color = '#ff00aa', opacity = 0.55 } = opts
  const c = size / 2
  const stroke = `stroke="${color}"`
  const rad = (angleDeg * Math.PI) / 180
  // y-up CCW angle → pixel space (y-down): dx = cos, dy = -sin.
  const dx = Math.cos(rad)
  const dy = -Math.sin(rad)
  const len = size * 0.34
  const tipX = c + dx * len
  const tipY = c + dy * len
  // Arrowhead: two short barbs rotated ±150° off the shaft direction.
  const head = size * 0.06
  const barb = (off: number) => {
    const a = Math.atan2(dy, dx) + (off * Math.PI) / 180
    return `${tipX - Math.cos(a) * head} ${tipY - Math.sin(a) * head}`
  }
  const lines: string[] = []
  // Shaft + head.
  lines.push(`<line x1="${c}" y1="${c}" x2="${tipX}" y2="${tipY}" ${stroke} stroke-width="2.5"/>`)
  lines.push(
    `<polyline points="${barb(30)}, ${tipX} ${tipY}, ${barb(-30)}" fill="none" ${stroke} stroke-width="2.5"/>`,
  )
  // Center dot (light origin marker).
  lines.push(`<circle cx="${c}" cy="${c}" r="2.5" fill="${color}"/>`)
  // Tiny "LIGHT" tag at the tip.
  lines.push(
    `<text x="${tipX}" y="${tipY - head}" fill="${color}" font-size="${size * 0.05}" text-anchor="middle">LIGHT</text>`,
  )
  // Depth-order legend (back → front) anchored top-left.
  const lx = size * 0.04
  const ly = size * 0.08
  lines.push(
    `<text x="${lx}" y="${ly}" fill="${color}" font-size="${size * 0.045}" text-anchor="start">depth: back → front</text>`,
  )
  return `<g opacity="${opacity}" stroke-linecap="round">${lines.join('')}</g>`
}

/** Build the overlay <g> (in pixel/viewBox space) for a square canvas of `size`. */
export function guideGroup(size: number, opts: GuideOptions = {}): string {
  const { grid = DEFAULT_GRID_DIVISIONS, diagonals = true, rings = true, color = '#ff00aa', opacity = 0.35 } = opts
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
    for (const r of OVERLAY_GOLDEN_RINGS) {
      lines.push(`<circle cx="${c}" cy="${c}" r="${(size / 2) * r}" fill="none" ${stroke} stroke-width="0.6"/>`)
    }
  }

  // Center dot.
  lines.push(`<circle cx="${c}" cy="${c}" r="2.5" fill="${color}"/>`)

  return `<g opacity="${opacity}" stroke-linecap="round">${lines.join('')}</g>`
}

/** Return a copy of `svg` with construction guides drawn on top. */
export function withGuides(svg: string, size: number, opts: GuideOptions = {}): string {
  const overlay =
    opts.kind === 'light' ? lightArrow(size, opts.angleDeg ?? 90, opts) : guideGroup(size, opts)
  const close = svg.lastIndexOf('</svg>')
  if (close === -1) return svg
  return svg.slice(0, close) + overlay + svg.slice(close)
}
