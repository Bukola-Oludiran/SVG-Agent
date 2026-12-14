import type { ReachAction } from './ik'

export function contactGap(
  actual: { x: number; y: number },
  target: { x: number; y: number },
) {
  const gap = Math.hypot(actual.x - target.x, actual.y - target.y)
  if (!Number.isFinite(gap)) throw Error('Invalid contact measurement')
  return gap
}

// Call at rest. Use the browser's composed SVG transforms, independent of the
// solver's parent matrices. All errors below are measured in document pixels.
export function measureContacts(
  svg: SVGSVGElement,
  action: ReachAction,
  seek: (seconds: number) => void,
) {
  const byId = (id: string) => {
    const node = Array.from(
      svg.querySelectorAll<SVGGraphicsElement>('[id]'),
    ).find((el) => el.id === id)
    if (!node?.getScreenCTM) throw Error('Missing contact landmark ' + id)
    return node
  }
  const local = (node: SVGGraphicsElement, point: [number, number]) =>
    new DOMPoint(...point)
      .matrixTransform(svg.getScreenCTM()!)
      .matrixTransform(node.getScreenCTM()!.inverse())
  const documentPoint = (node: SVGGraphicsElement, point: DOMPoint) =>
    point
      .matrixTransform(node.getScreenCTM()!)
      .matrixTransform(svg.getScreenCTM()!.inverse())
  const limb = byId(action.lower),
    tip = local(limb, action.chain.tip)
  const regions = [
    ...(action.plants ?? []).map((p) => ({ ...p, kind: 'plant' as const })),
    ...(action.grip ? [{ ...action.grip, kind: 'grip' as const }] : []),
  ]
  const prop = action.grip ? byId(action.grip.target) : undefined
  const handle =
    action.grip && prop ? local(prop, action.grip.handle) : undefined
  return regions.map((r) => {
    let maxGap = 0,
      worstFrame = r.start,
      checked = 0
    // Include quarter-frame seeks inside the interval at pickup and release.
    const times = new Set<number>()
    for (let f = r.start; f < r.end; f++) times.add(f)
    for (const fraction of [0.25, 0.5, 0.75]) {
      times.add(r.start + fraction)
      if (r.end <= (action.keys.at(-1)?.frame ?? 0)) times.add(r.end - fraction)
    }
    for (const frame of [...times].sort((a, b) => b - a)) {
      seek(frame / action.fps)
      const actual = documentPoint(limb, tip)
      const target =
        r.kind === 'plant'
          ? new DOMPoint(...r.point)
          : documentPoint(prop!, handle!)
      const gap = contactGap(actual, target)
      if (gap > maxGap) {
        maxGap = gap
        worstFrame = frame
      }
      checked++
    }
    return {
      kind: r.kind,
      start: r.start,
      end: r.end,
      checked,
      maxGapDocumentPx: maxGap,
      worstFrame,
      ok: maxGap <= 1,
    }
  })
}
