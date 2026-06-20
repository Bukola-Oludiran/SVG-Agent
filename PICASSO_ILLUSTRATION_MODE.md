All references confirmed. Here is the design doc.

---

# Picasso — svg-agent Illustration Mode (Vector Skeuomorphism)

> Status: design (deferred). Synthesizes three independently-verified design threads (substrate-fit, mode-architecture, primitives-and-example), all `holdsUp: true`. Verifier corrections are folded inline and flagged **[correction]**.
> Scope: `~/jays-workspace/svg-agent`. Test baseline at write time: **38 green** (the "35 tests" in memory is stale drift).

---

## 1. What Picasso Is + the Decision

**Picasso is a second *Mode* of svg-agent, not a separate project.** svg-agent today generates flat vector **logos** (IR-first: plan → compose → vision-critique → revise, deterministic resolver, normalized center-origin coords). Picasso adds an **illustration mode** that produces *vector skeuomorphism* — tactile, "fake-3D" objects (a turntable, a Game Boy, a laptop with a sticker) built from flat SVG primitives that read as physical because of layering, shadow, bevel, material, and controlled imperfection.

**Why a Mode and not a project / pipeline rewrite.** The `Mode` abstraction already exists and the whole pipeline is mode-parameterized:

- `Mode = { name, planSystem, composeSystem, criticSystem }` — `src/modes/types.ts:5-13`
- `logoMode` is the *only* instance today — `src/modes/logo.ts:48-53`
- Pipeline threads a mode end-to-end: `generate.ts:59` (`mode = opts.mode ?? logoMode`), `plan.ts:7`, `compose.ts:10`, critique via `mode.criticSystem`; `engine.ts:25-37`.

So **the "Mode switch" the brief imagines already shipped.** Picasso is *one new `Mode` object* + a set of **additive, optional** IR fields and Def variants + **deterministic resolver passes**. Logo mode and all 38 tests are untouched (every addition is a new optional field or a new `Def`-union variant). **[correction]** Do **not** build a new mode-switching mechanism — only a second Mode *object* is needed.

### The 5 realism tricks

| # | Trick | Skeuomorphic cue |
|---|-------|------------------|
| 1 | **Cardboard-cutout layering** | Back-to-front stacked layers read as depth (laptop lid behind sticker behind text). |
| 2 | **Hard vs soft drop shadow** | A near object casts a tight hard shadow; a tall body casts a large soft one. Sells "hovering above." |
| 3 | **Light-top / dark-bottom bevel** | A molded-plastic / metal edge: light inner highlight on the lit edge, dark inner shadow opposite. |
| 4 | **Gradients-as-materials** | Matte plastic (soft linear), glossy screen (harsh white→transparent diagonal), brushed metal / CD (conic sweep). |
| 5 | **Controlled imperfection** | Slight random sticker tilt, peeling corner, seam micro-gap — *deterministic* "human" jitter. |

A single **global light source** drives tricks 2, 3, and 4's directional cues — picked once by the Orchestrator, never re-derived per shape.

---

## 2. Substrate Fit

Status of each trick against the **current** IR + resolver. Citations are `file:line` in `~/jays-workspace/svg-agent`.

