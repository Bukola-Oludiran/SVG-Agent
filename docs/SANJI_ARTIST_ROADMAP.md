# Sanji Artist Roadmap

## The gap (what TREE3 exposed)

Sanji is an excellent vector **operator** substrate — typed IR, transforms, radial `symmetry`,
boolean/extrude on the text engine — and the agent prompt teaches **how to call the tools**. The
TREE3 session (a 30+ turn hand-sketch → logo recreation) revealed the real ceiling: the model can
*operate* the tools but cannot *design*. Every piece of art direction — composition, "reads as one,"
"snail-shell / trumpet," "perpendicular join," "parallax," weight hierarchy, "the side of the bump of
the 9" — was supplied verbally by the human and hand-translated into geometry by trial and error (the
wave tail was rebuilt ~4×). The next leap is not more tools; it is an **artist-intelligence layer**:
an art-intent vocabulary that maps to geometry, plus an agent that thinks and critiques like an artist.

---

## Track A — Substrate (engine / IR) — ✅ SHIPPED

Status: all five items landed; svg-agent suite 432 → **494 tests green**, typecheck clean, adversarial-reviewed (1 high / 5 med / 6 low confirmed, all fixed except the documented ~0.18% circle-fit under-bound under rotated+anisotropic scale). What shipped:
- **#1+#4 stroke styling** — `Paint.strokeDasharray:number[] / strokeLinecap / strokeLinejoin / vectorEffect`, threaded through types/zod/xml/resolve + LLM schema/guide + a drawOn-dash collision warning. (`test/paint-stroke-style.test.ts`)
- **#2 geometry module** `src/geometry/` — `vec`; `buildArcTable/sampleAt/sampleArc/pointTangentNormal/lengthOf/bbox`; `segIntersect/pathIntersect/trimAtIntersection`; `distributeAlong`; `offsetPath` (open-stroke outliner, never-throws, subpath-scoped close test). (`test/geometry.test.ts`)
- **#3 fit/padding** `Document.fit:{margin}` + content-AABB walker (curves/lines/primitives/symmetry instances; warns on un-measurable plain `text`; margin clamped). **Also fixed a latent bug: the root group's own `transform` was silently dropped** — now applied. (`test/fit.test.ts`)
- **#5 components** `src/components/` — `spiral` (archimedean/log), `fringe`, `sunburst`, `dashedCircle`. (`test/components.test.ts`)
- Public surface: `src/index.ts` re-exports geometry + components. New booleans export `unionRings`.

Original concrete gaps (now addressed):

1. **Static stroke styling.** `Paint` is `fill / stroke / strokeWidth / opacity / fillRule / filter` —
   no `strokeDasharray` / `strokeLinecap` / `strokeLinejoin`. Dash exists only as a draw-on *animation*
   in the compiler. We faked the dotted-then-dashed sun with rings of dots / tangent segments.
   → add these as first-class Paint fields.
2. **Open-stroke geometry module** *(the biggest single enabler).* `sampleAt(t)`,
   `pointTangentNormal(t)`, `pathIntersect(a, b)`, `trimAtIntersection`, `offsetPath`,
   `distributeAlong(path, n)`. We hand-rolled cubic sampling + segment–segment intersection + trim in
   the build script just to stop the bell "bleeding" through a neighbour. Booleans today are
   *filled-region* only; line art needs open-stroke ops.
3. **Fit / padding.** Auto-fit content to the viewBox with a margin — kills the manual
   "frame r1.07 wrapped in `scale: 0.888`" dance (the viewBox hard-clips ~0.98).
4. **Stroke-scale control.** Per-shape `vector-effect: non-scaling-stroke` and/or a global
   stroke-scale, so weight passes stay predictable under a fit-scale.
5. **Harvest TREE3 generators** into a components library (see B1): spiral (archimedean / log /
   nautilus), bell/trumpet tail, fringe/feathering, dashed/dotted ring, sunburst, wave-set, dune.

---

## Track B — Artist intelligence — *the leap*

> **STATUS — TRACK B COMPLETE (B1–B5 SHIPPED, 2026-06-25):** svg-agent 494 → **530 tests** green, typecheck clean, adversarially reviewed across two rounds (4 reviewer agents; fixed a `nearestAnchors` empty-map crash, an `anchor()` param-order mismatch, and a `compositionReport` transparent-background bug that dropped black ink — all regression-tested).
> - **B1** `src/design/anchors.ts` + `parts.ts` — `Anchor`/`Part`; `boxAnchors`/`circleAnchors`/`nearestAnchors`; `spiralPart`/`dashedRingPart`/`sunburstPart`/`fringePart`.
> - **B2** `src/design/vocabulary.ts` — `joinPerpendicular`/`joinTangent`/`readsAsOne`/`nest`/`echo`/`placeAt` (joinPerpendicular = the generalized TREE3 bell).
> - **B3** `src/design/guides.ts` — `thirds`/`goldenRatioPoints` power points, `perspectivePoint`/`perspectiveScale`/`recede` (the missing perspective primitive), `thirdsLines`/`perspectiveLines`. (Resolver-level `grid`/`snap`/`goldenRatio` already existed.)
> - **B4** `src/llm/ir_guide.ts` `ARTIST_DESIGN_GUIDE` (construction passes, composition, weight hierarchy, read-as-one, depth, reference-reading) wired into the logo compose+plan prompts.
> - **B5** `src/design/critique.ts` `compositionReport`/`compositionSummary` — deterministic balance/coverage/weight-hierarchy metrics injected into the critic prompt; aesthetics rubric added to `CRITIC_SYSTEM`; **falsifiable discriminator tests** (lopsided → flagged, no API key needed).
> Caveat: the LLM-driven critic discriminator (bad comp → low score + fixing edit) is key-gated; the deterministic `compositionReport` discriminator stands in for CI.

