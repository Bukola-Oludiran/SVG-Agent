# Davinci Bench Art Families v1

## Decision

Davinci Bench owns an asset-level style system independent from ASA's page archetypes. ASA supplies
page context, semantic media role, target geometry, and optional preference. Bench resolves and
commits an art register that governs how the asset is constructed.

The initial canonical surface is eight families with four registers each:

| Family | Registers |
|---|---|
| Character Cartoon | rubber-hose, kawaii-mascot, kidcore-toy, lowbrow-grotesque |
| Printmaking & Ink | risograph, pop-halftone, monoline, pointillist-stipple |
| Technical Information | blueprint, isometric, pictogram, surveillance-imaging |
| Mechanical Retrofuture | steampunk, dieselpunk, rocketpunk-atomic, cybernetic-apparatus |
| Historical Ornament | neoclassical-restraint, baroque-drama, regency-refinement, victorian-density |
| Organic Decorative | art-nouveau, biomorphic, cottage-botanical, japandi-natural |
| Digital Nostalgia | pixel-art, y2k, synthwave, vaporwave |
| Collage & Counterculture | scrapbook, mixed-media, anti-design, surreal-assemblage |

`src/skills/art-families.ts` is the machine source of truth. `ArtFamilies.txt` remains raw research
evidence and is not parsed at runtime.

## Contract

Each family declares shared grammar, negative constraints, and allowed rendering axes. Each register
declares:

- stable id and version;
- prompt signals and compatible semantic asset roles;
- default axes within the family bounds;
- one composition/construction signature;
- a procedural construction sequence;
- named techniques;
- negative constraints;
- self-critic questions.

The resolved axes are representation, depth, materiality, detail, lighting, and texture. They modify
the committed register within family bounds; they do not replace its construction grammar.

An illustration run resolves `BenchArtStyleCommitment@1` before creating the model session. Exact
register requests are authoritative. Family requests bias deterministic selection inside that family.
Otherwise prompt signals and semantic role produce a stable top-two shortlist. Invalid register ids,
family/register mismatches, and unknown roles fail before provider work.

The commitment and its shortlist belong in immutable asset provenance. The CLI writes
`art-style.json` for illustration runs.

## What remains a modifier

The research inventory contains useful concepts that are not initial families. These remain
quarantined vocabulary until their contracts are reviewed:

- lighting/atmosphere: tenebrism, aurora, ethereal;
- ornament: filigree, acanthus;
- motif: Möbius strip;
- semantic treatment: anthropomorphic, trinket collection;
- composition: 3x3 grid, Bento grid;
- narrative overlays: romantasy, coquette, mystical western, bohemian, shabby chic;
- typography: luxury typography.

Afrofuturism and Chinoiserie are not generic modifiers. Any future support requires historically
informed, attributable reference packages and qualified human review. Search-engine or Pinterest
images are not licensed source assets.

## Rollout

### Phase 1 — Contracts and authoring commitment (implemented)

- canonical 8x4 catalog;
- deterministic shortlist and exact commitment;
- bounded axes;
- compiled family/register prompt;
- commitment injected before illustration authoring;
- CLI family/register options and provenance output;
- contract tests and runtime catalog validation.

### Phase 2 — Engine capability audit (implemented)

`src/skills/engine-capabilities.ts` is the versioned machine contract between the 32 registers and
the actual MoonXML engine. It distinguishes native primitives, governed compositions, and missing
features, with source evidence for every available capability. Illustration authoring asserts this
contract before provider resolution or session creation.

Run the provider-free audit with `npm run bench:art-audit`. It writes the deterministic evidence
packet to `output/bench-art-families-v1/capability-audit.json`. The initial audit reported 26 ready.
Bounded halftone, seeded stipple, and pixel-grid fields raised that to 30. Governed PNG fragments,
source-space crop, provenance validation, and deterministic torn-paper masks complete the matrix:
all 32 registers are now engine-ready.

Raster governance is deliberately narrow:

