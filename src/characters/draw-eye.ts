import { z } from 'zod'
import { eyeDrawings } from './eye-drawings'

const length = z.number().positive().finite().max(8192)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const options = z
  .object({
    id: z.string().regex(/^[a-zA-Z][\w-]{0,54}$/),
    x: z.number().finite(),
    y: z.number().finite(),
    rx: length,
    ry: length,
    ink: color.default('#281f3e'),
    white: color.default('#fffaf1'),
    glint: color.default('#8ce6e8'),
    stroke: length.default(3),
    count: z.number().int().min(3).max(32).default(24),
    upperWeight: z.number().min(0.1).max(0.9).default(0.72),
    closeAt: z.number().min(0.5).max(1).default(0.875),
  })
  .strict()

// Draw a round eye in local SVG coordinates. Interpolate both halves of
// the ellipse towards the same smile curve. The liner reuses its exact edge.
export function drawEye(input: z.input<typeof options>) {
  const {
    id,
    x,
    y,
    rx,
    ry,
    ink,
    white,
    stroke,
    glint,
    count,
    upperWeight,
    closeAt,
  } = options.parse(input)
  const poses = Array.from({ length: count }, (_, i) => ({
    target: id + '-pose-' + i,
    closure: i / (count - 1),
    ...(i === count - 1
      ? {}
      : { interior: id + '-inside-' + i, pupil: id + '-pupil-' + i }),
  }))
  const rig = eyeDrawings.parse({ poses, upperWeight, closeAt })
  const f = (n: number) => Number(n.toFixed(5))
  const pt = (a: number, b: number) => f(x + a * rx) + ' ' + f(y + b * ry)
  const dot = (a: number, b: number, r: number, fill: string) =>
    `<circle cx="${f(x + a * rx)}" cy="${f(y + b * ry)}" r="${f(r * rx)}" fill="${fill}"/>`
  const k = 0.55228475
  const parts = poses.map(({ target, closure: t, interior, pupil }, i) => {
    const seam = (2 * upperWeight - 1) * 0.75
    const curve = (sign: number, reverse: boolean) => {
      const dir = reverse ? -1 : 1
      const mid = (1 - t) * sign + seam * t
      const bend = (1 - t) * sign * k + seam * t * 0.6
      return `C${pt(-dir, bend)} ${pt(-dir * k, mid)} ${pt(0, mid)} C${pt(dir * k, mid)} ${pt(dir, bend)} ${pt(dir, 0)}`
    }
    const upper = 'M' + pt(-1, 0) + curve(-1, false)
    const lower = 'M' + pt(1, 0) + curve(1, true)
    const line = (d: string, w: number) =>
      `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${f(w)}" stroke-linecap="round"/>`
    const outline = line(upper, stroke * (1 + t * 0.46))
    let inside = ''
    if (pupil) {
      const path = upper + curve(1, true) + 'Z'
      inside =
        `<defs><clipPath id="${target}-clip"><path d="${path}"/></clipPath></defs>` +
        `<g id="${interior}" clip-path="url(#${target}-clip)">` +
        `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${white}"/>` +
        `<g id="${pupil}" data-motion-units="document">` +
        `<ellipse cx="${x}" cy="${y}" rx="${f(0.61 * rx)}" ry="${f(0.7 * ry)}" fill="${ink}"/>` +
        dot(-0.16, -0.22, 0.19, '#ffffff') +
        dot(0.2, 0.18, 0.093, glint) +
        '</g></g>' +
        line(lower, stroke * (1 - 0.46 * t))
    }
    return `<g id="${target}" opacity="${Number(!i)}">${inside}${outline}</g>`
  })
  return {
    svg: `<g id="${id}">${parts.join('')}</g>`,
    rig,
    pupil: poses[0]!.pupil!,
    socket: id,
  }
}
