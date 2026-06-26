// The DESIGN-VOCABULARY tool surface: the Track-B design layer exposed as the dedicated agent's tools.
// The agent builds a coherent design by NAMING parts and stating RELATIONSHIPS (join so they read as
// one, place on a power point, recede a motif, nest, echo) — never by emitting raw geometry — and
// self-checks with measured composition between steps. Thin wrappers over DesignSession (the
// deterministic core); every schema is ONE LEVEL DEEP (ids + scalars + shallow opts) so recursion-averse
// backends still emit tool calls. Throw-to-retry: a bad call throws and the agent self-corrects.

import { Type } from 'typebox'
import { defineTool, type ToolDefinition } from '@earendil-works/pi-coding-agent'
import type { Color, Paint, Vec2 } from '../ir/types'
import { compileToSvg } from '../compile/resolve'
import { withGuides } from '../raster/overlay'
import { compositionSummary } from '../design/critique'
import { pngToImageContent } from './render-helpers'
import type { DesignSession } from './session'

const hex = (v: string): Color => ({ kind: 'hex', value: v })

function buildPaint(p: { stroke?: string; fill?: string; strokeWidth?: number }): Paint | undefined {
  const paint: Paint = {}
  if (p.stroke) paint.stroke = hex(p.stroke)
  if (p.fill) paint.fill = p.fill === 'none' ? { kind: 'none' } : hex(p.fill)
  if (p.strokeWidth != null) paint.strokeWidth = p.strokeWidth
  return Object.keys(paint).length ? paint : undefined
}

const text = (t: string, details: Record<string, unknown> = {}) => ({ content: [{ type: 'text' as const, text: t }], details })

export interface DesignToolOptions {
  vision: boolean
}

