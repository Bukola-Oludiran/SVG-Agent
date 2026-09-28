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
  return { travel, joints }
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
