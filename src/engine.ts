// SvgAgent — the agent-callable facade. `generate` runs the full LLM pipeline;
// the deterministic helpers (compile/raster/variations) are exposed so a client
// (the web preview, or an outside agent) can render IR without an API key.
//
// This is the seam that later wraps as `tool:svg:generate` behind an
// M-Ingress-style POST /v1/nodes/:id/call endpoint.

import { constructDrawing, type ConstructionPlan, type StudyRecipe } from './construction'
import { generate, type GenerateOptions, type GenerateResult } from './pipeline/generate'
import { compileToSvg } from './compile/resolve'
import { rasterize } from './raster/rasterize'
import { withGuides } from './raster/overlay'
import { makeVariations, type Variation } from './finalize/variations'
import { optimize } from './finalize/optimize'
import { hasApiKey } from './llm/client'
import { logoMode } from './modes/logo'
import type { Mode } from './modes/types'
import type { Document } from './ir/types'
import { vectorizeParts, layeredTracer, vtracerTracer } from './vectorize'
import type { TracePart, VectorizeOptions } from './vectorize'

export interface SvgAgentOptions {
  mode?: Mode
}

export class SvgAgent {
  private mode: Mode
  constructor(opts: SvgAgentOptions = {}) {
    this.mode = opts.mode ?? logoMode
  }

  /** Whether the LLM pipeline can run (an API key is configured). */
  get ready(): boolean {
    return hasApiKey()
  }

  /** Full pipeline: brief -> { svg, ir, variations, critiqueLog }. Needs an API key. */
  generate(brief: string, opts: Omit<GenerateOptions, 'mode'> = {}): Promise<GenerateResult> {
    return generate(brief, { ...opts, mode: this.mode })
  }

  // ---- deterministic helpers (no API key) --------------------------------

  /** Construct an editable drawing and its measured landmarks with no provider. */
  construct(plan: ConstructionPlan | StudyRecipe) {
    const result = constructDrawing(plan)
    const { svg, warnings } = compileToSvg(result.document)
    return { ...result, svg, warnings: [...result.report.warnings, ...warnings] }
  }

  compile(doc: Document): { svg: string; warnings: string[] } {
    return compileToSvg(doc)
  }

  /** Vectorize decomposed raster parts (named, alpha-masked RGBA cutouts from the ASA-V5 decomposition)
   *  into an editable Sanji IR Document — the Picasso raster→vector lane. No API key. `engine` selects the
   *  tracer: 'reference' (default, deterministic median-cut, runs everywhere) or 'vtracer' (higher-fidelity
   *  hierarchical color layering via @neplex/vectorizer — node-only; throws if the native module is absent). */
  vectorize(parts: TracePart[], opts?: VectorizeOptions & { engine?: 'reference' | 'vtracer' }): Document {
    const tracer = opts?.engine === 'vtracer' ? vtracerTracer : layeredTracer
    return vectorizeParts(parts, opts, tracer)
  }

  optimize(svg: string): string {
    return optimize(svg)
  }

  rasterize(svg: string, width = 512): Uint8Array {
    return rasterize(svg, { width, background: '#ffffff' })
  }

  withGuides(svg: string, size: number): string {
    return withGuides(svg, size)
  }

  variations(doc: Document): Variation[] {
    return makeVariations(doc)
  }
}
