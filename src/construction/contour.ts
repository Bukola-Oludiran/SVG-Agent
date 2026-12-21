import { type V, type P, sub, dist, dot, norm, det, range, cross, length } from './space'

/** Express a simple planar outline in its own frame. Retain the original
 * 3D vertices for drawing, including when the plane is seen edge-on. */
export function flatOutline(points: V[]) {
  const ps = dist(points[0]!, points.at(-1)!) < 1e-10 ? points.slice(0, -1) : points
  const origin = ps[0]!
  if (ps.length < 3) throw Error('Fill needs at least three distinct vertices')
  const longest = (vs: V[]) => vs.reduce((a, b) => (length(a) >= length(b) ? a : b))
  const local = ps.map((q) => sub(q, origin)),
    u = longest(local),
    size = length(u)
  const perpendicular = longest(local.map((q) => cross(u, q)))
  if (length(perpendicular) < 1e-9) throw Error('Fill needs a plane with nonzero area')
  const x = norm(u),
    z = norm(perpendicular),
    y = cross(z, x)
  if (local.some((p) => Math.abs(dot(z, p)) > size * 1e-7))
    throw Error('Keep fill points on one plane. Use a patch for a folded surface.')
  const projected = local.map((v): P => [dot(v, x), dot(v, y)])
  return { points: ps, normal: z, faces: triangulate(projected) }
}

/** Ear clipping for simple concave fills. Scale before orientation and
 * segment tests, so different drawing units give the same result. */
export function triangulate(outline: P[]) {
  const n = outline.length
  if (n < 3 || n > 640) throw Error('Choose 3 to 640 samples around a filled outline')
  const xs = outline.map((p) => p[0]),
    ys = outline.map((p) => p[1])
  const low = Math.min(...xs),
    bottom = Math.min(...ys),
    size = Math.max(Math.max(...xs) - low, Math.max(...ys) - bottom)
  if (!size) throw Error('A contour needs nonzero area')
  const ps = outline.map(([x, y]): P => [(x - low) / size, (y - bottom) / size])
  const eps = 1e-13
  const between = (x: number, a: number, b: number) => x >= Math.min(a, b) - eps && x <= Math.max(a, b) + eps
  const touches = (a: P, b: P, p: P) =>
    between(p[0], a[0], b[0]) && between(p[1], a[1], b[1]) && Math.abs(det(a, b, p)) <= eps
  const invalid = () => Error('Use a simple perimeter without repeated points or crossing edges')
  for (let i = 0; i < n; i++) {
    const a = ps[i]!,
      b = ps[(i + 1) % n]!,
      c = ps[(i + 2) % n]!
    if (touches(a, b, c) || touches(b, c, a)) throw invalid()
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue
      const u = ps[j]!,
        v = ps[(j + 1) % n]!
      if (
        touches(a, b, u) ||
        touches(a, b, v) ||
        touches(u, v, a) ||
        touches(u, v, b) ||
        (det(a, b, u) * det(a, b, v) < 0 && det(u, v, a) * det(u, v, b) < 0)
      )
        throw invalid()
    }
  }
  const area = ps.reduce((t, p, i) => t + det([0, 0], p, ps[(i + 1) % n]!), 0)
  if (Math.abs(area) < eps) throw invalid()
  const indices = range(n, (i) => i),
    out: number[][] = []
  if (area < 0) indices.reverse()
  while (indices.length > 3) {
    const m = indices.length
    const i = indices.findIndex((j, i) => {
      const a = ps[indices[(i + m - 1) % m]!]!,
        b = ps[j]!,
        c = ps[indices[(i + 1) % m]!]!
      return (
        det(a, b, c) > eps &&
        !indices.some((k) => {
          const q = ps[k]!
          return (
            q !== a &&
            q !== b &&
            q !== c &&
            det(a, b, q) >= -eps &&
            det(b, c, q) >= -eps &&
            det(c, a, q) >= -eps
          )
        })
      )
    })
    if (i < 0) throw invalid()
    out.push([indices[(i + m - 1) % m]!, indices[i]!, indices[(i + 1) % m]!])
    indices.splice(i, 1)
  }
  return [...out, indices]
}
