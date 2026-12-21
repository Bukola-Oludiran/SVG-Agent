import type { StudyReport } from '../../../src/construction'
import type { Alignment } from '../../../src/construction/alignment'
import {
  add,
  sub,
  camera,
  mix,
  lerp2,
  distance2,
  turn,
  sample,
  type P,
  type V,
} from '../../../src/construction/space'

export const axisColors = { eyes: '#8036b3', shoulders: '#d23817', hips: '#037972', wrists: '#1c509e' }
type Mark = { world: V; page: P; depth: number }
export type Focus = { type: 'axes' | 'check'; name: string }
const white = '#fffdf5'
/** Optional diagnostic view in the lab. Emit numeric geometry only.
 * The worker always returns clean artwork. Axis connectors are straight
 * page chords, including when the lens is curved. */
export function traceView(r: StudyReport, f: Focus, wash = 0.49) {
  if (r.sheet) return ''
  const project = camera(r.camera)
  const parts: string[] = []
  const point = ([x, y]: P) => [Math.round(50000 * (1 + x)) / 100, Math.round(50000 * (1 - y)) / 100]
  const line = (p: P[], color: string, thickness: number, dash = false) => {
    if (!p.every((q) => q?.every(Number.isFinite))) return
    const coords = p.map((q) => point(q).join(',')).join(' ')
    for (const [ink, weight] of [
      [white, thickness + 4],
      [color, thickness],
    ] as const) {
      parts.push(
        `<polyline points="${coords}" stroke="${ink}" stroke-width="${weight}" fill="none" stroke-linecap="round" stroke-linejoin="round"${dash ? ' stroke-dasharray="10 10"' : ''}/>`,
      )
    }
  }
  const dot = (at: P, color: string, size = 7, ring = false) => {
    if (!at || !at.every(Number.isFinite)) return
    const [x, y] = point(at)
    const circle = (ink: string, weight: number, fill = 'none') =>
      parts.push(
        `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}" stroke="${ink}" stroke-width="${weight}"/>`,
      )
    if (ring) {
      circle(white, 7)
      circle(color, 3.5)
    } else circle(white, 4, color)
  }
  function axis(a: P, b: P, color: string, size = 7) {
    if (!a || !b) return
    const extension = 0.09 / Math.max(distance2(a, b), 0.003)
    line([lerp2(a, b, -extension), lerp2(b, a, -extension)], color, 2.6, true)
    line([a, b], color, 5.3)
    dot(a, color, size)
    dot(b, color, size)
  }
  if (f.type === 'axes') {
    const item = r.controls[f.name],
      data = item?.alignment as Alignment | undefined
    if (!item || !data) return ''
    const at = (s: string) => (item[s] as Mark | undefined)?.page
    if (data.body) {
      for (const side of ['left', 'right']) {
        const wrist = at(side + 'Wrist')!,
          k = data.body.wristScale
        dot(wrist, axisColors.wrists, Math.min(54, 21 * (side === k.larger ? k.ratio : 1)), true)
        dot(wrist, axisColors.wrists, 4)
      }
      axis(at('leftShoulder')!, at('rightShoulder')!, axisColors.shoulders)
      axis(at('leftHip')!, at('rightHip')!, axisColors.hips)
    }
    const h = data.body ? 'head-' : ''
    if (data.face) axis(at(h + 'left-eye')!, at(h + 'right-eye')!, axisColors.eyes, 5.5)
  } else {
    const test = r.checks.find((t) => t.id === f.name)
    if (!test) return ''
    const pts = test.pins.map((path) => {
      const [id, key] = path.split('/')
      return r.controls[id!]?.[key!] as Mark
    })
    if (pts.some((m) => !m?.page || !m.world)) return ''
    const [a, b, d, e] = pts as [Mark, Mark, Mark, Mark]
    const pick = test.within === false ? axisColors.shoulders : axisColors.hips
    if (test.cylinder) {
      const { center, closest } = test.cylinder
      const spoke = sub(closest, center),
        direction = sub(d.world, b.world)
      line([b.page, d.page], axisColors.wrists, 3, true)
      const ring = sample(56, (t) => add(center, turn(spoke, direction, 360 * t)))
      if (project.ortho || ring.every((q) => project.depth(q) > project.lens.near)) {
        line(
          ring.map((q) => project.plot(q)),
          axisColors.wrists,
          3.4,
        )
        const contact = project.plot(closest)
        line([project.plot(center), contact, a.page], pick, 4)
        dot(contact, pick, 22, true)
      }
      dot(a.page, pick)
    } else if (test.kind === 'support' && test.support) {
      const end = add(d.world, sub(e.world, b.world))
      if (project.ortho || project.depth(end) > project.lens.near) {
        const corners = [b.world, d.world, end, e.world, b.world]
        line(
          corners
            .slice(1)
            .flatMap((q, i) =>
              Array.from({ length: 17 }, (_, j) => project.plot(mix(corners[i]!, q, j / 16))),
            ),
          axisColors.wrists,
          3,
          true,
        )
      }
      const foot = project.plot(test.support.closest)
      line([a.page, foot], pick, 4)
      dot(foot, pick, 22, true)
      dot(a.page, pick)
    } else {
      if (test.kind === 'angle') line([a.page, d.page, b.page], pick, 4.4)
      else line([a.page, b.page], pick, 4.4)
      if (test.kind === 'ratio') line([d.page, e.page], axisColors.wrists, 4.4)
      pts.forEach((p, i) => dot(p.page, i >= 2 && test.kind === 'ratio' ? axisColors.wrists : pick))
      if (distance2(a.page, b.page) < 0.028) dot(b.page, pick, 22, true)
    }
  }
  if (!parts.length) return ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><rect width="1000" height="1000" fill="${white}" opacity="${Number(wash)}"/>${parts.join('')}</svg>`
}
