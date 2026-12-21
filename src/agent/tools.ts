// The svg-agent engine, exposed as the dedicated agent's TOOL SURFACE. The agent
// authors a design in MoonXML, renders it to SEE the result, critiques its own render,
// revises, and finalizes — an open-ended loop it drives itself. All deterministic
// spatial/compile work stays in the engine; the model only authors + inspects.

import { drawingMethodTool } from './drawing-method'
import { Type } from 'typebox'
import { defineTool, type ToolDefinition } from '@earendil-works/pi-coding-agent'
import { xmlToDocument } from '../ir/xml'
import { compileToSvg } from '../compile/resolve'
import { withGuides } from '../raster/overlay'
import { optimize } from '../finalize/optimize'
import { makeVariations } from '../finalize/variations'
import type { DesignStore } from './store'
import type { GovernedRasterAsset } from '../ir/types'
import { countShapes, pngToImageContent } from './render-helpers'
import type { BenchArtStyleCommitment } from '../skills/art-families'
import { applyPatch, type PatchOp } from '../ir/patch'
import { compositionSummary } from '../design/critique'
import {
  COMPOSITION_PLAN_SCHEMA_VERSION,
  COMPOSITION_RELATIONSHIPS,
  COMPOSITION_VIEWPOINTS,
  inspectSemanticComposition,
  parseCompositionPlan,
  validateVisualJudgment,
  type CompositionVisualJudgment,
} from './composition'

export interface ToolOptions {
  /** Whether the active model can see images (drives whether render returns a PNG). */
  vision: boolean
  /** Authoring mode — logo (golden-ring guides) or illustration (light overlay, Slice 7). */
  mode?: 'logo' | 'illustration'
  /** Resolved before illustration authoring; controls which inspection guide is relevant. */
  artStyle?: BenchArtStyleCommitment
  /** Caller-validated raster slots. The agent may reference their ids but cannot author payloads. */
  rasterAssets?: readonly GovernedRasterAsset[]
  /** Optional provider-budget caps; defaults remain open-ended outside bounded studies. */
  maxAuthorOperations?: number
  maxRenders?: number
}