- PNG only; SVG and remote URLs are forbidden;
- one MiB, 4096px-per-edge, and 16-megapixel hard limits;
- decoded dimensions and SHA-256 must match immutable metadata;
- every asset requires `owned`, `cc0`, or `licensed` provenance and an attesting party;
- licensed assets require a license identifier;
- the caller injects approved slots out-of-band; the authoring agent may reference ids but cannot
  author bytes, URLs, licenses, or provenance;
- crops are explicit source fractions and must remain inside the source image.

Halftone/stipple/pixel fields lower into ordinary editable circles and rectangles under strict
cell/mark budgets; they are deterministic and available directly in the illustration MoonXML
surface. Raster fragments remain self-contained, attributed inputs and lower to accessible embedded
SVG image groups. Unsupported global target features—most importantly arbitrary aspect-ratio canvas
and declared crop-safe regions—remain visible in the capability report and are not implied by 32/32
register readiness.

### Phase 3 — Positive controls and mechanical canary (family controls implemented)

There is now one owned, source-hash-locked positive control per family:

| Family | Control register | Construction |
|---|---|---|
| Character Cartoon | kawaii-mascot | deterministic MoonXML |
| Printmaking & Ink | risograph | deterministic MoonXML + bounded halftone |
| Technical Information | blueprint | deterministic MoonXML |
| Mechanical Retrofuture | steampunk | owned brass-compass SVG |
| Historical Ornament | neoclassical-restraint | deterministic MoonXML |
| Organic Decorative | art-nouveau | deterministic MoonXML |
| Digital Nostalgia | pixel-art | deterministic pixel-grid IR |
| Collage & Counterculture | scrapbook | owned governed PNG fragment + deterministic torn mask |

`src/skills/positive-control-documents.ts` owns the seven generated documents; the compass remains
`dist-opus-illus/brass_compass.svg`. `npm run bench:art-audit` compiles each generated document
twice, rejects compile warnings or source drift, and writes the reviewable SVG/PNG evidence under
`output/bench-art-families-v1/positive-controls/`.

Mechanical acceptance requires:

- valid and sanitized SVG with no scripts or external resource loads;
- bounded element/filter/byte budgets;
- no glyph escape, clipping, or unsafe crop;
- deterministic rasterization;
- stable reduced-detail projection;
- no accessibility or responsive defects when embedded in ASA components.

All eight controls currently pass safety, byte/element/filter budgets, pinned-source checks, and
repeated provider-free rasterization at 128, 256, and 512 pixels. Each also passes deterministic
projection to icon square (128×128), editorial landscape (640×360), hero landscape (960×540), and
editorial portrait (360×640). Cover projections assert that a declared normalized central safe
region remains visible. The generated controls use outline geometry for labels. The compass's four
live cardinal labels are rendered with system fonts disabled and the vendored Inter face; converting
those labels to outline geometry remains a hardening task.

Projection evidence is intentionally narrower than responsive composition. It proves deterministic
target dimensions and survival of the declared central signature during a center crop; secondary
marks outside that region may be cropped. It does **not** make the square `Document` contract an
arbitrary-aspect authoring surface, so `non-square-canvas` and global `crop-safe-region` remain
reported as unsupported capabilities.

The ASA component integration gate also passes. From `ASA_UI_UX/asa`, run
`npm run v7:bench-positive-controls`. It verifies the accepted Bench audit and each pinned SVG digest,
maps all eight controls to semantically compatible ASA registers, and binds the real asset twice:
`Hero.media` above the fold and the required `Image.media` primitive below it. Offline Chromium captures
all eight pages at 390, 768, and 1440 pixels, including 24 full pages, 24 hero crops, and 24 below-fold
image crops. The run enforces glyph and layout bounds, overflow, image decode, governed-frame
containment, meaningful alternative text, accessible control names, duplicate-id rejection, contrast,
and reduced motion. Evidence lives under
`ASA_UI_UX/asa/output/v7-bench-positive-control-embedding-v1/`. The foreground policy is `contain`,
so the complete square control remains visible; this still does not claim arbitrary-aspect
recomposition.

