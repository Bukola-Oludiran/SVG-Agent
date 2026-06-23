// Picasso vectorization: a decomposed raster part (named, alpha-masked RGBA cutout) → editable Sanji IR.
export { vectorizeParts, partToGroup } from './vectorize'
export { layeredTracer } from './trace'
export { vtracerTracer, parseVtracerSvg, parsePolygonPath, MissingVtracerError } from './vtracer'
export { medianCut, nearest, rgbToHex, type RGB } from './quantize'
export { traceContours, simplifyClosed, signedArea } from './raster-trace'
export { fitClosedLoop, cubicAt, type FitSeg, type FitOptions } from './curve-fit'
export type { PixelSource, TracePart, Pt, ColorLayer, Tracer, VectorizeOptions } from './types'