/** Build the design-vocabulary tool set over a shared DesignSession. */
export function makeDesignTools(session: DesignSession, opts: DesignToolOptions): ToolDefinition[] {
  const setCanvas = defineTool({
    name: 'set_canvas',
    label: 'set canvas',
    description: 'Initialize/reset the document. Normalized center-origin y-up; the canvas spans [-1,1], (0,0) is the optical centre, +y is up. Call this FIRST. Clears all parts.',
    promptSnippet: 'set_canvas(size?, background?, fitMargin?) — start a fresh document',
    parameters: Type.Object({
      size: Type.Optional(Type.Integer({ description: 'px viewBox edge (default 512)' })),
      background: Type.Optional(Type.String({ description: 'hex, e.g. #ffffff' })),
      fitMargin: Type.Optional(Type.Number({ description: 'auto-fit the content with this margin (0..1)' })),
    }),
    async execute(_id, p) {
      session.setCanvas({ size: p.size, background: p.background, fitMargin: p.fitMargin })
      return text(`canvas ready — center-origin y-up, spans [-1,1] (size ${p.size ?? 512}). Add parts, then place/join them.`)
    },
  })

  const addPart = defineTool({
    name: 'add_part',
    label: 'add part',
    description: 'Add a NAMED part (a spiral / dashedRing / sunburst) at the centre. Returns its addressable anchor names (center, outerEnd, the box flanks n/s/e/w, …) for later joins/placement. spiral/sunburst need outerR; dashedRing needs r.',
    promptSnippet: 'add_part(id, kind, …geometry, stroke?/fill?/strokeWidth?) — instantiate a named part',
    parameters: Type.Object({
      id: Type.String({ description: 'unique part name, e.g. "shell"' }),
      kind: Type.Union([Type.Literal('spiral'), Type.Literal('dashedRing'), Type.Literal('sunburst')]),
      center: Type.Optional(Type.Object({ x: Type.Number(), y: Type.Number() })),
      outerR: Type.Optional(Type.Number()),
      innerR: Type.Optional(Type.Number()),
      turns: Type.Optional(Type.Number()),
      growth: Type.Optional(Type.Union([Type.Literal('archimedean'), Type.Literal('log')])),
      cw: Type.Optional(Type.Boolean()),
      r: Type.Optional(Type.Number({ description: 'dashedRing radius' })),
      count: Type.Optional(Type.Integer({ description: 'sunburst ray count' })),
      style: Type.Optional(Type.Union([Type.Literal('dashed'), Type.Literal('dotted')])),
      stroke: Type.Optional(Type.String()),
      fill: Type.Optional(Type.String({ description: 'hex or "none"' })),
      strokeWidth: Type.Optional(Type.Number()),
    }),
    async execute(_id, p) {
      const paint = buildPaint(p)
      let opts: Record<string, unknown>
      if (p.kind === 'spiral') {
        if (p.outerR == null) throw new Error('spiral needs outerR')
        opts = { center: p.center, outerR: p.outerR, innerR: p.innerR, turns: p.turns, growth: p.growth, cw: p.cw }
      } else if (p.kind === 'sunburst') {
        if (p.outerR == null || p.count == null) throw new Error('sunburst needs count and outerR')
        opts = { center: p.center, count: p.count, innerR: p.innerR ?? 0, outerR: p.outerR }
      } else {
        if (p.r == null) throw new Error('dashedRing needs r')
        opts = { center: p.center, r: p.r, stroke: hex(p.stroke ?? '#111'), strokeWidth: p.strokeWidth, style: p.style }
      }
      const r = session.addPart(p.id, p.kind, opts, p.kind === 'dashedRing' ? undefined : paint)
      return text(`part "${r.id}" added (group ${r.groupId}); anchors: ${r.anchorNames.join(', ')}`, { ...r })
    },
  })

  const addFringe = defineTool({
    name: 'add_fringe',
    label: 'add fringe',
    description: 'Attach fringe blades (leaflets / teeth / spines) along the segment between two named anchors of an existing part — the lightest texture layer. Throws if the host or its anchors are missing.',
    promptSnippet: 'add_fringe(id, host, anchorA, anchorB, count, length, …) — fringe along a part edge',
    parameters: Type.Object({
      id: Type.String(),
      host: Type.String({ description: 'the part to fringe' }),
      anchorA: Type.String(),
      anchorB: Type.String(),
      count: Type.Integer(),
      length: Type.Number(),
      width: Type.Optional(Type.Number()),
      shape: Type.Optional(Type.Union([Type.Literal('leaf'), Type.Literal('line')])),
      side: Type.Optional(Type.Integer({ description: '1 or -1 (which side of the spine)' })),
      stroke: Type.Optional(Type.String()),
      strokeWidth: Type.Optional(Type.Number()),
    }),
    async execute(_id, p) {
      const r = session.addFringe(p.id, p.host, p.anchorA, p.anchorB, {
        count: p.count,
        length: p.length,
        width: p.width,
        shape: p.shape,
        side: p.side === -1 ? -1 : 1,
        paint: buildPaint(p),
      })
      return text(`fringe "${r.id}" along ${p.host}.${p.anchorA}→${p.host}.${p.anchorB} (${p.count} blades)`, { ...r })
    },
  })

  const readsAsOne = defineTool({
    name: 'reads_as_one',
    label: 'reads as one',
    description: 'THE headline join: bridge two placed parts with a connector at their nearest anchors so they read as ONE — perpendicular (default; arrives at 90° to the neighbour) or tangent (a flowing merge).',
    promptSnippet: 'reads_as_one(id, a, b, mode?) — connect two parts into one gesture',
    parameters: Type.Object({
      id: Type.String({ description: 'name for the connector' }),
      a: Type.String(),
      b: Type.String(),
      mode: Type.Optional(Type.Union([Type.Literal('perpendicular'), Type.Literal('tangent')])),
      k1: Type.Optional(Type.Number()),
      k2: Type.Optional(Type.Number()),
      stroke: Type.Optional(Type.String()),
      strokeWidth: Type.Optional(Type.Number()),
    }),
    async execute(_id, p) {
      const r = session.joinParts(p.id, p.a, p.b, { mode: p.mode, k1: p.k1, k2: p.k2, paint: buildPaint(p) })
      return text(`joined ${p.a} + ${p.b} (${p.mode ?? 'perpendicular'}) → "${r.id}"`, { ...r })
    },
  })

  const nest = defineTool({
    name: 'nest',
    label: 'nest',
    description: 'Move the inner part to sit centred inside the outer part with margin (a motif within a frame).',
    promptSnippet: 'nest(inner, outer, margin?) — place one part inside another',
    parameters: Type.Object({ inner: Type.String(), outer: Type.String(), margin: Type.Optional(Type.Number()) }),
    async execute(_id, p) {
      session.nest(p.inner, p.outer, p.margin)
      return text(`nested ${p.inner} inside ${p.outer}${p.margin != null ? ` (margin ${p.margin})` : ''}`)
    },
  })

  const placeAt = defineTool({
    name: 'place_at',
    label: 'place at',
    description: 'Move (and optionally scale) a part so its anchor sits at a point — raw {x,y} OR a named layout target (set+key from layout_points, e.g. set "power" key "tr"). Put the focal element on a power point, not dead-centre.',
    promptSnippet: 'place_at(part, x?,y? | set?,key?, scale?, anchor?) — position a part',
    parameters: Type.Object({
      part: Type.String(),
      x: Type.Optional(Type.Number()),
      y: Type.Optional(Type.Number()),
      set: Type.Optional(Type.String({ description: 'a layout_points set name' })),
      key: Type.Optional(Type.String({ description: 'a key within that set, e.g. tr/st2' })),
      scale: Type.Optional(Type.Number()),
      anchor: Type.Optional(Type.String({ description: 'which anchor to place (default center)' })),
    }),
    async execute(_id, p) {
      const target: Vec2 | { set: string; key: string } =
        p.set && p.key ? { set: p.set, key: p.key } : p.x != null && p.y != null ? { x: p.x, y: p.y } : (() => { throw new Error('place_at needs either x+y or set+key') })()
      session.placeAt(p.part, target, { scale: p.scale, anchor: p.anchor })
      return text(`placed ${p.part}${p.set ? ` at ${p.set}.${p.key}` : ` at (${p.x}, ${p.y})`}${p.scale != null ? ` ×${p.scale}` : ''}`)
    },
  })

  const echo = defineTool({
    name: 'echo',
    label: 'echo',
    description: 'Repeat a part into N cumulative copies (rhythm / receding parallax — each copy scaled & offset from the last). Copy 0 keeps the foreground position.',
    promptSnippet: 'echo(part, count, scale?, rotateDeg?, translateX?, translateY?) — repeat a motif',
    parameters: Type.Object({
      part: Type.String(),
      count: Type.Integer(),
      scale: Type.Optional(Type.Number()),
      rotateDeg: Type.Optional(Type.Number()),
      translateX: Type.Optional(Type.Number()),
      translateY: Type.Optional(Type.Number()),
    }),
    async execute(_id, p) {
      session.echo(p.part, { count: p.count, scale: p.scale, rotateDeg: p.rotateDeg, translate: { x: p.translateX ?? 0, y: p.translateY ?? 0 } })
      return text(`echoed ${p.part} ×${p.count}`)
    },
  })

  const relight = defineTool({
    name: 'relight',
    label: 'relight',
    description:
      'Give a part 3D directional shading — attach a bump-map lighting Def so it reads as a lit surface (keeps its colour). The light tracks the scene globalLight, so EVERY relit part shares one light = coherent depth. relief: "dome" rounded inflate (best on small/medium parts — a leaf, petal, letter, coin), "noise" bumpy/organic, "flat" rim emboss. Add specular>0 for a glossy/wet highlight. Use on a FOCAL part for emphasis — not on everything (shading reads as importance). Re-relighting replaces the prior lighting.',
    promptSnippet: 'relight(part, depth?, relief?, specular?, lightDeg?, lightColor?, ambient?) — add 3D shading to a part',
    parameters: Type.Object({
      part: Type.String({ description: 'the part to shade' }),
      depth: Type.Optional(Type.Number({ description: 'bump strength (default 4); higher = stronger relief' })),
      relief: Type.Optional(Type.Union([Type.Literal('dome'), Type.Literal('noise'), Type.Literal('flat')])),
      reliefPx: Type.Optional(Type.Number({ description: 'feature size px (dome blur radius / noise wavelength); for a full dome keep it near the part on-screen radius — much larger washes out' })),
      lightDeg: Type.Optional(Type.Number({ description: 'light azimuth, y-up° (90=top, 135=top-left); default tracks globalLight' })),
      elevationDeg: Type.Optional(Type.Number({ description: 'light elevation 0..90' })),
      lightColor: Type.Optional(Type.String({ description: 'lamp hex (e.g. #fff4e0 warm sun, #cfe0ff cool)' })),
      diffuse: Type.Optional(Type.Number({ description: 'matte strength (default 1)' })),
      specular: Type.Optional(Type.Number({ description: 'gloss 0..~1.5; >0 = glossy/wet highlight' })),
      shininess: Type.Optional(Type.Number({ description: 'highlight tightness (default 20)' })),
      ambient: Type.Optional(Type.Number({ description: 'shadow floor 0..1 (default 0.35) — lower = deeper shadows' })),
    }),
    async execute(_id, p) {
      session.relight(p.part, { depth: p.depth, relief: p.relief, reliefPx: p.reliefPx, lightDeg: p.lightDeg, elevationDeg: p.elevationDeg, lightColor: p.lightColor, diffuse: p.diffuse, specular: p.specular, shininess: p.shininess, ambient: p.ambient })
      return text(`relit ${p.part}${p.relief ? ` (${p.relief})` : ''}${p.specular ? ' glossy' : ''}`)
    },
  })

  const layoutPoints = defineTool({
    name: 'layout_points',
    label: 'layout points',
    description: 'Compute + register a named compositional target set so place_at can name it: thirds / golden power points, or a perspective "recede" line of stations (foreground→vanishing). Data only — no geometry committed.',
    promptSnippet: 'layout_points(set, kind, …) — register thirds/golden/recede targets',
    parameters: Type.Object({
      set: Type.String({ description: 'scope name, e.g. "power"' }),
      kind: Type.Union([Type.Literal('thirds'), Type.Literal('golden'), Type.Literal('recede')]),
      extent: Type.Optional(Type.Number()),
      vanishingX: Type.Optional(Type.Number()),
      vanishingY: Type.Optional(Type.Number()),
      baseX: Type.Optional(Type.Number()),
      baseY: Type.Optional(Type.Number()),
      count: Type.Optional(Type.Integer()),
      maxDepth: Type.Optional(Type.Number()),
      near: Type.Optional(Type.Number()),
      far: Type.Optional(Type.Number()),
    }),
    async execute(_id, p) {
      const recedeOpts =
        p.kind === 'recede'
          ? { recede: { vanishing: { x: p.vanishingX ?? 0, y: p.vanishingY ?? 0 }, base: { x: p.baseX ?? 0, y: p.baseY ?? 0 }, count: p.count ?? 3, maxDepth: p.maxDepth, near: p.near, far: p.far } }
          : { extent: p.extent }
      const r = session.layoutPoints(p.set, p.kind, recedeOpts)
      return text(`target set "${p.set}" (${p.kind}) → ${r.keys.join(', ')}${r.scales ? `; scales ${r.scales.map((s) => s.toFixed(2)).join(', ')}` : ''}. place_at can name ${p.set}.<key>.`, { ...r })
    },
  })

  const render = defineTool({
    name: 'render',
    label: 'render',
    description: 'Render the current document with magenta construction guides (grid, centre cross, diagonals, golden rings) so you can JUDGE centring/symmetry/balance — an image (vision) or the SVG source. Critique then revise.',
    promptSnippet: 'render() — see the current design to self-critique',
    parameters: Type.Object({}),
    async execute() {
      session.rendered++
      const doc = session.document
      const { svg, warnings } = compileToSvg(doc)
      const guided = withGuides(svg, doc.size)
      const head = warnings.length ? `Rendered (warnings: ${warnings.join('; ')}).` : 'Rendered (no warnings).'
      if (opts.vision) {
        return { content: [{ type: 'text' as const, text: `${head} Construction guides in magenta — judge with them, plus measure_composition for numbers.` }, pngToImageContent(guided, doc.size)], details: { warnings } }
      }
      return { content: [{ type: 'text' as const, text: `${head}\nSVG source:\n${svg}` }], details: { warnings } }
    },
  })

  const measureComposition = defineTool({
    name: 'measure_composition',
    label: 'measure composition',
    description: 'Measure the live composition (balance, coverage, weight hierarchy) and return the numbers + flagged problems so you judge placement with data, not vibes. Call between authoring steps.',
    promptSnippet: 'measure_composition() — measured balance/coverage/weight check',
    parameters: Type.Object({}),
    async execute() {
      const r = session.report()
      return text(compositionSummary(r), { balanced: r.balanced, hasWeightHierarchy: r.hasWeightHierarchy, balanceOffset: r.balanceOffset, coverage: r.coverage, notes: r.notes })
    },
  })

  const undo = defineTool({
    name: 'undo',
    label: 'undo',
    description: 'Revert the last design step (the document and the part registry roll back together). Use it to fix a bad placement instead of rebuilding.',
    promptSnippet: 'undo() — revert the last step',
    parameters: Type.Object({}),
    async execute() {
      const ok = session.undo()
      return text(ok ? `undid last step (depth ${session.depth})` : 'nothing to undo')
    },
  })

  const finalize = defineTool({
    name: 'finalize',
    label: 'finalize',
    description: 'Finalize when the design is coherent: optimize the SVG + emit light/dark/mono/favicon variations. Ends the session. Only call once the render + measured composition look shippable.',
    promptSnippet: 'finalize() — optimize + emit variations, then stop',
    parameters: Type.Object({}),
    async execute() {
      if (session.partIds.length === 0) throw new Error('nothing to finalize — add parts first')
      const r = session.finalize()
      return { content: [{ type: 'text' as const, text: `Finalized: optimized SVG + ${r.variations} variations. Done.` }], details: r, terminate: true }
    },
  })

  return [setCanvas, addPart, addFringe, readsAsOne, nest, placeAt, echo, relight, layoutPoints, render, measureComposition, undo, finalize]
}
