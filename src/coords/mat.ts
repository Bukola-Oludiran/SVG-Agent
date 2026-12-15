// Minimal 2×3 affine matrix in SVG convention:
//   x' = a*x + c*y + e
//   y' = b*x + d*y + f
// i.e. SVG `matrix(a, b, c, d, e, f)`.
//
// The whole coordinate/symmetry system rests on this: symmetry operations and
// group transforms compose as matrices in the normalized (center-origin, y-up)
// space, then a single normalized→pixel map converts to SVG space. Doing it as
// matrices makes symmetry exact and general across every primitive type.

export type Mat = readonly [number, number, number, number, number, number]
export type Vec2 = { x: number; y: number }

export const IDENT: Mat = [1, 0, 0, 1, 0, 0]

/** Compose: `mul(A, B)` applies B first, then A. */
export function mul(A: Mat, B: Mat): Mat {
  const [a1, b1, c1, d1, e1, f1] = A
  const [a2, b2, c2, d2, e2, f2] = B
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

/** Compose a chain left-to-right: `compose(A, B, C)` = A∘B∘C (C applied first). */
export function compose(...ms: Mat[]): Mat {
  return ms.reduce((acc, m) => mul(acc, m), IDENT)
}

export function apply(m: Mat, p: Vec2): Vec2 {
  const [a, b, c, d, e, f] = m
  return { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f }
}

export function translate(tx: number, ty: number): Mat {
  return [1, 0, 0, 1, tx, ty]
}

export function scale(sx: number, sy: number = sx): Mat {
  return [sx, 0, 0, sy, 0, 0]
}

/** Rotation by `deg`, counter-clockwise (standard math convention, y-up). */
export function rotate(deg: number): Mat {
  const r = (deg * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  return [cos, sin, -sin, cos, 0, 0]
}

/** Rotation about a pivot point `p`. */
export function rotateAround(deg: number, p: Vec2): Mat {
  return compose(translate(p.x, p.y), rotate(deg), translate(-p.x, -p.y))
}

export function invert(m: Mat): Mat {
  const [a, b, c, d, e, f] = m
  const det = a * d - b * c
  if (Math.abs(det) < 1e-12) throw new Error('non-invertible matrix')
  const ia = d / det
  const ib = -b / det
  const ic = -c / det
  const id = a / det
  return [ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)]
}

export function isIdentity(m: Mat, eps = 1e-9): boolean {
  const [a, b, c, d, e, f] = m
  return (
    Math.abs(a - 1) < eps &&
    Math.abs(b) < eps &&
    Math.abs(c) < eps &&
    Math.abs(d - 1) < eps &&
    Math.abs(e) < eps &&
    Math.abs(f) < eps
  )
}

/** Round near-integers and trim float noise for compact, stable SVG output. */
export function fmt(n: number, places = 3): number {
  const r = Math.round(n * 10 ** places) / 10 ** places
  return Object.is(r, -0) ? 0 : r
}

export function toSvgMatrix(m: Mat): string {
  // Keep the canonical bytes of ordinary artwork. At small scales four
  // decimals can lose more than 0.05% of a column or collapse it entirely.
  const small = Math.min(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])) < 0.1
  const values = m.map(n => small ? Number(n.toPrecision(13)) : fmt(n, 4))
  return `matrix(${values.join(' ')})`
}