### Phase 4 — Register visual canary (mechanically passed; independent review pending)

`npm run bench:register-canary` creates the immutable, provider-free 32-cell study under
`output/bench-art-register-canary-v1/`. Every register is committed exactly once. The common subject
is the Seed Courier field station, with the same device, seed pod, wind vane, route facts, and three
field markers across the study. Each family receives one compatible semantic role and a
family-specific emphasis, while its four sibling registers receive an identical brief digest.

The command makes zero external calls. With no authored candidates it deliberately reports
`awaiting-authoring-budget`; it does not substitute the eight deterministic family positive controls
for missing register evidence. Those controls remain engine and integration anchors, not proof that
the authoring agent can realize all 32 signatures.

Candidate intake is:

```text
output/bench-art-register-canary-v1/candidates/<register-id>/
  logo.svg
  art-style.json
  run.json
```

The CLI now writes `run.json` for agent runs. It binds the candidate to the canary brief SHA-256 and
records model, author count, render count, and finalization. Intake rejects a candidate unless its
style commitment is the exact requested register, the brief digest matches, it contains at least
two author operations and one render, and it was finalized.

Mechanical inspection covers SVG safety/budgets, deterministic square rasters, and all declared crop
projections. It also computes a construction digest after stripping ids, classes, colors, opacity,
and live text content. Consequently a palette-only or label-only sibling treatment collides. Every
family must contain four accepted candidates and four unique construction digests before the review
stage opens.

The remaining Phase 4 authorities are intentionally separate:

1. an explicitly budgeted provider run authors the 32 exact-register candidates;
2. the complete candidates pass mechanical and within-family separation checks;
3. two independent blinded reviewers receive SVG, isolated raster, ASA embedding at three widths,
   and crop evidence.

Review criteria are signature legibility, subject fidelity, craft coherence, genericity, crop
resilience, and release worthiness. A register cannot pass merely because its palette differs.
The family threshold is mean signature legibility at least 4/5, mean genericity at most 2/5, and at
least 75% release-worthy, while every individual register must still pass mechanical gates.

#### Grok 4.5 authoring tranche (July 23, 2026)

The first explicitly funded authoring tranche used a $3 xAI ceiling. The resumable runner
`npm run bench:register-canary:author -- --budget=3` records token usage after every provider turn,
uses xAI's published short-context rates, doubles the accounted amount automatically if a request
crosses the 200K long-context threshold, and retains a hard-stop reserve. No request in this tranche
crossed the long-context threshold.

The run accounted for $2.673796 and stopped with $0.326204 unspent. It produced:

- eight finalized first-register anchors, one for every family;
- seven finalized second-register siblings;
- 15 mechanically inspectable candidate directories in total;
- 15 accepted candidates with distinct construction fingerprints inside every completed sibling
  pair;
- one excluded incomplete mixed-media attempt.

The Y2K failure exposed two engine/instrument issues. Generated conic clips wrapped valid geometry
in an invalid generic SVG group; SVGO removed that group and left empty clip paths. The compiler now
flattens generated clip geometry and has a regression test. A second native `resvg` panic occurred
when a portrait cover viewBox intersected Y2K's Gaussian-blurred background group. Governed
projections now rasterize the untouched canonical poster at a no-upscale resolution before a
trivial image viewport performs contain/cover. This preserves the authored filter and source SVG
while removing filtered-geometry cropping from the native renderer's failure surface. The Y2K
candidate now passes all square, landscape, and portrait checks deterministically.

#### Grok 4.5 completion tranche (July 23, 2026)

A second user-authorized tranche added a $4 ceiling, for $7 cumulative authorization. The resumed
runner skipped all 15 completed candidates and finalized the remaining 17. It spent $2.086870 in
this tranche ($4.760666 cumulative), used no long-context turns, and left $2.239334 of cumulative
authorization unspent.

