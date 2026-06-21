// The svg-agent engine, exposed as the dedicated agent's TOOL SURFACE. The agent
// authors a design in MoonXML, renders it to SEE the result, critiques its own render,
// revises, and finalizes — an open-ended loop it drives itself. All deterministic
// spatial/compile work stays in the engine; the model only authors + inspects.

import { Type } from 'typebox'
import { defineTool, type ToolDefinition } from '@earendil-works/pi-coding-agent'
import type { Shape } from '../ir/types'
import { xmlToDocument } from '../ir/xml'
import { compileToSvg } from '../compile/resolve'
import { rasterize } from '../raster/rasterize'
import { withGuides } from '../raster/overlay'
import { optimize } from '../finalize/optimize'
import { makeVariations } from '../finalize/variations'
import type { DesignStore } from './store'

function countShapes(s: Shape): number {
  if (s.kind === 'group') return 1 + s.children.reduce((n, c) => n + countShapes(c), 0)
  if (s.kind === 'symmetry') return 1 + countShapes(s.child)
  return 1
}

function pngToImageContent(svg: string, size: number): { type: 'image'; data: string; mimeType: string } {
  const png = rasterize(svg, { width: Math.min(size, 512), background: '#ffffff' })
  return { type: 'image', data: Buffer.from(png).toString('base64'), mimeType: 'image/png' }
}

export interface ToolOptions {
  /** Whether the active model can see images (drives whether render returns a PNG). */
  vision: boolean
  /** Authoring mode — logo (golden-ring guides) or illustration (light overlay, Slice 7). */
  mode?: 'logo' | 'illustration'
}

/** Build the agent's tool set over a shared DesignStore. */
export function makeTools(store: DesignStore, opts: ToolOptions): ToolDefinition[] {
  const authorDesign = defineTool({
    name: 'author_design',
    label: 'author design',
    description:
      'Author or REPLACE the entire logo design as a MoonXML document (see the system prompt for the grammar). ' +
      'Coordinates are normalized, center-origin, y-up: (0,0) is the optical centre, +y is up, the canvas spans ' +
      '[-1,1]. Call this first, then render to see it, then call again with improved XML to revise. ' +
      'On a malformed/invalid document this errors with the reason — fix it and call again.',
    promptSnippet: 'author_design(xml) — set/replace the whole design as MoonXML',
    parameters: Type.Object({
      xml: Type.String({ description: 'A complete <Document>…</Document> MoonXML string.' }),
    }),
    async execute(_id, params) {
      // xmlToDocument validates via zod and throws XmlError on any problem; let it
      // propagate so the agent sees the exact error and retries (the AgentTool contract).
      const doc = xmlToDocument(params.xml)
      store.current = doc
      store.authored++
      const { warnings } = compileToSvg(doc)
      const shapes = doc.root.children.reduce((n, c) => n + countShapes(c), 0)
      const lines = [
        `Design accepted (${shapes} top-level shape node(s), size ${doc.size}).`,
        warnings.length ? `Compile warnings: ${warnings.join('; ')}` : 'No compile warnings.',
        'Call render to see it, then revise with author_design, or finalize when shippable.',
      ]
      return { content: [{ type: 'text', text: lines.join('\n') }], details: { shapes, warnings } }
    },
  })

  const render = defineTool({
    name: 'render',
    label: 'render',
    description:
      opts.mode === 'illustration'
        ? 'Render the current illustration and return it so you can JUDGE it: an image (with a magenta ' +
          'light-direction arrow + depth-order legend overlaid — verify highlights sit on the lit side and ' +
          'shadows fall on the far side) when the model has vision, otherwise the SVG source. Critique against ' +
          'the skeuomorphic rubric (lighting consistency, material plausibility, depth order, shadow softness, ' +
          'and optical cues if a lens/DoF/CA is used) and revise via author_design.'
        : 'Render the current design and return it so you can JUDGE it: an image (with magenta construction ' +
          'guides — grid, centre cross, diagonals, golden rings — to check symmetry/centring) when the model has ' +
          'vision, otherwise the SVG source. Critique against logo principles (symmetry, optical centring, balance, ' +
          'legibility at favicon size, contrast) and revise via author_design.',
    promptSnippet: 'render() — render the current design to inspect + self-critique',
    parameters: Type.Object({}),
    async execute() {
      if (!store.current) throw new Error('No design yet — call author_design first.')
      store.rendered++
      const { svg, warnings } = compileToSvg(store.current)
      // Mode-aware overlay: golden-rings for logo (byte-identical default), the
      // light-direction arrow + depth legend for illustration (Slice 7).
      const guided =
        opts.mode === 'illustration'
          ? withGuides(svg, store.current.size, {
              kind: 'light',
              angleDeg: store.current.globalLight?.angleDeg ?? 90,
            })
          : withGuides(svg, store.current.size)
      const head = warnings.length ? `Rendered (warnings: ${warnings.join('; ')}).` : 'Rendered (no warnings).'
      if (opts.vision) {
        return {
          content: [
            { type: 'text', text: `${head} Construction guides are overlaid in magenta — use them to judge centring and symmetry, not the eye.` },
            pngToImageContent(guided, store.current.size),
          ],
          details: { warnings },
        }
      }
      // Text-only model: hand back the SVG markup so it can at least reason structurally.
      return {
        content: [{ type: 'text', text: `${head}\nSVG source:\n${svg}` }],
        details: { warnings },
      }
    },
  })

  const finalize = defineTool({
    name: 'finalize',
    label: 'finalize',
    description:
      'Finalize the current design when it is genuinely shippable: optimizes the SVG and produces ' +
      'light/dark/mono/favicon variations. Ends the session. Only call this once you are satisfied with the render.',
    promptSnippet: 'finalize() — optimize + emit variations, then stop',
    parameters: Type.Object({}),
    async execute() {
      if (!store.current) throw new Error('No design to finalize — call author_design first.')
      const { svg } = compileToSvg(store.current)
      store.finalSvg = optimize(svg)
      store.variations = makeVariations(store.current)
      store.finalized = true
      return {
        content: [{ type: 'text', text: `Finalized: optimized SVG + ${store.variations.length} variations. Done.` }],
        details: { variations: store.variations.length },
        terminate: true,
      }
    },
  })

  return [authorDesign, render, finalize]
}