### B1. Semantic anchors on parametric components (art-speak → geometry)
The deepest TREE3 lesson: the human directed via **named landmarks that did not exist as addressable
names** — "the side of the bump of the 9," "terminate at the neighbour's spine," "the mouth of the
bell." Components should expose semantic anchors:
- spiral → `{ apex/center, outerEdge, flank(left|right), mouth, tailTip }`
- frond → `{ base, spine(t), tip }`; circle → `{ cardinal(N|E|S|W), point(θ) }`; bell → `{ throat, mouth, rim }`

Then "touch the side of the bump" resolves to `spiral.flank('left')`, and "join perpendicularly"
to `joinPerpendicular(a, b.nearestAnchor)`. This one idea would have collapsed most of the session's
churn.

### B2. Design-intent vocabulary (executable relationships)
Named operations over the geometry module that encode artistic intent — the artist's unit of thought,
so the LLM composes in *these*, not raw beziers:
- **composition**: `focalAt`, `placeOnThirds`, `balance`, `leadingLine`, `negativeSpaceCheck`
- **relations**: `readsAsOne(a, b)` (tangent/perpendicular bridge), `nest(a, b)` (snail-shell),
  `echo(motif, scale)`, `parallaxLayers(items, depth)`
- **rhythm**: `distributeEven(path, n)`, `taper`, `fringe` / `hatch`
- **line idiom**: weight hierarchy (frame heavy → detail light), `dash` / `dot` textures, cap/taper

### B3. Construction-guide layer (gesture-first)
Non-rendered guides the artist lays down first and shapes snap/relate to: rule-of-thirds frame, axes,
golden frames, **perspective lines**, gesture curves. "Put the smallest spiral on the perspective
line" / "move it to roughly overlap" become snap-to-guide instead of eyeball-and-measure.

### B4. Artist system prompt (think, don't just operate)
Rewrite the agent prompt around **design thinking**:
- construction discipline: silhouette → big shapes → structure → detail → texture → **weight pass** →
  color pass (exactly the TREE3 order, made explicit).
- state the *intent* before the geometry ("the waves read as one receding chain"), then realize it.
- composition principles (focal hierarchy, negative space, balance, rule of odds, rhythm); line-weight
  hierarchy as a deliberate pass; reference-reading = **extract structure, don't trace** (the Picasso
  lesson — a tracer gives dead geometry).

### B5. Artist-grade critic (aesthetics, not just fidelity)
A vision critic with an **art rubric** rather than "matches the reference": focal clarity, balance,
rhythm/spacing evenness, weight hierarchy, alignment, silhouette readability, "does it read as
intended." Returns **design edits** (even the spacing, lighten detail strokes, strengthen the focal) —
the aesthetic analog of the bench's adversarial verify pass.

---

## Sequencing
1. Track A #1–#3 (substrate unblocks everything).
2. B1 anchors + B2 vocabulary built over A#2's geometry module; harvest TREE3 generators as the first components.
3. B3 guides.
4. B4 prompt + B5 critic (the intelligence — needs the vocabulary to exist first).

## Verification (falsifiable, bench-style)
- Geometry module: trim / intersect / offset / distribute unit tests.
- **Critic discriminator**: feed a deliberately bad composition (off-balance, uneven rhythm, flat
  weights) → assert it flags the problems and emits the fixing edits (mirrors Sanji's
  asymmetry-discriminator test).
- End-to-end: a brief → a logo that the critic *and* a held-out judge rate as *composed*
  (focal / balance / rhythm), not merely "drew the listed things."

## Wiring — design-mode agent (SHIPPED 2026-06-25)
The design vocabulary is now an agent **tool surface**, designed via an 8-agent research+synthesis
workflow. Chosen shape: a stateful **`DesignSession`** (`src/agent/session.ts`) — the "document under
construction" the IR can't hold (anchors have no IR kind) — over `History<Snap>`, where every intent
lowers to `insert`/`replace` PatchOps through `applyPatch` (atomic commit; doc+registry undo in lockstep;
deterministic id minting). It's exported from `index.ts` as the **key-free shared core** any driver
(ASA-V5 / OpenPencil) can call. On top: an additive **`mode:'design'`** branch in `runAgent`
(`src/agent/run.ts`) with thin `defineTool` wrappers (`design-tools.ts`: set_canvas / add_part /
add_fringe / reads_as_one / nest / place_at / echo / layout_points / render / measure_composition / undo
/ finalize — all flat schemas), the `DESIGN_VOCAB_GUIDE` + `.pi/SYSTEM.design.md` artist persona, and a
`cli` `--mode design`. Logo/illustration paths byte-identical. svg-agent **547 tests** green; 2 adversarial
review rounds (no critical bugs; hardened layoutPoints empty-result). The LLM can now BUILD by naming
parts + relationships and self-check via measure_composition — the TREE3 churn, gone.

## Tie to ASA V5
Artist-grade Sanji is the **coherence engine** for ASA V5's generated assets: the intent vocabulary +
critic are exactly what make a generated visual identity coherent rather than a pile of correct shapes.
The component library (spiral / fringe / wave / wordmark) becomes ASA's editable asset generators. The
`DesignSession` core is the headless seam ASA-V5 drives without a model.