| Trick | Status | Already supported (file:line) | Missing |
|-------|--------|-------------------------------|---------|
| **1 Layering** | ✅ **Full** | `Group.children: Shape[]` paint in array order = back-to-front; emitted in order (`types.ts:57-60,158-166`; `resolve.ts:357-362,499`). Nested groups give the stack natively; `ir_guide.ts:25` documents nesting. | Nothing. |
| **2 Drop shadow** | ⛔ **Blocked (unreachable)** | `dropShadow` Def exists and compiles to a real `feDropShadow` (`types.ts:143`; `resolve.ts:316-331`). dx/dy/blur/color parameterizable. resvg **does** render it *when referenced*. | **FATAL: no attachment path.** `Paint` is `{fill,stroke,strokeWidth,opacity}` only (`types.ts:25-30`); `paintAttrs` never emits a `filter=` attribute (`resolve.ts:101-115`); `emitShape` spreads only `{...id,...transformAttr,...paint}` (`resolve.ts:360,369,381,…,468`). The shadow Defs are **dead code** nothing can point at. |
| **3 Bevel** | ⛔ **Blocked ×2** | `innerShadow` Def exists & compiles (`types.ts:144`; `resolve.ts:332-342`). | (a) Same missing `filter` reference as trick 2. (b) **[correction]** Even once reachable, the existing `innerShadow` is **not a true inset** — it is `feOffset → feGaussianBlur → feComposite operator="over"` against `SourceGraphic`, i.e. a smear *over* the shape, not an inset against `SourceAlpha`. A correct bevel needs a *new* two-tone (light-top/dark-bottom) filter; it cannot reuse `defEl`'s `innerShadow` branch. |
| **4 Materials** | 🟡 **Partial** | `linearGradient` + `radialGradient` Defs compile to objectBoundingBox gradients with stops (`types.ts:141-142`; `resolve.ts:289-315`), attachable via `fill:{kind:'url',id}` (`types.ts:22`; `resolve.ts:74-76`). Matte-plastic (soft linear) and radial sheen are expressible **today**. Linear angle is fully expressible via `from/to`. | (i) **No per-stop opacity** — `GradientStop` is `{offset,color}`, `stopEls` emits only `stop-color` (`types.ts:136-139`; `resolve.ts:280-286`) → glossy white→**transparent** gloss, the single most iconic skeuo cue, is inexpressible. (ii) **No conic** gradient (`Def` union has only linear/radial/dropShadow/innerShadow). (iii) **No** radial/conic rotation escape hatch. |
| **5 Imperfection** | 🟥 **Mostly missing** | Per-shape `transform.rotate` (one fixed value) resolves deterministically (`types.ts:36`; `resolve.ts:119-129`). | No seeded jitter, no peeling-corner motif, no seam affordance. Pipeline is deterministic-by-design with **no jitter hook**. |

Two cross-cutting gaps and two **[correction]**s that the build must own up front:

- **No global light model.** Nothing in `Document` holds a light; today dx/dy and bevel direction would be hand-set per shape → inconsistent, non-physical lighting. (Genuinely absent — grep finds no `light`/`material`/`bevel` fields.)
- **No material vocabulary, no presets.** The model would hand-build every gradient each time.
- **[correction] Gradient coordinate-space leak.** The resolver hardcodes `gradientUnits="objectBoundingBox"` (`resolve.ts:296,309`), so gradient `from/to/center/r` live in **0..1 bbox space**, *not* the −1..1 center-origin y-up space the rest of the IR uses. The "any new gradient geometry inherits clean npMatrix handling" claim is **false for gradients** (true for *filters*, which are userSpaceOnUse inside the npMatrix group). The material work must **document and convert** the gradient convention (a conic `center` should be `{0.5,0.5}`, not `{0,0}`).
- **[correction] `defEl` is untested.** No test emits *any* Def into `<defs>`; `defEl` (`resolve.ts:289-343`) has **zero coverage**. Whether resvg faithfully renders `feDropShadow` and an inset bevel under the flipped outer matrix is **load-bearing and unverified for the QC loop** — promote to a required spike (§6, Slice 0).
- **Mode mechanism already exists** (`modes/types.ts`, `generate.ts:59`); `ir_guide` is logo-centric ("usually omit defs" `ir_guide.ts:46`, `r ≤ 0.85` centering). Need a second Mode object + illustration guide, **not** a switch.

**The one-line fix that unlocks the most:** add `filter?: string[]` to `Paint` and emit it in `paintAttrs`. That single **S** change resurrects the already-built `dropShadow`/`innerShadow` Defs and moves trick 2 from BLOCKED to WORKING (trick 3 partially — its filter still needs the bevel rewrite). **[correction]** Step-1 unblocks trick 2 cleanly; calling it "unblocks tricks 2 and 3" is optimistic given the broken inner-shadow filter.

---

## 3. The Illustration-Mode Pipeline Plug-in

