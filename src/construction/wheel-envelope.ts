/** A conservative cylinder around a tire of outer radius r and half
 * breadth b. The wheel steers about the vertical axis through its hub.
 * Its spindle can travel vertically by h in either direction. These
 * dimensions describe a drawing guide, not a suspension simulation.
 *
 * At a radial coordinate x in [0,r] the projected horizontal extent is
 * x cos(a) + b sin(a). For variable steering it peaks at min(a,atan(b/x)).
 * Beyond that threshold the squared radius falls with increasing x.
 * Below it the derivative of the squared radius decreases monotonically.
 * Bisect its zero to include the simultaneous turn and vertical travel. */
export function wheelEnvelope(r: number, width: number, h: number, degrees: number) {
  if (
    !(r > 0 && width > 0 && h >= 0 && Math.abs(degrees) <= 90) ||
    ![r, width, h, degrees].every(Number.isFinite)
  )
    throw Error('Choose positive wheel dimensions, nonnegative travel and up to 90° of steering')
  const b = width / 2,
    a = (Math.abs(degrees) * Math.PI) / 180
  const c = Math.cos(a),
    s = Math.sin(a)
  const along = Math.min(a, Math.atan2(b, r)),
    across = Math.min(a, Math.atan2(r, b))
  const horizontal = r * Math.cos(along) + b * Math.sin(along)
  const lateral = r * Math.sin(across) + b * Math.cos(across)
  let lo = 0,
    hi = Math.min(r, s ? (b * c) / s : 0)
  for (let i = 0; i < 52; i++) {
    const x = (lo + hi) / 2,
      y = Math.sqrt(Math.max(0, r * r - x * x))
    if ((b * c * s - x * s * s) * y > h * x) lo = x
    else hi = x
  }
  const x = (lo + hi) / 2,
    y = Math.sqrt(Math.max(0, r * r - x * x))
  const witness: [number, number] = [x * c + b * s, y + h]
  return { horizontal, lateral, witness, radius: Math.hypot(...witness) }
}
