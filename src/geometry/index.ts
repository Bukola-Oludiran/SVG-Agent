// Open-stroke geometry — the line-art toolkit TREE3 had to hand-roll: arc-length sampling,
// point/tangent/normal frames, path∩path intersection + trim (the "bleed" fix), even distribution
// along a path (fringes/rays/spines), centerline → filled-outline stroking, and bbox. All pure,
// deterministic, normalized y-up; angles are math-convention radians (degrees for distribute's
// Transform.rotate output).

export * as vec from './vec'
export { buildArcTable, sampleArc, sampleAt, pointTangentNormal, lengthOf, bbox, bboxOfRings, bboxOfPoints } from './path'
export type { ArcTable, Frame, BBox } from './path'
export { segIntersect, pathIntersect, trimAtIntersection } from './intersect'
export type { SegHit, PathHit } from './intersect'
export { distributeAlong } from './distribute'
export type { Placement, DistributeOpts } from './distribute'
export { offsetPath } from './stroke'
export type { StrokeOpts } from './stroke'