The brief's four conceptual agents map onto the **existing** four pipeline stages plus **one new deterministic resolver pass** — zero pipeline rewrite.

```
 Brief
   │
   ▼  ── Orchestrator ───────────────  plan.ts  (illustrationMode.planSystem)
   │     • decompose object into a NAMED back-to-front LAYER STACK
   │     • pick ONE globalLight.angleDeg  ← the whole skeuo look hangs off this
   │
   ▼  ── Geometry ──────────────────  compose.ts  (illustrationMode.composeSystem)
   │     • author IR exactly as today: groups in painter order
   │     • tag each layer with material:<preset> and (optional) filter ids
   │     • the model writes NO gradient stops, NO shadow offsets, NO bevel dirs
   │
   ▼  ── Material-Shader ───────────  resolve.ts  applyMaterials()  ← NEW deterministic pass
   │     • runs BEFORE defEl emission
   │     • reads doc.globalLight + each shape.material from a PURE table
   │     • injects fill gradient Def + bevel Def + drop-shadow Def per shape
   │     • conic → synthesized clipped wedge-fan  (resvg has no native conic)
   │     • all offsets = one trig call on globalLight.angleDeg (with y-flip)
   │     • seeded imperfection pass (deterministic PRNG, stable id order)
   │
   ▼  ── QC ────────────────────────  critic.ts + overlay.ts  (illustrationMode.criticSystem)
   │     • render PNG with a LIGHT-DIRECTION overlay (not the logo golden-ring)
   │     • rubric: lighting-consistency, material believability, depth ordering,
   │       shadow hardness, tasteful (not chaotic) imperfection
   │
   ▼  ── Revise ────────────────────  patch.ts  (UNCHANGED ops, see caveat)
         • setAttr a material / light angle → applyMaterials re-derives on next resolve
```

### Where each piece of physics lives

- **Global light source = `Document.globalLight`** (Document-level, answer (a) from the threads). The Orchestrator's plan prompt sets it **once**. Shadow dx/dy and bevel light/dark sides are **derived** from it in the resolver — never authored per shape.
- **Material → gradient/bevel/shadow derivation = `applyMaterials()` in `resolve.ts`** (deterministic, answer (b)). This is the same "expand-in-resolver, keep-math-off-the-model" pattern as the existing symmetry expansion (`resolve.ts:139-176`) and constraint resolution (`resolve.ts:231-275`). It is table-driven and pure, so materials stay **patchable** and the whole design stays **relightable**.
- **Pixel math stays off the model.** The model writes an abstract `angleDeg` and a `material` enum; the resolver does every trig call, every stop, every offset. The single normalized→pixel step (`npMatrix`, `space.ts`; `resolve.ts:498`) is untouched.

### Caveats the build must own (verified)

- **[correction] y-up → y-down.** Authoring space is y-up (`space.ts`); SVG filter/gradient space is y-down. The "one trig call on `doc.light`" must apply the **y-flip**, or shadows/bevels point the wrong way. Add a render check that the deck shadow actually falls visually downward — flipped-parent-matrix filter spaces are a classic inverted-shadow bug source.
- **[correction] Revise is NOT free.** The critic's `PatchOp` schema constrains `setAttr` to `value: z.number()` (`schemas.ts:54-56`), and the critic's `Color` union lacks `{kind:'url'}` (`schemas.ts:31-36`), and its op set has no insert/replace and a restricted `SymmetryOp`. So **today the critic cannot set a string `material`, cannot attach a gradient fill, and cannot add a shadow.** To make materials patchable/relightable as claimed, widen the critic `setAttr` value to accept strings (or add a dedicated `setMaterial` op) **and** add `Color{kind:'url'}` + a `filter` field to the critic's compact `Paint`. This is part of Slice 4, not free.
- **[correction] resvg spike gates QC.** If resvg drops `feDropShadow`/inset filters, the vision critic is blind to tricks 2/3 and the loop can't grade them. Run the spike first (§6).
- **[correction] Dual schema surface.** `schema.ts` has both the recursive `DocumentSchema` (115-122) and a flat `DocumentFlatSchema`/`leafSchemas` (130-159) for recursion-averse function-calling models. New `Base` fields via the **shared** `baseFields` (56-60) propagate to both automatically — but keep the mirror in sync.