The first complete intake found four deterministic defects: symmetry expansion repeated semantic
child ids in three candidates, and pointillist/stipple exceeded the 256 KB source budget because
thousands of decorative dots retained unreferenced editing ids. Symmetry clones now keep authored
ids on exactly one semantic instance. Governed source-budget optimization preserves editable ids
by default, then removes only unreferenced ids when the delivery ceiling requires it; referenced
filter, clip, mask, gradient, and path ids retain their authored names. Pointillist/stipple fell
from 306,010 to 194,983 bytes without changing its durable IR.

Provider-free isolated reinspection now reports
`mechanical-passed-awaiting-independent-review`: 32/32 planned registers received and accepted,
zero missing, and all eight families mechanically ready. This authorizes creation of the blinded
evidence packet for two independent reviewers; it does not yet authorize active-mode promotion.

#### Composition-first correction

Inspection of the complete corpus showed strong register signatures but inconsistent semantic
composition. This does not invalidate the mechanical evidence; it narrows its authority. The
illustration agent previously jumped directly from brief to a complete replacement MoonXML
document, while its deterministic composition metrics covered balance, coverage, and weight—not
whether objects formed a legible action or relationship.

Illustration authoring now requires a versioned `CompositionPlan` before geometry. It commits one
concept, focal subject, viewpoint, reading path, negative-space intent, signature move, named
semantic elements, and a connected relationship graph. Planned element ids must bind to exact
durable MoonXML ids. The tool surface adds:

- `commit_composition` before `author_design`;
- `patch_design` for focused validated edits to the in-memory document;
- `inspect_composition` for explicit concept, focal, relationship, and extraneous-element evidence
  combined with deterministic composition metrics.

Any full author or focused patch advances the document revision and invalidates prior composition
approval. `finalize` refuses a revision until that exact revision has been rendered and passed
composition inspection. Agent artifacts now persist `composition.json`, inspection count, and
approval provenance.

`npm run bench:composition-canary` materializes an immutable provider-free eight-cell protocol
under `output/bench-art-composition-canary-v1/`, selecting one register per family and at least two
falsifiable semantic relationships per cell. Its initial authority is
`awaiting-explicit-authoring-budget`: the existing 32 assets remain mechanically accepted, but they
are not retroactively credited as composition-aware generations.

#### Composition canary pilot (July 23, 2026)

The pilot reused only the $1.913130 unspent portion of the previously approved $4 Grok tranche,
with a $0.10 safety reserve. It exposed and repaired three instrument problems before review:

- two mutation slots could strand an honestly rejected revision, so the bounded canary now permits
  three focused mutations and renders;
- a rendered revision could previously be mutated before structured inspection, so both full
  replacement and focused patching now refuse that transition until `inspect_composition` records
  evidence for the rendered revision;
- candidate resumption previously treated file presence as completion, so it now reads run
  provenance and requires two mutations, two renders, two inspections, final approval, and
  finalization.

The first intake also showed that requiring exact relationship verbs was over-prescriptive:
`attached-to` can express a seed chamber as coherently as `contains`, depending on the drawing.
The canary now requires at least two distinct explicit relationship types and exact semantic-id
binding, while independent review judges whether those relationships actually make visual sense.

The corrected provider-free intake reports 7/8 accepted. Rubber-hose, monoline, blueprint,
steampunk, Baroque drama, Art Nouveau, and surreal assemblage pass mechanical, semantic, and full
two-inspection provenance. Y2K is mechanically clean and has a final approved composition, but it
recorded only one inspection under the pre-fix transition policy and remains deliberately
uncredited. Pilot spend is $1.800125, leaving $0.113005 in its sub-allocation; no further provider
call is allowed above the retained $0.10 reserve.

#### Independent blind-composition boundary

