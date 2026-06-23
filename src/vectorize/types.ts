// Picasso vectorization — turn a decomposed raster part into Sanji's editable vector IR. This is the
// "Picasso raster problem" lane: the ASA-V5 decomposition (scopper) emits a RiggedSubject of NAMED,
// alpha-masked, inpainted per-part RGBA cutouts; here each cutout is TRACED into color-layered vector
// paths and assembled into a named Sanji IR group. Because the decomposition already names the parts,
// this lane never needs Florence-2 for naming — only the trace (raster cutout → vector contours).
//
// The tracer is an interface so the deterministic reference tracer (marching the alpha + median-cut
// colour layers) and a higher-fidelity vtracer backend are interchangeable. No model, no key, no GPU.

/** A plain RGBA pixel buffer — matches scopper's PixelSource / SubjectPart.rgba so a part feeds in directly. */
export interface PixelSource {
  data: Uint8ClampedArray | Uint8Array
  width: number
  height: number
}

/** One decomposed part to vectorize: its name (from the decomposition), draw order, and RGBA cutout. */
export interface TracePart {
  name: string
  drawOrder: number
  cutout: PixelSource
}

/** A pixel-space point (contour vertices sit on integer pixel-grid corners). */
export interface Pt {
  x: number
  y: number
}

/** One traced colour region: a fill plus its boundary loops (outer + holes; rendered even-odd). */
export interface ColorLayer {
  /** "#rrggbb". */
  fill: string
  /** Closed loops in pixel-corner coords (0..width, 0..height). Multiple loops = disjoint blobs / holes. */
  contours: Pt[][]
}

/** Trace a cutout into back-to-front colour layers. The cutout's alpha bounds the opaque region. */
export type Tracer = (cutout: PixelSource, opts: VectorizeOptions) => ColorLayer[]

export interface VectorizeOptions {
  /** Number of colour layers per part (median-cut palette size). Default 5. */
  colors?: number
  /** Douglas-Peucker simplification tolerance in pixels. Default 1. */
  simplifyTol?: number
  /** A pixel counts as opaque (part of the silhouette) when alpha/255 ≥ this. Default 0.5. */
  alphaThreshold?: number
  /** Drop a traced loop whose enclosed area is below this (px²) — kills speckle. Default 6. */
  minRegionPx?: number
  /** Smooth contours into cubic Béziers (illustration-grade), keeping sharp corners. Default true. */
  smooth?: boolean
  /** Turn angle (deg) at/above which a vertex stays a SHARP corner during smoothing. Default 75. */
  cornerAngleDeg?: number
  /** Optional document background. Default: none (transparent). */
  background?: import('../ir/types').Color
}
