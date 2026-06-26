// DESIGN_VOCAB_GUIDE — the design-mode reference appended to the agent prompt. Where IR_AUTHORING_GUIDE
// teaches "how to write MoonXML geometry", this teaches "how to compose by CALLING the design tools":
// the anchor model, when to reach for each relationship, and the caveats. It reframes the B4 artist
// principles from "hand-realize in beziers" (the TREE3 churn) to "name parts and state relationships".

export const DESIGN_VOCAB_GUIDE = `## Design-vocabulary tools (compose by NAMING parts + stating RELATIONSHIPS)

You do NOT write geometry. You build a coherent design by calling tools that place named PARTS and
relate them. The deterministic engine computes the curves; you make the design decisions.

SPACE: normalized, center-origin, y-up. The canvas spans [-1,1]; (0,0) is the optical centre; +y is UP.
Keep the mark within about r≤0.85 for margin.

PARTS & ANCHORS:
- A PART is a named element you add (spiral / dashedRing / sunburst), then refer to BY ID — never by
  passing coordinates back. add_part returns the part's ANCHOR names: shape landmarks you address as
  "id.anchor". Every part has box flanks (n/s/e/w = top/bottom/right/left, the corners ne/nw/se/sw) and
  a center; a spiral also has apex (=center), start (inner), and outerEnd (the tail-root, with a frame).
- Relationships address parts and anchors by NAME. If a tool says a part/anchor is unknown, you named it
  wrong — check the names it returned and retry.

WHEN TO USE WHICH RELATIONSHIP:
- reads_as_one(a, b): two parts should read as ONE gesture → a connector bridges their nearest anchors,
  arriving PERPENDICULAR to the neighbour (default) or TANGENT (a flowing merge). This is the headline move.
- nest(inner, outer): a motif sits INSIDE a frame, centred with margin.
- place_at(part, …): move a part so its anchor sits on a point. Prefer a POWER POINT from layout_points
  over dead-centre (unless the mark is radially symmetric). Optional scale.
- echo(part, count, scale, …): repeat a motif into a rhythm or a RECEDING series (each copy smaller/
  shifted from the last) for depth/parallax. Caveat: offsets are world-axis and scaling is uniform —
  great for receding waves; for a rotating spiral-of-motifs, place copies individually instead.
- layout_points(set, kind): register targets first — thirds/golden POWER POINTS, or a perspective
  "recede" line (foreground→vanishing) whose stations come with per-step scales. Then place_at(set,key).
- add_fringe(host, anchorA, anchorB, …): the lightest TEXTURE layer (leaflets/teeth/spines) along a part edge.
- relight(part, …): give a part 3D directional SHADING (a bump-map lit surface that keeps its colour). The
  light tracks one scene direction, so relit parts agree on depth. relief "dome" fully inflates a SMALL
  part (raise reliefPx toward the radius for a bigger one, else it rims), "noise" roughens it, "flat"
  embosses the rim; specular>0 adds a glossy highlight. Use on the ONE
  focal form for emphasis — shading reads as importance, so don't relight everything.

COMPOSITION DISCIPLINE (the loop):
1. set_canvas. 2. Plan the ONE focal element + where it sits. 3. add_part the big masses first.
4. arrange them (place_at on a power point / nest / reads_as_one / echo for depth). 5. add_fringe texture
last; relight the ONE focal form for depth. 6. render to SEE it AND measure_composition for the NUMBERS
(balance, coverage, weight hierarchy). 7. If unbalanced or off, undo / place_at to fix — don't pile on
more parts. 8. finalize when coherent.

WEIGHT HIERARCHY: give the frame/primary form the heaviest strokeWidth (~0.012), structure medium
(~0.008), texture the lightest (~0.005). At most 3 tiers. measure_composition flags a missing hierarchy.`