---

## 4. Concrete IR Additions (TypeScript)

All additions are **optional** and **additive** — they slot into the existing `Def` discriminated union (`schema.ts:95-100`) and `baseFields` (`schema.ts:56-60`), so logo mode and the 38 tests are unaffected.

### 4.1 The prerequisite: `Paint.filter`

```ts
// src/ir/types.ts — extend Paint (types.ts:25-30)
export interface Paint {
  fill?: Color
  stroke?: Color
  strokeWidth?: number
  opacity?: number
  filter?: string[]   // NEW: ordered list of Def ids (bevel before shadow)
}
// resolve.ts paintAttrs: when paint.filter is set, apply it.
// SVG allows ONE filter attr per element → chain multiple via nested <g filter="url(#…)">
// wrappers (outermost applied last). Decide nested-<g> vs single merged <filter>
// BEFORE implementing — patch.ts findById recurses into groups, so a wrapper <g>
// with no id still resolves the inner shape. (open question, §below)
// schema.ts: filter: z.array(z.string()).optional() on the Paint object.
```

### 4.2 Per-stop opacity (unlocks glossy white→transparent)

```ts
// src/ir/types.ts (types.ts:136-139) + schema.ts:93
export interface GradientStop {
  offset: number
  color: Color
  opacity?: number   // NEW → emit stop-opacity in stopEls (resolve.ts:280-286)
}
// variations.ts mapDocColors carries it for free via {...st, color: fn(st.color)} (variations.ts:47).
```

### 4.3 `conicGradient` Def (brushed metal / CD)

```ts
// src/ir/types.ts Def union (types.ts:140-144) + schema.ts discriminatedUnion (95-100)
| { kind: 'conicGradient'
    id: string
    center: Vec2          // BBOX-RELATIVE 0..1 (default {x:0.5,y:0.5}) — NOT center-origin
    fromAngleDeg?: number
    stops: (GradientStop & { angle?: number })[] }
// resvg has NO native conic (verified: conic fill → pure-white rect). The resolver
// SYNTHESIZES it: replace the host shape with a clipped <g> of N wedge <path> sectors
// (default N=48; consider material-dependent N), each a triangle fan from center
// filled with the stop color at its mid-angle, clipped to the host via <clipPath>.
// [correction] "clipped to host" needs a clipPath, but the Def union has NO clipPath
// kind — add one (or a resolver-internal clip) as part of this slice. Verified the
// wedge-fan+clipPath approach renders (2536px / 106 colors in resvg).
```

### 4.4 `Bevel` Def (two-tone, derived from light)

```ts
// src/ir/types.ts Def union + schema.ts
| { kind: 'bevel'
    id: string
    widthPx?: number
    intensity?: number
    lightColor?: Color    // default derived from globalLight
    darkColor?: Color }
// Resolver expands ONE bevel id into a SINGLE synthesized <filter> with a correct
// INSET highlight on the lit edge (dir = +cos/+sin of globalLight.angleDeg) and a
// correct INSET dark on the opposite edge, merged over the source.
// [correction] MUST be a NEW correct inset filter (feFlood + feComposite operator
// "out"/"in" against SourceAlpha) — do NOT delegate to the existing innerShadow
// branch (resolve.ts:332-342), which is operator "over" = a smear, not an inset.
```

### 4.5 `GlobalLight`, `MaterialPreset`, deterministic imperfection

