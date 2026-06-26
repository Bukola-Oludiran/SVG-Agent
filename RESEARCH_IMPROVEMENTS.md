All findings confirmed against source. The `align`/`distribute` stub, the `value: z.number()` narrowing, the empty-canvas-passes compile gate, and the missing clip/mask Def kinds are all exactly as described. Here is the recommendation doc.

---

# svg-agent — Prioritized Improvement Recommendations

## 1. State of the tool

`svg-agent` is an autonomous logo generator that compiles a typed, normalized scene-graph IR (`src/ir/types.ts`) into pixel-exact SVG through a `plan → compose → raster+guides → critique → revise → finalize` loop. Its headline value — and it is genuinely well-built — is a **coordinate + declarative-symmetry system that keeps geometry off the LLM**: authoring happens in normalized center-origin, y-up space where "centered" is literally `(0,0)`, a single `npMatrix` affine (`coords/space.ts`) converts to pixels exactly once, and every symmetry op (mirror/radial/repeat/array) is a matrix instance composed in that one space (`resolve.ts:139-176`), so symmetry is exact-by-construction and unit-tested. The schema is zod-derived (one source of truth for both the model-facing JSON Schema and runtime validation), the critic edits the IR with typed by-id patch ops rather than regenerating, and best-IR retention protects the shipped artifact. The two real weaknesses are **expressiveness** (the IR's geometric vocabulary is shallow — no clip/mask/hole primitive, so every concave or holed shape collapses to a hand-traced path, re-introducing the exact pixel-arithmetic the design exists to remove) and **loop honesty** (a blanked canvas passes the revision gate, advertised constraints silently no-op, and the critic is an uncalibrated single-shot judge).

## 2. Prioritized improvements

| Improvement | Severity | Effort | One-line proposal |
|---|---|---|---|
| Add `fill-rule` to Paint | High | S | Emit optional `fillRule?: 'nonzero'\|'evenodd'` so the LLM punches holes (donuts, letter counters) with one path — ships today. |
| Add real clip/mask primitive | High | M | New `clipPath`/`mask` Def kinds + `Base.clip`/`Base.mask` ref fields, emitted as `clip-path="url(#id)"`; closes the headline expressiveness gap. |
| Fix blank-canvas / regressed-`current` adoption | High | M | Gate patch adoption on a leaf-shape-count floor + make revision score-monotonic, not just "compiles clean". |
| Implement (or remove) `align`/`distribute` | Medium | M | The machinery exists — wire a `bbox()` helper into `applyConstraint`; if not, delete them from the schema to stop the silent no-op. |
| Widen critic `setAttr` value type | Medium | S | Schema says `value: z.number()` but applier accepts `unknown` — widen to `number\|Vec2\|Vec2[]\|Color` so vertex/center nudges are expressible. |
| Ground the critic in deterministic facts | Medium | M | Feed the critic an IR/raster fact-sheet (symmetry present?, shape count, bbox-center offset) + split into sub-scores; stops a weak judge owning floor and stop-condition. |
| Add ribbon / taper primitive | Medium | L | `{kind:'ribbon', spine, widthProfile}` → perpendicular-offset → one closed path; gives tapered quills/petals/strokes. |
| Add text-to-outline export | Medium | L | opentype/fontkit glyph→`PathCmd[]` pass + a bundled font so wordmarks are font-independent and deterministic. |
| Handle blind critic when vision off | Low | S | Expose `backendHasVision()`; skip/cap critique when the backend can't see the PNG so a blind text judge can't auto-pass. |
| Author an illustration mode | Low | S | Sequence AFTER clip + ribbon land — otherwise it is just prompts over the same impoverished shapes. |
| Raster→vector ingest (vtracer) | Medium | M | Add a PNG→SVG trace path so a user can vectorize/reproduce an *existing* logo; the trace is ground-truth geometry, then re-author into clean named IR (see §3.4). |

> Severity/effort fold in verifier corrections: the critic-`setAttr` gap is real but secondary (setTransform + addSymmetry already cover dominant logo wins), and the `align`/`distribute` model-emission likelihood is lower than first framed (the prose IR guide never teaches constraints) — but the advertised-but-stubbed honesty defect stands.

## 3. Top 3 improvements

### #1 — Clip / mask + `fill-rule` (the headline expressiveness gap)

This is the single highest-leverage change and it splits into a near-free part and a real part. Ship them in order.

**Part A (Effort S, ship immediately) — `fill-rule` on Paint.** Today a donut or a letter counter (the hole in "O"/"A") can only be a hand-traced self-winding path. Exposing `evenodd` lets the LLM punch a hole by drawing an outer + inner subpath in one path.
- `src/ir/types.ts`: add `fillRule?: 'nonzero' | 'evenodd'` to `Paint` (interface at line 25).
- `src/ir/schema.ts`: add `fillRule: z.enum(['nonzero','evenodd']).optional()` to the Paint zod object (keep `types.ts`/`schema.ts` in lockstep as they already are).
- `src/compile/resolve.ts`: in `paintAttrs` (line 101-115) emit `out['fill-rule'] = paint.fillRule` when present.
- `src/llm/ir_guide.ts`: one line teaching "to cut a hole, draw the outer shape then the hole as a second subpath in the same path with `fillRule:'evenodd'`".

**Part B (Effort M) — real clip/mask primitive.** Add to the IR so both the JSON and any future surface benefit:
- `src/ir/types.ts`: extend the `Def` union (line 140-144) with `| { kind:'clipPath'; id:string; shape:Shape }` and `| { kind:'mask'; id:string; shape:Shape }`, and add `clip?: string` / `mask?: string` to `Base` (line 51-55).
- `src/ir/schema.ts`: add the two `Def` variants to the discriminated union and the two optional ref fields to the base fields.
- `src/compile/resolve.ts`: in the def-emitter (around line 277+) add `clipPath`/`mask` cases that wrap `emitShape(d.shape)` in `<clipPath clipPathUnits="userSpaceOnUse">` / `<mask>`. **Load-bearing detail:** the clip region must render in the same normalized userSpace as everything else (it lives inside the one outer `npMatrix` group), so set `clipPathUnits`/`maskContentUnits="userSpaceOnUse"` explicitly — the default `objectBoundingBox` would misplace the region. In `emitShape`, add `...(shape.clip ? {'clip-path':`url(#${shape.clip})`} : {})` (and the mask analogue) to every primitive/group's attr bag.
- `src/llm/ir_guide.ts`: a "BOUNDING A REGION" section — "to draw inside an arbitrary region, author the region as any primitive and reference it via `clip`; never hand-trace."

### #2 — Fix blank-canvas / regressed-`current` adoption (loop honesty)

The patch-adoption gate at `generate.ts:104-110` adopts `current = patched.doc` iff `warnings.length === 0 && patched.applied > 0`. But `compileToSvg` only warns on palette-ref cycles, unknown refs, and unimplemented constraints (`resolve.ts:80,85,272`) — an IR whose `root.children` is **empty** (e.g. several `remove` edits) compiles with **zero warnings** and is adopted. Best-IR retention still protects the *final* artifact, but the loop then critiques a blank PNG for the rest of the budget. There is also no regression guard: the patch is scored only one round later and adopted purely on the compile gate, never compared to the pre-patch score.

- `src/pipeline/generate.ts`: before adopting `patched.doc`, walk leaf shapes (reuse the `collectIds` tree-walk pattern at line 51-56, but count drawable leaves) and **reject adoption** if the patched IR has 0 leaves or a >50% drop vs the pre-patch count — log `"edits would blank/gut canvas — skipped"`.
- Then make it **score-monotonic**: after applying a surviving patch, re-critique (one extra call) or compute a cheap deterministic proxy (non-background pixel coverage from the existing raster) and set `current = patched.doc` only when the new score ≥ pre-patch score − tolerance; otherwise keep the prior `current`. This turns "retain the best at the end" into "never regress during the loop," reclaiming the wasted revision budget.

### #3 — Implement or remove `align` / `distribute` (advertised-but-stubbed)

`Constraint` declares `align` (edge: left/right/top/bottom/cx/cy) and `distribute` (axis x/y) in both `types.ts:151-152` and the schema (including the flat variant the weak models actually receive), but `applyConstraint` (`resolve.ts:270-273`) just pushes a warning and skips, while `centerOn`/`concentric` are fully implemented right above it. Layout intent the model can express is silently dropped — a direct hit on the "spatial work the LLM is bad at" promise for multi-element lockups.

The honest fix — implement them; the machinery exists:
- `src/compile/resolve.ts`: add a small `bbox(shape): {minx,maxx,miny,maxy}` helper by extending the same per-primitive switch already in `geomCenter` (line 180-202). For `align`, compute node A's chosen edge from its bbox and translate A so that edge matches B's (reuse `setCenter`/the translate machinery at line 217-223). For `distribute`, sort the referenced ids by axis position and set even spacing between bbox centers.
- Add the `align`/`distribute` cases to `applyConstraint` alongside `centerOn`/`concentric`.

If implementing is out of scope this cycle, the cheaper honest move is to **delete `align`/`distribute` from `Constraint` in `types.ts` and the zod schema** so the model cannot emit a constraint that is silently dropped. Do not leave it advertised-but-stubbed.

### #4 (new capability) — Raster → vector INGEST via vtracer (reproduce/vectorize an existing logo)

Today svg-agent only AUTHORS from a text brief; it has no way to take an existing raster logo (PNG/JPG) and turn it into IR. That is a real, recurring ask ("make THIS logo an SVG"), and a text-brief-only agent structurally cannot reproduce a specific reference — it has never seen it. The fix is a **trace-then-re-author** ingest path. Proven in-session on the AKILI mark (`dist-akili/akili_trace_poly.svg`): the autonomous text-brief agent and a hand-author both mis-read the icon as "5–6 flat towers"; **vtracer reproduced the true structure exactly** (two faceted buildings whose lit/shadow faces + negative-space corners imply 3D) because it reproduces what is actually there — there is no interpretation step to get wrong.

**Tool.** [`vtracer`](https://github.com/visioncortex/vtracer) (visioncortex, MIT, Rust) — the best programmatic *color* tracer; also ships a WASM/lib build and a Node binding (`@neplex/vectorizer`). Verified working: `vtracer 0.6.5` via `cargo install vtracer` (no Homebrew formula — `brew install vtracer` resolves to unrelated casks). Alternatives considered: `potrace` (mono-only, needs pre-binarize; best curves), `autotrace` (color, older), `imagetracerjs` (pure-JS/npm, no native dep — likely the best fit to vendor since it runs in-process alongside resvg), Inkscape's Trace-Bitmap (potrace under the hood), and `vectorizer.ai` (paid REST API, highest quality). For a geometric logo, **polygon mode** is the right call.

The command that worked (flat-color geometric mark):
```bash
vtracer -i icon.png -o trace.svg \
  --mode polygon \        # straight edges (use 'spline' for the swoosh-type curves)
  --filter_speckle 8 \    # discard anti-alias slivers < 8px
  --color_precision 5 \   # fewer color buckets
  --gradient_step 32      # merge gradient bands toward flat color
```

**The catch (why trace ≠ done).** Traced output is geometrically faithful but inert: anonymous `<path>`s with raw hex fills, no ids/layers, **wordmarks become outlined glyph paths (not editable `<text>`)**, stair-stepped edges when the source is low-res, and metallic gradients explode into ~12 near-duplicate shades unless you pre-quantize. So tracing is the *front* of the pipeline, not the product.

**Proposed shape (Effort M), composes with everything in §4:**
- A new `src/ingest/trace.ts` step: `tracePngToPaths(png, opts) → { paths: {d, fill}[], viewBox }`. Vendor `imagetracerjs` (no native dep, runs next to resvg) or shell out to `vtracer` if present; keep it behind a capability flag like the LLM backends.
- **Pre-quantize** to ~4 colors before tracing (kills gradient banding) — `magick -colors N`, or an in-process k-means on the decoded pixels.
- Lower the trace into IR as a `path` per region (reuse `compile/path.ts` typed `PathCmd[]`, NOT raw `d` strings — so the result stays inside the one `npMatrix` userSpace and is editable). Map each traced fill onto a **named palette** entry by nearest-color so dark/mono/favicon variations keep working.
- **Trace the icon only; keep text as real `<text>`** (or as outlines once #2's text-to-outline export lands). Never trace a wordmark.
- Best end state = **trace → (optional) vision-assisted re-author**: feed the traced regions back as ground-truth geometry and let the compose/critique loop clean them into semantic groups (`building1`/`building2`, lit/shadow faces, negative-space gaps) — exactly the manual rebuild done in `dist-akili/design.v3.xml`. Tracing buys fidelity; re-authoring buys editability; the pipeline should offer both.

## 4. Do not break

These are the load-bearing wins; preserve them exactly:

- **The single-conversion coordinate system.** `npMatrix` in `coords/space.ts` applied once via one outer matrix group (`resolve.ts`) is the differentiator. Any new primitive (clip, ribbon) must author in normalized center-origin y-up and inherit that one outer matrix — never introduce a second pixel/top-left conversion site.
- **Matrix-exact declarative symmetry.** `symmetryInstances` (`resolve.ts:139-176`) composes affine matrices rather than duplicating per-shape geometry, and is exactness-tested. New surfaces must emit a `SymmetryNode` (a generator), never expand geometry early.
- **zod as the single source of truth.** The model-facing JSON Schema is derived from the same zod object that validates output, so COMPOSE output and runtime validation cannot drift. All IR additions (fill-rule, clip/mask, widened `setAttr`) must update `types.ts` and `schema.ts` in lockstep — keep validation in zod, not in any wire format.
- **Best-IR retention.** `generate.ts:80-83,117` only lets a *critiqued* IR win and finalizes from `best`, not `current`. The #2 fix tightens the *loop*; it must not weaken this final-artifact protection.
- **Critic-edits-not-regenerates + guardrails.** Typed by-id `PatchOp`s (`patch.ts`), `addSymmetry` promoting a hand-placed pair into an exact mirror, the `structuredClone` so failed patches never mutate the live IR, and the `UNSAFE_KEYS` prototype-pollution guard. When widening `setAttr`'s value type, keep `setNested` and the `UNSAFE_KEYS` guard intact.
- **Structured paths + dual flat/recursive schema.** No raw `d`/`matrix`/`points` strings originate from the model (`compile/path.ts`), and the depth-capped flat schema for recursion-averse function-calling models is a deliberate, documented fix — do not collapse it back to the recursive form.

---

Verified files: `/Users/damioludiran/jays-workspace/svg-agent/src/ir/types.ts`, `/Users/damioludiran/jays-workspace/svg-agent/src/ir/schema.ts`, `/Users/damioludiran/jays-workspace/svg-agent/src/compile/resolve.ts`, `/Users/damioludiran/jays-workspace/svg-agent/src/pipeline/generate.ts`, `/Users/damioludiran/jays-workspace/svg-agent/src/llm/schemas.ts`, `/Users/damioludiran/jays-workspace/svg-agent/package.json`. All gaps in the verified findings (`holdsUp:true` for both audits) confirmed against source; dropped/downweighted per verifier corrections (critic-`setAttr` impact lowered to low/med; `align`/`distribute` emission-likelihood note folded in). The XML-format research items (`grx-principles`, `svg-xml`, `xml-tradeoffs`) were design explorations, not gaps, so they are intentionally excluded from the improvement table; their net verdict is "stay JSON, prototype-first if at all," which does not contradict any recommendation above.
