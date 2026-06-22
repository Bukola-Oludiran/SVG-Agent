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