```ts
// src/ir/types.ts — Document gains (types.ts:158-166) + DocumentSchema (schema.ts:115-122)
export interface Document {
  // …existing…
  globalLight?: { angleDeg: number; intensity?: number; elevation?: number } // default {angleDeg:90}
  imperfection?: { seed: number }
}

// Base gains (via shared baseFields → both recursive + flat schemas):
export type MaterialPreset =
  | 'matte-plastic' | 'brushed-metal' | 'glossy-screen'
  | 'matte-paper'   | 'rubber'        | 'glass'

interface BaseAdditions {
  material?: MaterialPreset
  elevation?: number   // shadow-size hint (bigger = taller = softer/larger cast shadow)
  jitter?: {
    rotationDeg?: number          // ± up to N degrees, seeded
    offset?: number               // ± normalized nudge, seeded
    peelCorner?: 'tl' | 'tr' | 'bl' | 'br'
  }
}
// schema.ts baseFields (56-60): material: z.enum([...]).optional(); elevation, jitter optional.
// applyMaterials() expands material → (a) fill gradient Def aligned to globalLight
// (conic for brushed-metal, soft linear for matte-plastic, white→transparent diagonal
// for glossy-screen, flat for matte-paper), (b) bevel Def oriented to light, (c) drop
// shadow whose dx/dy follow light and blur scales with elevation. Explicit fills/filters
// always win. Auto Def ids are deterministic (e.g. __mat_<shapeId>).
// Imperfection: seed a mulberry32 PRNG from imperfection.seed, walk shapes in stable id
// order, consume deterministic draws per jitter → same IR yields same SVG (revise stays stable).
```

> **[correction]** `elevation` was used in the worked example but never formally enumerated as a `Base` field in the threads — it is explicitly added here (otherwise it is silently stripped by the non-strict zod).
> **[correction]** `repeat` symmetry only translates (no repeat-on-radius op exists); concentric groove rings must be authored as explicit concentric circles or via a new `concentric`-style op — do **not** rely on `repeat` with `step:{0,0}` (it produces N overlapping identical circles).

---

## 5. Worked Example — DJ Turntable as Illustration-Mode IR

Normalized center-origin y-up, **zero pixel math**. `globalLight.angleDeg: 75` (high, slightly camera-left). Proves a 9-layer back-to-front stack is expressible with the additions above.

