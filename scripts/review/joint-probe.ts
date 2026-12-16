import type { JointJob } from '../../src/characters/joint-coverage'
import type { Point } from '../../src/motion/spaces'
function part(name: string) {
  const n = window.traceSession.target(name)
  if (!n) throw Error('Missing or ambiguous ' + name)
  return n
}
function matrix(el: SVGGraphicsElement) {
  const m = el.getScreenCTM()
  if (!m || !Number.isFinite(m.inverse().a))
    throw Error('Unknown transform ' + el.id)
  return m
}
function point(p: Point, m: DOMMatrix): Point {
  const q = new DOMPoint(...p).matrixTransform(m)
  return [q.x, q.y]
}
function filled(el: SVGGraphicsElement) {
  const nodes = [el, ...Array.from(el.querySelectorAll('*'))]
  const shapes = []
  for (const n of nodes) {
    if (!(n instanceof SVGGeometryElement)) continue
    const css = getComputedStyle(n)
    if (css.fill === 'none' || Number(css.fillOpacity) === 0) continue
    let active = true
    for (
      let a: Element | null = n;
      a instanceof SVGElement;
      a = a.parentElement
    ) {
      const s = getComputedStyle(a)
      if (
        s.display === 'none' ||
        s.visibility !== 'visible' ||
        !Number(s.opacity)
      ) {
        active = false
        break
      }
      if (
        s.clipPath !== 'none' ||
        s.maskImage !== 'none' ||
        s.filter !== 'none'
      )
        throw Error('Unsupported clipped, masked or filtered joint')
    }
    if (active) shapes.push({ n, inverse: matrix(n).inverse() })
  }
  if (!shapes.length) throw Error('Missing visible fill on ' + el.id)
  return shapes
}
function section(el: SVGGraphicsElement, [a, b]: [Point, Point]) {
  if (!(el instanceof SVGGeometryElement)) throw Error('Expected palm contour')
  let samples = 0
  const count = 256
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    if (
      el.isPointInFill(
        new DOMPoint(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
      )
    )
      samples++
  }
  return (samples / count) * Math.hypot(b[0] - a[0], b[1] - a[1])
}
export function inspect(job: JointJob) {
  const strips = job.strips.map((s) => {
    const front = part(s.front)
    const m = matrix(front)
    const points = Array.from({ length: s.count }, (_, i) => {
      const t = i / (s.count - 1)
      return point(
        [
          s.from[0] + (s.to[0] - s.from[0]) * t,
          s.from[1] + (s.to[1] - s.from[1]) * t,
        ],
        m,
      )
    })
    try {
      const under = part(s.under)
      if (front.contains(under) || under.contains(front))
        throw Error('Choose separate drawings')
      const above = Boolean(
        under.compareDocumentPosition(front) & Node.DOCUMENT_POSITION_FOLLOWING,
      )
      const first = filled(front),
        second = filled(under)
      const hits = points.map((q) =>
        [first, second].every((set) =>
          set.some(({ n, inverse }) =>
            n.isPointInFill(new DOMPoint(...q).matrixTransform(inverse)),
          ),
        ),
      )
      const count = hits.filter(Boolean).length
      const i = Math.floor((hits.length - s.middle) / 2)
      const middle = hits.slice(i, i + s.middle).every(Boolean)
      const ends =
        hits.slice(0, s.ends).some(Boolean) && hits.slice(-s.ends).some(Boolean)
      const issue = !above
        ? 'Wrong layer order'
        : !middle
          ? 'Open centre'
          : !ends
            ? 'Open end'
            : count < s.minimum
              ? 'Short overlap'
              : ''
      return { name: s.name, points, hits, count, above, issue, ok: !issue }
    } catch (e) {
      return {
        name: s.name,
        points,
        hits: [],
        count: 0,
        above: false,
        issue: (e as Error).message,
        ok: false,
      }
    }
  })
  const arm = job.arm,
    neck = job.neck
  const hand = arm ? part(arm.palmPath) : undefined
  const dims =
    arm && hand
      ? [
          section(hand, arm.breadth),
          section(hand, arm.depth),
          part(arm.thumb).getBBox().width,
          part(arm.thumb).getBBox().height,
        ]
      : []
  const targets = [
    ...(neck ? [neck.jaw, neck.collar] : []),
    ...(arm ? [arm.upper, arm.forearm, arm.cuff, arm.hand, arm.thumb] : []),
  ]
  const transforms = targets.flatMap((id) => {
    const m = matrix(part(id))
    return [m.a, m.b, m.c, m.d, m.e, m.f]
  })
  // Check that an authored index still draws ink at the driven pad.
  let padPainted: boolean | undefined
  if (arm?.dorsal && arm.reach) {
    const pad = point(arm.reach.pad, matrix(part(arm.reach.finger)))
    padPainted = filled(part(arm.dorsal.index)).some(({ n, inverse }) => {
      const pt = new DOMPoint(...pad).matrixTransform(inverse)
      return (
        n.isPointInFill(pt) ||
        (getComputedStyle(n).stroke !== 'none' && n.isPointInStroke(pt))
      )
    })
  }
  return { strips, dims, transforms, padPainted }
}