Manual inspection subsequently showed that author self-inspection could approve a structurally
bound but visually nonsensical composition. The surreal-assemblage pilot promised a brass field
station emerging from a split seed pod, while an isolated viewer recovered only a gray mechanical
totem in front of two brown discs at `0.39` recognizability confidence. The original pilot status
therefore remains provenance history, not composition-release evidence.

Bench now supports a three-role composition boundary:

1. the author sees the brief, register skill, committed plan, and durable MoonXML;
2. a fresh blind viewer sees only anonymous primary and thumbnail PNGs;
3. a separate adjudicator compares the blind report with every committed element and relationship.

`npm run bench:composition:blind-evidence` creates a semantic-free evidence packet and keeps plan
linkage outside the reviewer directory. `npm run bench:composition:blind-decide` validates complete
adjudication coverage, fixes thresholds in code, derives acceptance without an author override,
and emits a bounded repair directive for rejected revisions. Blind recognizability, required
subjects, focal agreement, concept agreement, silhouette/scene coherence, and every promised
relationship are independent gates. A repaired asset must receive a new evidence id and a fresh
viewer; author self-inspection cannot satisfy this boundary.

The first isolated author/blind-viewer trial correctly remained rejected after its bounded repair
budget. Blind recognizability improved from `0.39` to `0.80`, and the viewer recovered the weather
instrument, gauge, mast, and vane. It still read the seed pod as a boat/bowl and never recovered
containment or emergence, reducing deterministic findings from 11 to 7 but not satisfying the
concept gate. This is useful negative evidence: the blind instrument prevents partial object
improvement from being mislabeled as composition success. `contains` now also requires actual IR
nesting, so sibling overlap cannot satisfy the deterministic semantic contract.

### Phase 5 — ASA V7 adapter

Implement `SvgAgentBenchExecutor` as an in-process library adapter. It receives:

- ASA archetype and committed page register;
- semantic media role and subject;
- target aspect ratio and crop-safe region;
- palette/material compatibility;
- preferred Bench family/register and bounded axes.

MoonXML IR, renders, and candidate SVGs remain in memory during revision. Only the accepted SVG,
IR digest, commitment, review evidence, and provenance are persisted. The current procedural
`compileLocalBenchSvg` path is renamed and retained as an explicit zero-provider fallback.

Vector illustration must never satisfy a photographic semantic requirement. Those requests route to
an approved raster/photo provider or remain unresolved.

### Phase 6 — Measure and promotion

Roll out with `BENCH_ART_FAMILY_MODE=canonical|measure|active`:

- `canonical`: positive controls and deterministic fallback only;
- `measure`: real agent output is captured as shadow evidence but cannot publish;
- `active`: accepted register-aware assets may be referenced by published ASA documents.

Candidate skills and learned patches follow `quarantined -> candidate -> trial -> approved`.
Automation cannot self-approve. SkillGrad-style evolution may update only isolated candidate skill
packages, never the compiler, catalog constraints, judges, thresholds, or canonical skills.

The initial SkillOpt integration is pinned to Microsoft SkillOpt commit
`61735e3922efc2b90c6d6cab561e62e98452ca90` in an isolated Python 3.12 environment. Frozen replay
trajectories are diagnostic only. The live subagent bridge uses separate author, anonymous viewer,
and text-only adjudicator sessions; fresh 128-bit evidence ids; raster/plan/skill digest binding;
and deterministic recomputation. Its first live rollout remained rejected (`hard 0`, `soft 0.591`)
because the viewer recovered a bird-like weather instrument rather than the promised pod/station
containment. All outputs remain `quarantined-evidence-only`; SkillOpt `best_skill.md` has no
canonical authority.

## Release gate

The initial family system is eligible for ASA active mode only when:

- all 32 registers pass contract and mechanical checks;
- every family has an accepted owned positive control;
- the held-out canary shows no new P0/P1 defects;
- register signatures remain distinct within each family;
- semantic-media compatibility has zero false substitutions;
- two independent reviewers complete the full evidence packet;
- promotion is attributable and reversible.