```jsonc
{
  "size": 512,
  "background": { "kind": "hex", "value": "#15171c" },
  "globalLight": { "angleDeg": 75, "intensity": 1.0 },
  "imperfection": { "seed": 7 },
  "palette": {
    "deck":   { "kind": "hex", "value": "#2b2f36" },
    "silver": { "kind": "hex", "value": "#c9ced6" },
    "vinyl":  { "kind": "hex", "value": "#0c0d10" },
    "label":  { "kind": "hex", "value": "#d8482f" },
    "accent": { "kind": "hex", "value": "#f2c14e" }
  },
  "defs": [
    { "kind": "conicGradient", "id": "platterMetal", "center": { "x": 0.5, "y": 0.5 }, "fromAngleDeg": 0,
      "stops": [ { "offset": 0, "color": { "kind": "ref", "ref": "silver" } },
                 { "offset": 0.25, "color": { "kind": "hex", "value": "#9aa0aa" } },
                 { "offset": 0.5, "color": { "kind": "ref", "ref": "silver" } },
                 { "offset": 0.75, "color": { "kind": "hex", "value": "#9aa0aa" } },
                 { "offset": 1, "color": { "kind": "ref", "ref": "silver" } } ] },
    { "kind": "linearGradient", "id": "vinylSheen", "from": { "x": 0.3, "y": 0 }, "to": { "x": 0.7, "y": 1 },
      "stops": [ { "offset": 0, "color": { "kind": "hex", "value": "#1a1c20" } },
                 { "offset": 1, "color": { "kind": "ref", "ref": "vinyl" } } ] },
    { "kind": "dropShadow", "id": "hardSticker", "dx": 0.01, "dy": -0.012, "blur": 0.004,
      "color": { "kind": "hsl", "h": 0, "s": 0, "l": 0, "a": 0.35 } },
    { "kind": "dropShadow", "id": "deckShadow", "dx": 0.02, "dy": -0.05, "blur": 0.04,
      "color": { "kind": "hsl", "h": 0, "s": 0, "l": 0, "a": 0.45 } },
    { "kind": "bevel", "id": "deckBevel", "widthPx": 3, "intensity": 0.6 },
    { "kind": "bevel", "id": "platterBevel", "widthPx": 2, "intensity": 0.8 }
  ],
  "root": { "kind": "group", "children": [
    /* L0 back-most — unit cast shadow on the table */
    { "kind": "ellipse", "id": "unitShadow", "center": { "x": 0.04, "y": -0.06 }, "rx": 0.92, "ry": 0.7,
      "paint": { "fill": { "kind": "hsl", "h": 0, "s": 0, "l": 0, "a": 0.5 }, "filter": ["deckShadow"] } },
    /* L1 deck body — matte plastic, elevation drives shadow size */
    { "kind": "rect", "id": "deckBody", "center": { "x": 0, "y": 0 }, "width": 1.7, "height": 1.35, "rx": 0.08,
      "material": "matte-plastic", "elevation": 3,
      "paint": { "fill": { "kind": "ref", "ref": "deck" }, "filter": ["deckBevel", "deckShadow"] } },
    /* L2 platter recess */
    { "kind": "circle", "id": "platterWell", "center": { "x": -0.18, "y": 0.05 }, "r": 0.62,
      "paint": { "fill": { "kind": "hex", "value": "#202329" }, "filter": ["deckBevel"] } },
    /* L3 brushed-metal platter — conic → resolver wedge-fan */
    { "kind": "circle", "id": "platter", "center": { "x": -0.18, "y": 0.05 }, "r": 0.58,
      "material": "brushed-metal",
      "paint": { "fill": { "kind": "url", "id": "platterMetal" }, "filter": ["platterBevel"] } },
    /* L4 vinyl record — soft linear sheen */
    { "kind": "circle", "id": "record", "center": { "x": -0.18, "y": 0.05 }, "r": 0.5,
      "paint": { "fill": { "kind": "url", "id": "vinylSheen" } } },
    /* L5 groove rings — 6 EXPLICIT concentric circles (NOT repeat:step{0,0}; see §4 correction) */
    { "kind": "circle", "id": "groove1", "center": { "x": -0.18, "y": 0.05 }, "r": 0.48,
      "paint": { "fill": { "kind": "none" }, "stroke": { "kind": "hsl", "h": 0, "s": 0, "l": 100, "a": 0.05 }, "strokeWidth": 0.003 } },
    /* …groove2..groove6 at r = 0.44, 0.40, 0.36, 0.32, 0.28 … */
    /* L6 center label (matte paper) + spindle */
    { "kind": "circle", "id": "label", "center": { "x": -0.18, "y": 0.05 }, "r": 0.14, "material": "matte-paper",
      "paint": { "fill": { "kind": "ref", "ref": "label" } } },
    { "kind": "circle", "id": "spindle", "center": { "x": -0.18, "y": 0.05 }, "r": 0.012,
      "paint": { "fill": { "kind": "ref", "ref": "silver" } } },
    /* L7 tonearm — glossy, hovers (hard shadow) */
    { "kind": "path", "id": "tonearm", "material": "glossy-screen",
      "commands": [ { "op": "M", "to": { "x": 0.62, "y": 0.42 } }, { "op": "L", "to": { "x": 0.6, "y": 0.4 } },
        { "op": "C", "c1": { "x": 0.5, "y": 0.3 }, "c2": { "x": 0.2, "y": 0.18 }, "to": { "x": 0.02, "y": 0.12 } },
        { "op": "L", "to": { "x": 0.0, "y": 0.14 } },
        { "op": "C", "c1": { "x": 0.2, "y": 0.22 }, "c2": { "x": 0.5, "y": 0.34 }, "to": { "x": 0.6, "y": 0.44 } },
        { "op": "Z" } ],
      "paint": { "fill": { "kind": "ref", "ref": "silver" }, "filter": ["hardSticker"] } },
    { "kind": "circle", "id": "tonearmPivot", "center": { "x": 0.62, "y": 0.42 }, "r": 0.06,
      "paint": { "fill": { "kind": "ref", "ref": "deck" }, "filter": ["deckBevel"] } },
    /* L8 pitch fader slot + rubber knob */
    { "kind": "rect", "id": "faderSlot", "center": { "x": 0.62, "y": -0.4 }, "width": 0.06, "height": 0.4, "rx": 0.03,
      "paint": { "fill": { "kind": "hex", "value": "#101216" }, "filter": ["platterBevel"] } },
    { "kind": "rect", "id": "faderKnob", "center": { "x": 0.62, "y": -0.3 }, "width": 0.12, "height": 0.06, "rx": 0.02,
      "material": "rubber", "paint": { "fill": { "kind": "ref", "ref": "accent" }, "filter": ["hardSticker"] } },
    /* L9 front-most — peeling sticker, seeded controlled imperfection */
    { "kind": "rect", "id": "sticker", "center": { "x": -0.62, "y": -0.5 }, "width": 0.22, "height": 0.16, "rx": 0.01,
      "material": "matte-paper", "jitter": { "rotationDeg": 8, "offset": 0.01, "peelCorner": "tr" },
      "paint": { "fill": { "kind": "ref", "ref": "accent" }, "filter": ["hardSticker"] } }
  ] },
  "constraints": [ { "kind": "concentric", "ids": ["platterWell", "platter", "record", "label", "spindle"] } ]
}
```