/** Build the agent's tool set over a shared DesignStore. */
export function makeTools(store: DesignStore, opts: ToolOptions): ToolDefinition[] {
  const isIllustration = opts.mode === 'illustration'
  const usesPhysicalDepth = opts.mode === 'illustration' && (
    !opts.artStyle || opts.artStyle.axes.depth === 'volumetric' || opts.artStyle.axes.materiality !== 'clean'
  )
  const id = Type.String({ pattern: '^[a-z][a-z0-9-]{1,63}$' })
  const commitComposition = defineTool({
    name: 'commit_composition',
    label: 'commit composition',
    description:
      'Commit the semantic scene plan BEFORE authoring geometry. Name every important element with the exact MoonXML id it will use, state its purpose, connect the focal subject to supporting/evidence elements, and declare the reading path. This is the composition contract—not prose brainstorming.',
    promptSnippet: 'commit_composition(plan) — commit focal hierarchy, scene relationships, layers, and reading path before MoonXML',
    parameters: Type.Object({
      schemaVersion: Type.Literal(COMPOSITION_PLAN_SCHEMA_VERSION),
      registerId: id,
      concept: Type.String({ minLength: 12, maxLength: 240 }),
      focalElementId: id,
      action: Type.String({ minLength: 4, maxLength: 160 }),
      viewpoint: Type.Union(COMPOSITION_VIEWPOINTS.map((value) => Type.Literal(value))),
      readingPath: Type.Array(id, { minItems: 2, maxItems: 6 }),
      negativeSpace: Type.String({ minLength: 4, maxLength: 160 }),
      signatureMove: Type.String({ minLength: 8, maxLength: 240 }),
      elements: Type.Array(Type.Object({
        id,
        label: Type.String({ minLength: 1, maxLength: 80 }),
        role: Type.Union(['focal', 'supporting', 'context', 'evidence', 'ornament'].map((value) => Type.Literal(value))),
        layer: Type.Union(['background', 'middle', 'foreground'].map((value) => Type.Literal(value))),
        purpose: Type.String({ minLength: 4, maxLength: 160 }),
      }), { minItems: 2, maxItems: 16 }),
      relationships: Type.Array(Type.Object({
        id,
        from: id,
        to: id,
        type: Type.Union(COMPOSITION_RELATIONSHIPS.map((value) => Type.Literal(value))),
        description: Type.String({ minLength: 4, maxLength: 160 }),
      }), { minItems: 1, maxItems: 24 }),
    }),
    async execute(_id, params) {
      if (store.current) throw new Error('Composition must be committed before the first author_design call.')
      const plan = parseCompositionPlan(params)
      if (opts.artStyle && plan.registerId !== opts.artStyle.registerId) {
        throw new Error(`Composition register "${plan.registerId}" does not match committed register "${opts.artStyle.registerId}".`)
      }
      store.compositionPlan = plan
      return {
        content: [{
          type: 'text',
          text: `Composition committed: "${plan.concept}"\nFocal subject: ${plan.focalElementId}; reading path: ${plan.readingPath.join(' → ')}; ${plan.relationships.length} relationship(s). Author MoonXML using these exact semantic ids.`,
        }],
        details: { plan },
      }
    },
  })
  const authorDesign = defineTool({
    name: 'author_design',
    label: 'author design',
    description:
      isIllustration
      ? 'After commit_composition, author the complete illustration as a MoonXML Document. Put each Study inside Root under its committed ID. Use normalized page coordinates with Y up. Render and inspect before revising.'
      : 'Author or REPLACE the entire logo design as a MoonXML document (see the system prompt for the grammar). ' +
      'Coordinates are normalized, center-origin, y-up: (0,0) is the optical centre, +y is up, the canvas spans ' +
      '[-1,1]. Call this first, then render to see it, then call again with improved XML to revise. ' +
      'On a malformed/invalid document this errors with the reason — fix it and call again.',
    promptSnippet: 'author_design(xml) — set/replace the whole design as MoonXML',
    parameters: Type.Object({
      xml: Type.String({ description: 'A complete <Document>…</Document> MoonXML string.' }),
    }),
    async execute(_id, params) {
      if (isIllustration && !store.compositionPlan) {
        throw new Error('Commit a valid composition with commit_composition before author_design.')
      }
      if (isIllustration && store.current && store.lastRenderedRevision === store.revision &&
          store.lastCompositionAttemptRevision !== store.revision) {
        throw new Error(`Inspect rendered revision ${store.revision} with inspect_composition before replacing it.`)
      }
      if (opts.maxAuthorOperations !== undefined && store.authored >= opts.maxAuthorOperations) {
        throw new Error(`Authoring budget is exhausted at ${store.authored} operations. Keep the current document and call finalize now.`)
      }
      // xmlToDocument validates via zod and throws XmlError on any problem; let it
      // propagate so the agent sees the exact error and retries (the AgentTool contract).
      const doc = xmlToDocument(params.xml, {
        rasterAssets: opts.rasterAssets ?? [],
        allowEmbeddedRasterAssets: false,
      })
      // Validate procedural geometry before replacing a good working revision.
      const { warnings } = compileToSvg(doc)
      store.current = doc
      store.authored++
      store.revision++
      store.compositionReport = undefined
      store.compositionJudgment = undefined
      store.lastCompositionAttemptRevision = -1
      store.lastInspectedRevision = -1
      const shapes = doc.root.children.reduce((n, c) => n + countShapes(c), 0)
      const lines = [
        `Design accepted (${shapes} top-level shape node(s), size ${doc.size}).`,
        warnings.length ? `Compile warnings: ${warnings.join('; ')}` : 'No compile warnings.',
        opts.maxAuthorOperations !== undefined && store.authored >= opts.maxAuthorOperations
          ? 'The authoring-operation budget is now exhausted. Call render once if needed, then finalize.'
          : 'Call render to see it, then revise with author_design, or finalize when shippable.',
      ]
      return { content: [{ type: 'text', text: lines.join('\n') }], details: { shapes, warnings } }
    },
  })

  const patchDesign = defineTool({
    name: 'patch_design',
    label: 'patch design',
    description:
      'Make focused edits to the durable current MoonXML document instead of rewriting it. Move/scale/rotate named elements, set a validated nested attribute, edit a Study using editStudy with JSON changes, or remove an element. All operations succeed or fail together.',
    promptSnippet: 'patch_design(operations) — correct named elements in the durable current document without regenerating it',
    parameters: Type.Object({
      operations: Type.Array(Type.Union([
        Type.Object({
          op: Type.Literal('setTransform'),
          id,
          transform: Type.Object({
            translate: Type.Optional(Type.Object({ x: Type.Number(), y: Type.Number() })),
            rotate: Type.Optional(Type.Number()),
            scale: Type.Optional(Type.Union([
              Type.Number(),
              Type.Object({ x: Type.Number(), y: Type.Number() }),
            ])),
          }),
        }),
        Type.Object({
          op: Type.Literal('setAttr'),
          id,
          path: Type.Array(Type.String({ minLength: 1, maxLength: 48 }), { minItems: 1, maxItems: 4 }),
          value: Type.Union([Type.Number(), Type.String(), Type.Boolean()]),
        }),
        Type.Object({ op: Type.Literal('remove'), id }),
        Type.Object({
          op: Type.Literal('editStudy'),
          id,
          changes: Type.String({ maxLength: 131072, description: 'JSON patch for a Study, e.g. {"set":{"camera":{"azimuth":35}},"items":{"actor":{"leftArm":{"pronation":70}}}}. Fields merge, arrays replace and null removes an existing property or item.' }),
        }),
      ]), { minItems: 1, maxItems: 12 }),
    }),
    async execute(_id, params) {
      if (!store.current) throw new Error('No design yet — call author_design first.')
      if (store.lastRenderedRevision === store.revision &&
          store.lastCompositionAttemptRevision !== store.revision) {
        throw new Error(`Inspect rendered revision ${store.revision} with inspect_composition before patching it.`)
      }
      if (opts.maxAuthorOperations !== undefined && store.authored >= opts.maxAuthorOperations) {
        throw new Error(`Authoring budget is exhausted at ${store.authored} operations. Keep the current document and call render now.`)
      }
      const result = applyPatch(store.current, params.operations as PatchOp[])
      if (result.errors.length || result.applied !== params.operations.length) {
        throw new Error(`Patch rejected: ${result.errors.join('; ') || 'not every operation applied'}`)
      }
      compileToSvg(result.doc)
      store.current = result.doc
      store.authored++
      store.revision++
      store.compositionReport = undefined
      store.compositionJudgment = undefined
      store.lastCompositionAttemptRevision = -1
      store.lastInspectedRevision = -1
      return {
        content: [{
          type: 'text',
          text: `Applied ${result.applied} focused edit(s) to durable revision ${store.revision}. Render and inspect this revision before finalizing.`,
        }],
        details: { applied: result.applied, revision: store.revision },
      }
    },
  })

  const render = defineTool({
    name: 'render',
    label: 'render',
    description:
      opts.mode === 'illustration'
        ? `Render the current illustration and return it so you can JUDGE it: ${usesPhysicalDepth ? 'an image with a magenta light-direction arrow and depth-order legend' : 'an unoverlaid image that preserves the committed flat construction'} when the model has vision, otherwise the SVG ` +
          'source. Critique against the committed art-register signature, silhouette, construction grammar, ' +
          'texture logic, and composition. When the register uses physical depth, also verify lighting ' +
          'consistency, material plausibility, depth order, shadow softness, and optical cues. Revise via author_design.'
        : 'Render the current design and return it so you can JUDGE it: an image (with magenta construction ' +
          'guides — grid, centre cross, diagonals, golden rings — to check symmetry/centring) when the model has ' +
          'vision, otherwise the SVG source. Critique against logo principles (symmetry, optical centring, balance, ' +
          'legibility at favicon size, contrast) and revise via author_design.',
    promptSnippet: 'render() — render the current design to inspect + self-critique',
    parameters: Type.Object({}),
    async execute() {
      if (!store.current) throw new Error('No design yet — call author_design first.')
      if (opts.maxRenders !== undefined && store.rendered >= opts.maxRenders) {
        throw new Error(`Render budget is exhausted at ${store.rendered} renders. Keep the current document and call finalize now.`)
      }
      store.rendered++
      store.lastRenderedRevision = store.revision
      const { svg, warnings } = compileToSvg(store.current)
      // Mode-aware overlay: golden-rings for logo (byte-identical default), the
      // light-direction arrow + depth legend for illustration (Slice 7).
      const guided =
        usesPhysicalDepth
          ? withGuides(svg, store.current.size, {
              kind: 'light',
              angleDeg: store.current.globalLight?.angleDeg ?? 90,
            })
          : opts.mode === 'illustration'
            ? svg
          : withGuides(svg, store.current.size)
      const head = (warnings.length ? `Rendered (warnings: ${warnings.join('; ')}).` : 'Rendered (no warnings).')
        + (opts.maxRenders !== undefined && store.rendered >= opts.maxRenders
          ? ' The render budget is now exhausted; call finalize.'
          : '')
      if (opts.vision) {
        const compositionInstruction = isIllustration && store.compositionPlan
          ? ` Judge whether "${store.compositionPlan.concept}" reads, whether ${store.compositionPlan.focalElementId} is unmistakably focal, and whether each committed relationship is visibly legible. Then call inspect_composition with explicit evidence.`
          : ''
        return {
          content: [
            { type: 'text', text: `${head}${compositionInstruction}` },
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

  const inspectComposition = defineTool({
    name: 'inspect_composition',
    label: 'inspect composition',
    description:
      'Record explicit visual judgment of the current rendered revision against the committed concept, focal hierarchy, and every named relationship. The engine combines this with deterministic balance/coverage metrics and IR-plan binding. Failed evidence requires a focused patch and another render.',
    promptSnippet: 'inspect_composition(judgment) — prove concept, focal hierarchy, and every relationship are legible',
    parameters: Type.Object({
      conceptReads: Type.Boolean(),
      focalClear: Type.Boolean(),
      relationshipChecks: Type.Array(Type.Object({
        id,
        visible: Type.Boolean(),
        note: Type.String({ minLength: 1, maxLength: 240 }),
      }), { minItems: 1, maxItems: 24 }),
      extraneousElementIds: Type.Array(id, { maxItems: 16 }),
      notes: Type.String({ minLength: 1, maxLength: 480 }),
    }),
    async execute(_id, params) {
      if (!store.current || !store.compositionPlan) throw new Error('Commit and author a composition before inspection.')
      if (store.lastRenderedRevision !== store.revision) {
        throw new Error(`Render current revision ${store.revision} before inspecting it.`)
      }
      const judgment = params as CompositionVisualJudgment
      const report = inspectSemanticComposition(store.compositionPlan, store.current)
      const findings = [...report.findings, ...validateVisualJudgment(store.compositionPlan, judgment)]
      store.compositionReport = report
      store.compositionJudgment = judgment
      store.compositionInspections++
      store.lastCompositionAttemptRevision = store.revision
      store.lastInspectedRevision = findings.length === 0 && report.acceptable ? store.revision : -1
      return {
        content: [{
          type: 'text',
          text: [
            compositionSummary(report.mechanical),
            findings.length
              ? `COMPOSITION REJECTED: ${findings.join(' ')} Use patch_design to correct the named relationships, render, and inspect again.`
              : `COMPOSITION APPROVED for revision ${store.revision}: concept, focal hierarchy, and all ${store.compositionPlan.relationships.length} relationship(s) are explicitly accounted for.`,
          ].join('\n'),
        }],
        details: { report, judgment, findings },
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
      if (isIllustration) {
        if (!store.compositionPlan) throw new Error('No committed composition plan.')
        if (store.lastRenderedRevision !== store.revision) throw new Error('Render the current revision before finalizing.')
        if (store.lastInspectedRevision !== store.revision) {
          throw new Error('The current revision has not passed inspect_composition; repair or approve its composition first.')
        }
      }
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

  return isIllustration
    ? [commitComposition, drawingMethodTool(store), authorDesign, patchDesign, render, inspectComposition, finalize]
    : [authorDesign, render, finalize]
}
