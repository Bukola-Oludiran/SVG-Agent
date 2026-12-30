export { expandScenery, type SceneryAction } from './components/scenery'
export type { SceneryParameters, SceneryRecipe, SceneryOverride } from './ir/scenery'
export { bakePerspective } from './illustration/bake'
export { projectGuides, snapPoint, drawingPoint, vanishing, perspectiveSchema, type Perspective, type GuidePoint } from './illustration/perspective'
export { compileMesh, gradientMesh, type GradientMesh, type MeshBudget } from './illustration/mesh'
export { shadePass, type ShadePass } from './illustration/shading'
export { contourIndex, editDrawing, editContour, editPath, interpolateContour, type ContourEdit, type DrawingEdit } from './illustration/contour'
export type { InkProfile, InkRecipe } from './illustration/brush'
export { buildDesign, designSchema, type Design } from './illustration/design'
export { prepareIllustration, illustrationTimeline, type IllustrationTimeline } from './illustration/timeline'
export * as construction from './construction'
export { constructDrawing, constructionSchema, editPlan, expandRecipe, type StudyRecipe, type ConstructionPlan, type ConstructionItem, type StudyReport } from './construction'
export { studyNode } from './construction/native'
export { studySource, planSchema, operations as constructionOperations } from './construction/source'
// Public package surface.

export { SvgAgent, type SvgAgentOptions } from './engine'
export { generate, type GenerateOptions, type GenerateResult, type RoundLog } from './pipeline/generate'
export { logoMode } from './modes/logo'
export type { Mode } from './modes/types'

// Versioned authoring grammars for Picasso. These compile subject/style/composition
// selections into procedural guidance and provenance; they are not prompt-only presets.
export * from './skills'

// Deterministic core (usable with no API key).
export * from './ir/types'
export { validateDocument, documentJsonSchema, DocumentSchema } from './ir/schema'
export { applyPatch, type PatchOp } from './ir/patch'
export { History } from './edit/history'
export { compileToSvg, resolve, serialize } from './compile/resolve'
export { makeVariations, type Variation, type VariationName } from './finalize/variations'
export { optimize, optimizeToSourceBudget } from './finalize/optimize'
export {
  COMPOSITION_PLAN_SCHEMA_VERSION,
  CompositionPlanSchema,
  compositionPlanSha256,
  inspectSemanticComposition,
  parseCompositionPlan,
  validateVisualJudgment,
} from './agent/composition'
export type {
  CompositionPlan,
  CompositionVisualJudgment,
  SemanticCompositionReport,
} from './agent/composition'
export {
  BLIND_COMPOSITION_SCHEMA_VERSION,
  BlindCompositionEvidenceSchema,
  BlindVisualReportSchema,
  BlindCompositionAdjudicationSchema,
  DEFAULT_BLIND_COMPOSITION_THRESHOLDS,
  blindEvidenceIdForSvg,
  blindVisualReportSha256,
  canonicalBlindVisualReportSha256,
  canonicalCompositionPlanSha256,
  decideBlindComposition,
  buildBlindRepairDirective,
  compileBlindViewerPrompt,
  compileBlindAdjudicatorPrompt,
  compileBlindRepairPrompt,
} from './agent/blind-composition'
export { canonicalJsonSha256, canonicalJsonStringify } from './agent/canonical-json'
export {
  SKILLOPT_AUTHOR_PROPOSAL_SCHEMA_VERSION,
  SkillOptAuthorPacketSchema,
  SkillOptAuthorPatchProposalSchema,
  createSkillOptAuthorPacket,
  executeSkillOptAuthorProposal,
  skillOptAuthorProposalJsonSchema,
} from './agent/skillopt-author-worker'
export type {
  SkillOptAuthorPacket,
  SkillOptAuthorPatchProposal,
  SkillOptAuthorWorkerResult,
} from './agent/skillopt-author-worker'
export {
  SUBAGENT_ATTESTATION_SCHEMA_VERSION,
  SubagentAttestationSchema,
  createSubagentAttestation,
  verifySubagentAttestation,
} from './agent/subagent-attestation'
export type {
  SubagentAttestation,
  SubagentAttestationBody,
} from './agent/subagent-attestation'
export type {
  BlindCompositionEvidence,
  BlindVisualReport,
  BlindCompositionAdjudication,
  BlindCompositionDecision,
  BlindCompositionThresholds,
} from './agent/blind-composition'
export { rasterize, rasterizeDetailed, rasterizeToDataUrl } from './raster/rasterize'
export { withGuides, guideGroup } from './raster/overlay'

// Picasso vectorization: decomposed raster parts (named RGBA cutouts) → editable Sanji IR.
export { vectorizeParts, partToGroup, layeredTracer, traceContours, simplifyClosed, signedArea } from './vectorize'
export type { PixelSource, TracePart, Pt, ColorLayer, Tracer, VectorizeOptions } from './vectorize'

// Open-stroke geometry: arc-length sampling, tangent/normal, path intersect + trim, distribute, stroke-outline.
export { vec, buildArcTable, sampleArc, sampleAt, pointTangentNormal, lengthOf, bbox, bboxOfRings, bboxOfPoints, segIntersect, pathIntersect, trimAtIntersection, distributeAlong, offsetPath } from './geometry'
export type { ArcTable, Frame, BBox, SegHit, PathHit, Placement, DistributeOpts, StrokeOpts } from './geometry'

// Components — reusable parametric generators (spiral, fringe, sunburst, dashed/dotted ring) harvested from TREE3.
export { spiral, fringe, sunburst, dashedCircle, processField, halftoneField, stippleField, pixelGrid, tornPaper } from './components'
export type { SpiralOpts, FringeOpts, SunburstOpts, DashedCircleOpts, ProcessFieldKind, ProcessFieldOpts, ProcessFieldTone, TornPaperOpts } from './components'
export {
  GOVERNED_RASTER_ASSET_SCHEMA_VERSION,
  MAX_GOVERNED_RASTER_BYTES,
  MAX_GOVERNED_RASTER_DIMENSION,
  MAX_GOVERNED_RASTER_PIXELS,
  createGovernedRasterAsset,
  governedRasterDataUri,
  indexGovernedRasterAssets,
  validateGovernedRasterAsset,
  validateGovernedRasterDocument,
} from './raster/governed-fragment'
export type { CreateGovernedRasterAssetInput } from './raster/governed-fragment'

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

// Reusable drawing, timing and exposure tools for acting shots.
export * as actingMotion from './motion/acting'