**How each trick lands** — Trick 1: child index 0..9 *is* the back-to-front stack (`resolve.ts:357-362`). Trick 2: `hardSticker` (blur 0.004) on the hovering tonearm/knob/sticker vs `deckShadow` (blur 0.04) under the tall body — both reached via the new `Paint.filter`. `dy` is negative because light is from +y (top) so shadows fall toward −y; **the resolver computes this from `globalLight`, the model does not**. Trick 3: `deckBevel`/`platterBevel` expand to two-tone insets oriented to `angleDeg:75`. Trick 4: brushed-metal conic (wedge-fan), vinyl soft linear, glossy tonearm. Trick 5: the sticker's seeded `jitter` under `seed:7` — reproducible, so the critic's render matches.

A **Game Boy** is the same shape class: body rect (`matte-plastic` + bevel), recessed screen well (inset bevel + `glossy-screen` linear with white→transparent stop), D-pad `+` polygon (rubber bevel), A/B buttons as a mirrored radial pair, speaker holes as an `array` symmetry of small circles.

---

## 6. Build Plan (smallest end-to-end slice → full mode)

Sequenced **prerequisite-first**; each slice is shippable and back-compatible. Effort: S < M < L.

| # | Slice | What lands | Effort | Gate |
|---|-------|-----------|--------|------|
| **0** | **resvg filter spike** | Render a referenced `feDropShadow` + an inset bevel filter through the actual `@resvg/resvg-js` harness (`finalize_raster.test.ts` currently only rasterizes flat fills). **Promoted from open question — it gates whether QC can SEE tricks 2/3.** Add a non-white-pixel assertion. | S | Critic can see shadows. |
| **1** | **`Paint.filter` + emit** (prerequisite) | `filter?: string[]` on `Paint` + `paintAttrs` emits `filter="url(#…)"` (decide nested-`<g>` vs merged filter for chains). Resurrects the dead `dropShadow` Def → **trick 2 working end-to-end**. First reachable filter test. | S | Trick 2 renders. |
| **2** | **`GradientStop.opacity`** | Emit `stop-opacity` → **glossy white→transparent** (the most recognizable skeuo cue). Confirm it survives `variations.ts` light/dark/mono mapping. | S | Trick 4 gloss renders. |
| **3** | **`illustrationMode` object** | `src/modes/illustration.ts` + illustration authoring-guide variant (layer stacks, `Paint.filter`, light, materials). **No pipeline change** (`generate.ts:59` already mode-agnostic). | S | Mode selectable, logo mode untouched. |
| **4** | **Material layer (land as one unit)** | `Document.globalLight`; `Base.material`/`MaterialPreset`/`elevation`; **two-tone `bevel` Def** (correct inset, *not* the broken `innerShadow`); `applyMaterials()` deterministic resolver pass deriving fill+bevel+shadow from light (with **y-flip**). Document the gradient/conic coordinate convention. **Widen critic `setAttr` to strings + add `Color{kind:'url'}` + `filter` to critic `Paint`** so materials are patchable. Start with `matte-plastic`/`matte-aluminum`/`glossy-screen`, then `rubber`/`glass`/`matte-paper`. | L | Turntable buildable minus conic & peel. |
| **5** | **`conicGradient` + wedge-fan** | New `Def` variant + resolver synthesis to N clipped wedge `<path>` sectors + a **`clipPath` mechanism** (new Def kind or resolver-internal). **Non-white-pixel regression test** (native conic renders to nothing). → brushed-metal / CD. | L | Brushed-metal renders. |
| **6** | **Seeded imperfection** | `Document.imperfection{seed}` + `Base.jitter` + mulberry32 PRNG resolver pass (stable id order); peeling-corner motif. Off by default. → trick 5. | M | Reproducible jitter; revise stays stable. |
| **7** | **QC rubric + light overlay** | Light-direction overlay variant in `overlay.ts` (the golden-ring is wrong for objects); skeuomorphism critic rubric (lighting-consistency, material believability, depth ordering, shadow hardness, tasteful imperfection). Extend `Mode` with optional `specSchema`/`enableMaterials`/`overlay` selectors (keep optional so `logoMode` is unchanged). | M | Critic grades realism, not symmetry. |

