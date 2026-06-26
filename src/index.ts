// Public package surface.

export { SvgAgent, type SvgAgentOptions } from './engine'
export { generate, type GenerateOptions, type GenerateResult, type RoundLog } from './pipeline/generate'
export { logoMode } from './modes/logo'
export type { Mode } from './modes/types'

// Deterministic core (usable with no API key).
export * from './ir/types'
export { validateDocument, documentJsonSchema, DocumentSchema } from './ir/schema'
export { applyPatch, type PatchOp } from './ir/patch'
export { History } from './edit/history'
export { compileToSvg, resolve, serialize } from './compile/resolve'
export { makeVariations, type Variation, type VariationName } from './finalize/variations'
export { optimize } from './finalize/optimize'
export { rasterize, rasterizeToDataUrl } from './raster/rasterize'
export { withGuides, guideGroup } from './raster/overlay'

// Picasso vectorization: decomposed raster parts (named RGBA cutouts) → editable Sanji IR.
export { vectorizeParts, partToGroup, layeredTracer, traceContours, simplifyClosed, signedArea } from './vectorize'
export type { PixelSource, TracePart, Pt, ColorLayer, Tracer, VectorizeOptions } from './vectorize'

// Open-stroke geometry: arc-length sampling, tangent/normal, path intersect + trim, distribute, stroke-outline.
export { vec, buildArcTable, sampleArc, sampleAt, pointTangentNormal, lengthOf, bbox, bboxOfRings, bboxOfPoints, segIntersect, pathIntersect, trimAtIntersection, distributeAlong, offsetPath } from './geometry'
export type { ArcTable, Frame, BBox, SegHit, PathHit, Placement, DistributeOpts, StrokeOpts } from './geometry'

// Components — reusable parametric generators (spiral, fringe, sunburst, dashed/dotted ring) harvested from TREE3.
export { spiral, fringe, sunburst, dashedCircle } from './components'
export type { SpiralOpts, FringeOpts, SunburstOpts, DashedCircleOpts } from './components'

// Design layer (Track B) — semantic anchors + design-intent vocabulary (join/readsAsOne/nest/echo/placeAt)
// + construction guides (thirds/golden power points, perspective recede).
export { anchor, boxAnchors, circleAnchors, nearestAnchors, spiralPart, dashedRingPart, sunburstPart, fringePart, joinPerpendicular, joinTangent, readsAsOne, nest, echo, placeAt, thirds, goldenRatioPoints, perspectivePoint, perspectiveScale, recede, thirdsLines, perspectiveLines } from './design'
export type { Anchor, AnchorMap, Part, JoinOpts, EchoOpts, RecedeStep } from './design'
export { compositionReport, compositionSummary } from './design/critique'
export type { CompositionReport } from './design/critique'

// DesignSession — the stateful, key-free core that drives the design vocabulary as an undoable build
// (the shared core the agent tool surface and any non-LLM driver call). See src/agent/session.ts.
export { DesignSession } from './agent/session'
export type { CanvasOpts, PartResult } from './agent/session'
