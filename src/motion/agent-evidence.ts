export interface EvidencePoint {
  x: number
  y: number
}
export interface PoseEvidence {
  time: number
  parts: Record<string, EvidencePoint[]>
  joints: Record<string, { part: EvidencePoint; anchor: EvidencePoint }>
}
export interface JointCheck {
  id: string
  part: string
  anchor: string
  partPoint: [number, number]
  anchorPoint: [number, number]
}
const distance = (a: EvidencePoint, b: EvidencePoint) =>
  Math.hypot(a.x - b.x, a.y - b.y)
/** Measurements describe sampled landmarks, not a perceptual score or continuous-time proof. */
export function summarizeEvidence(rest: PoseEvidence, frames: PoseEvidence[]) {
  for (const frame of frames) {
    for (const [id, points] of Object.entries(rest.parts))
      if (frame.parts[id]?.length !== points.length) throw Error(`Missing landmark on ${id} at ${frame.time}s`)
    for (const id of Object.keys(rest.joints))
      if (!frame.joints[id]) throw Error(`Missing joint ${id} at ${frame.time}s`)
  }
  const travel = Object.entries(rest.parts).map(([target, points]) => ({
    target,
    maxDisplacementPx: Math.max(
      0,
      ...frames.flatMap((frame) =>
        (frame.parts[target] ?? []).map((point, i) =>
          points[i] ? distance(point, points[i]!) : 0,
        ),
      ),
    ),
  }))
  const joints = Object.entries(rest.joints).map(([id, joint]) => {
    const restGapPx = distance(joint.part, joint.anchor)
    const gaps = frames
      .map((frame) => frame.joints[id])
      .filter((v): v is NonNullable<typeof v> => !!v)
      .map((v) => distance(v.part, v.anchor))
    return {
      id,
      restGapPx,
      maxGapPx: Math.max(restGapPx, ...gaps),
      maxExcessGapPx: Math.max(0, ...gaps.map((v) => v - restGapPx)),
    }
  })
  // Arcs: how far the part's landmark centre bows away from the straight line between its two most
  // distant positions, as a fraction of that distance. ~0 is a straight path: right for a bob or a
  // designed mechanical slide, mechanical-looking for an organic swing, reach or head turn.
  const paths = travel
    .filter((t) => t.maxDisplacementPx > 2)
    .map(({ target }) => {
      const centres = [rest, ...frames]
        .map((frame) => frame.parts[target] ?? [])
        .filter((points) => points.length)
        .map((points) => ({
          x: points.reduce((s, p) => s + p.x, 0) / points.length,
          y: points.reduce((s, p) => s + p.y, 0) / points.length,
        }))
      let a = centres[0]!,
        b = centres[0]!,
        chord = 0
      for (let i = 0; i < centres.length; i++)
        for (let j = i + 1; j < centres.length; j++) {
          const d = distance(centres[i]!, centres[j]!)
          if (d > chord) [a, b, chord] = [centres[i]!, centres[j]!, d]
        }
      const bow = chord
        ? Math.max(
            ...centres.map(
              (c) =>
                Math.abs((b.x - a.x) * (a.y - c.y) - (a.x - c.x) * (b.y - a.y)) /
                chord,
            ),
          )
        : 0
      return { target, chordPx: chord, arcRatio: chord ? bow / chord : 0 }
    })
    .filter((p) => p.chordPx > 2)
  return { travel, joints, paths }
}
export function samePose(
  a: PoseEvidence,
  b: PoseEvidence,
  tolerance = 1e-5,
): boolean {
  const compare = (
    x: Record<string, EvidencePoint[]>,
    y: Record<string, EvidencePoint[]>,
  ) =>
    Object.keys(x).length === Object.keys(y).length &&
    Object.entries(x).every(
      ([key, points]) =>
        points.length === y[key]?.length &&
        points.every((p, i) => distance(p, y[key]![i]!) <= tolerance),
    )
  return (
    compare(a.parts, b.parts) &&
    compare(
      Object.fromEntries(
        Object.entries(a.joints).map(([k, v]) => [k, [v.part, v.anchor]]),
      ),
      Object.fromEntries(
        Object.entries(b.joints).map(([k, v]) => [k, [v.part, v.anchor]]),
      ),
    )
  )
}
