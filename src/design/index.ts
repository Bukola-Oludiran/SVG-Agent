// Design layer (Track B) — the artist-intelligence layer over the deterministic substrate. B1: semantic
// anchors + Part builders (art-speak landmarks become addressable geometry). B2: the design-intent
// vocabulary (join / readsAsOne / nest / echo) the artist composes in, instead of raw beziers.

export type { Anchor, AnchorMap, Part } from './anchors'
export { anchor, boxAnchors, circleAnchors, nearestAnchors } from './anchors'
export { spiralPart, dashedRingPart, sunburstPart, fringePart } from './parts'
export { joinPerpendicular, joinTangent, readsAsOne, nest, echo, placeAt } from './vocabulary'
export type { JoinOpts, EchoOpts } from './vocabulary'
export { thirds, goldenRatioPoints, perspectivePoint, perspectiveScale, recede, thirdsLines, perspectiveLines } from './guides'
export type { RecedeStep } from './guides'