**Smallest end-to-end slice that produces a recognizably skeuomorphic result:** Slices 0–4 (one matte-plastic body + bevel + drop shadow + a glossy stop, lit by one global light, graded by the illustration critic). Slices 5–7 are the brushed-metal, imperfection, and QC-polish completions.

**Open decisions to settle before coding** (verified as genuine): (a) `Paint.filter` chaining — nested-`<g>` wrappers vs one synthesized merged `<filter>` (the bevel-Def already answers "chain inside one composite," so consider merging the bevel slice's filter design with the `Paint.filter` slice so the first consumer is correct); (b) conic wedge count `N` (smoothness vs svgo/optimize element count); (c) auto-generated material Def ids (`__mat_<shapeId>`) are hidden from the critic — decide whether the critic edits materials via the `material` field (clean) or the generated Def (leaky) — prefer the field; (d) square vs non-square canvas (IR hardcodes a square `size`; a laptop/turntable reads better 4:3/16:9 — a separate `Document` change touching `npMatrix`, deferred).

---

## 7. Do Not Break

1. **The logo-mode pipeline.** Every addition is an **optional** field or a **new** `Def`-union variant. `logoMode` (`modes/logo.ts`) and the 38 existing tests must stay green; `generate.ts` is already mode-agnostic, so **no pipeline edits**. The illustration authoring guide is a *separate* Mode-scoped variant — do not mutate the logo-centric `ir_guide.ts`.
2. **Determinism.** Same IR → same SVG, always. `applyMaterials` is a **pure table-driven pass**; imperfection uses a **seeded** PRNG walked in **stable id order**. No `Math.random`. This is load-bearing: `generate.ts:104-106` only adopts a patched IR if it recompiles with **zero warnings**, so any nondeterminism destabilizes the revise loop.
3. **The normalized-coords / pixel-math-off-the-model thesis.** The model authors only `[-1,1]` center-origin y-up coordinates, an abstract light `angleDeg`, and `material`/`filter`/`jitter` tags. Every gradient stop, shadow offset, bevel direction, wedge fan, and jitter draw is computed **in the resolver**. The single `npMatrix` normalized→pixel conversion (`space.ts`; `resolve.ts:498`) stays the only pixel step. **[correction]** The new gradient/conic coordinate convention (bbox-relative 0..1, with the y-up→y-down flip for light-derived directions) must be **documented in the illustration guide and converted in the resolver** — it is the one place the "clean coords inherit automatically" claim does *not* hold for free.
