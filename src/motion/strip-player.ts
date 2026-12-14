import type { Sample } from './types'

type Point = [number, number]
// A profile encodes a closed outline in strip coordinates. Station 1 is
// joint 1. The second coordinate is distance along the local normal.
export function stripPath(joints: Point[], profile: Point[]) {
  const n = joints.length - 1
  const tangent = joints.map(([x, y], i) => {
    const [a, b] = joints[i - 1] ?? [x, y],
      [c, d] = joints[i + 1] ?? [x, y]
    const scale = i && i < n ? 0.5 : 1
    return [(c - a) * scale, (d - b) * scale] as Point
  })
  function xy(station: number, offset: number) {
    const i = Math.max(0, Math.min(n - 1, Math.floor(station)))
    const u = station - i
    const [x, y] = joints[i]!,
      [a, b] = joints[i + 1]!,
      [dx, dy] = tangent[i]!,
      [ex, ey] = tangent[i + 1]!
    // Cubic Hermite interpolation keeps the tangent continuous at each joint.
    const h = u * u * (3 - 2 * u),
      s = u * (1 - u) ** 2,
      t = u * u * (u - 1)
    const vx =
      6 * u * (1 - u) * (a - x) +
      (1 - u) * (1 - 3 * u) * dx +
      u * (3 * u - 2) * ex
    const vy =
      6 * u * (1 - u) * (b - y) +
      (1 - u) * (1 - 3 * u) * dy +
      u * (3 * u - 2) * ey
    const k = offset / Math.max(0.00001, Math.hypot(vx, vy))
    return [
      x + h * (a - x) + s * dx + t * ex - k * vy,
      y + h * (b - y) + s * dy + t * ey + k * vx,
    ]
      .map((v) => +v.toFixed(3))
      .join(' ')
  }
  const points: string[] = []
  profile.forEach(([u, v], i) => {
    const [a, b] = profile[(i + 1) % profile.length]!
    const count = Math.max(1, Math.ceil(Math.abs(a - u) * 8))
    for (let j = 0; j < count; j++)
      points.push(xy(u + ((a - u) * j) / count, v + ((b - v) * j) / count))
  })
  return 'M' + points.join('L') + 'Z'
}
function pairs(source: string) {
  const numbers = source.trim().split(/[ ,]+/).map(Number)
  if (
    numbers.length % 2 ||
    numbers.length > 512 ||
    numbers.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)
  )
    throw Error('Invalid strip coordinates')
  const pairs: Point[] = []
  for (let i = 0; i < numbers.length; i += 2)
    pairs.push([numbers[i]!, numbers[i + 1]!])
  return pairs
}
export function bindStrips(svg: SVGSVGElement) {
  const strips = Array.from(
    svg.querySelectorAll('g[data-motion-strip]'),
    (el) => {
      const targets = el.getAttribute('data-motion-strip')!.trim().split(/\s+/)
      const end = pairs(el.getAttribute('data-strip-tip') ?? '')
      if (!targets[0] || targets.length > 16 || end.length !== 1)
        throw Error('Invalid motion strip')
      const paths = Array.from(
        el.querySelectorAll('path[data-strip-profile]'),
        (path) => {
          const profile = pairs(path.getAttribute('data-strip-profile')!)
          if (
            profile.length < 3 ||
            profile.some(([u]) => u < 0 || u > targets.length)
          )
            throw Error('Invalid strip profile')
          return { path, profile, d: path.getAttribute('d') ?? '' }
        },
      )
      return { targets, end: end[0]!, paths }
    },
  )
  return {
    restore() {
      for (const { paths } of strips)
        for (const { path, d } of paths) path.setAttribute('d', d)
    },
    render(groups: Map<string, Sample[]>) {
      for (const { targets, end, paths } of strips) {
        const points: Point[] = []
        for (const target of targets) {
          const pose = groups.get(target)
          const rotation = pose?.find((s) => s.property === 'rotation'),
            p = rotation?.pivot
          if (
            !pose ||
            !rotation ||
            p?.kind !== 'point' ||
            p.space !== 'document'
          )
            break
          const x = p.x + (pose.find((s) => s.property === 'x')?.value ?? 0)
          const y = p.y - (pose.find((s) => s.property === 'y')?.value ?? 0)
          points.push([x, y])
          if (points.length === targets.length) {
            const a = (rotation.value * Math.PI) / 180,
              dx = end[0] - p.x,
              dy = end[1] - p.y
            points.push([
              x + dx * Math.cos(a) - dy * Math.sin(a),
              y + dx * Math.sin(a) + dy * Math.cos(a),
            ])
          }
        }
        if (points.length === targets.length + 1)
          for (const { path, profile } of paths)
            path.setAttribute('d', stripPath(points, profile))
      }
    },
  }
}
