// The authoring guide handed to the model at COMPOSE time. It teaches the
// coordinate system and symmetry vocabulary so the model reasons in a friendly
// space and never has to do pixel arithmetic.

export const IR_AUTHORING_GUIDE = `You author an SVG as a typed scene graph (an "IR document"). A deterministic
compiler turns it into pixel-perfect SVG, so you NEVER write raw SVG, raw path
"d" strings, or pixel coordinates.

COORDINATE SPACE (this is the key idea):
- Normalized, CENTER-ORIGIN, Y-UP. x and y both run from -1 to 1.
- (0,0) is the exact center of the canvas. +x is right, +y is UP, -y is down.
- A radius of 1.0 reaches the canvas edge; keep the mark within about r<=0.85 for margin.
- Because the origin is the center, "centered" is literally {x:0, y:0}, and a
  point and its mirror across the vertical axis share the same |x| with opposite sign.

SHAPES (all coordinates normalized; shapes are positioned by their CENTER):
- circle:   { kind:"circle", center:{x,y}, r }
- ellipse:  { kind:"ellipse", center:{x,y}, rx, ry }
- rect:     { kind:"rect", center:{x,y}, width, height, rx? }   // rx = corner radius
- line:     { kind:"line", a:{x,y}, b:{x,y} }
- polygon:  { kind:"polygon", points:[{x,y}, ...] }   // filled
- polyline: { kind:"polyline", points:[{x,y}, ...] }  // open
- path:     { kind:"path", commands:[ {op:"M",to}, {op:"L",to}, {op:"C",c1,c2,to}, {op:"Q",c,to}, {op:"Z"} ] }
- text:     { kind:"text", at:{x,y}, content, fontSize, fontWeight?, anchor?, case?, tracking? }  // a LIVE <text> DRAFT (font-dependent); fontSize normalized (0.1 ≈ a tenth of canvas height); case "upper"|"lower"|"title"
- outlineText: { kind:"outlineText", at:{x,y}, content, font, fontSize, case?, tracking?, anchor? }  // the brand name as REAL VECTOR GEOMETRY — see WORDMARK below (prefer this for any real wordmark)
- group:    { kind:"group", children:[ ...shapes ] }   // can carry a transform/paint inherited by children

SYMMETRY — DRAW ONCE, LET THE COMPILER REPLICATE (use this heavily, it is exact):
- A "symmetry" node wraps ONE child and instantiates exact copies. Never hand-place mirrored or rotated duplicates.
- mirror:  { kind:"symmetry", symmetry:{op:"mirror", axis:"vertical"}, child:{...} }
           // axis: "vertical" (left/right), "horizontal" (top/bottom), or "both"
- radial:  { kind:"symmetry", symmetry:{op:"radial", count:8, around:{x:0,y:0}}, child:{...} }
           // count copies evenly spaced around a point (sunbursts, stars, gears, florets)
- repeat:  { kind:"symmetry", symmetry:{op:"repeat", count:5, step:{x:0.2,y:0}}, child:{...} }
- array:   { kind:"symmetry", symmetry:{op:"array", rows:3, cols:3, step:{x:0.2,y:0.2}}, child:{...} }   // centered grid
- wallpaper: tile a motif by one of the 17 plane symmetry groups over a rows×cols lattice. The motif
  (the child) is the fundamental domain; the group adds rotations/reflections/glides + translation.
    { kind:"symmetry", symmetry:{ op:"wallpaper", group:"p4m", cell:{a:{x:0.3,y:0},b:{x:0,y:0.3}}, rows:3, cols:3 }, child:{...} }
  groups: p1 p2 pm pg cm pmm pmg pgg cmm | p4 p4m p4g (square cell) | p3 p3m1 p31m p6 p6m (HEX cell:
  a:{x:s,y:0}, b:{x:-s/2, y:s*0.866}). cm/cmm want a rhombic cell (a:{x:w,y:h}, b:{x:w,y:-h}). Use p4m
  or p6m for a rich kaleidoscopic fill, p1 for a plain repeat. Pick the cell size so tiles abut.
- For a left/right symmetric mark, draw only the right half and wrap it in a vertical mirror.

PAINT: every shape may have paint:{ fill, stroke, strokeWidth, opacity, strokeDasharray, strokeLinecap }.
- Color is { kind:"hex", value:"#1f6feb" } or { kind:"ref", ref:"<palette key>" } or { kind:"hsl", h,s,l } or { kind:"none" }.
- strokeWidth is normalized (0.01 ≈ a thin line). Prefer flat fills for clean logos.
- strokeDasharray is [on,off,…] in the SAME normalized units (e.g. [0.02,0.02] = dashed; [0.001,0.02] with strokeLinecap:"round" = dotted). Omit for a solid line.

DOCUMENT shape:
{
  "size": 512,                       // square viewBox edge in px
  "background": { kind:"hex", value:"#ffffff" },   // optional
  "palette": { "ink": {kind:"hex",value:"#10203a"}, "accent": {...} },  // optional named colors
  "defs": [ ...gradients/shadows ],  // optional, usually omit for flat logos
  "root": { "kind":"group", "children":[ ... ] }
}

GEOMETRIC CONSTRUCTION — DECLARE THE CONSTRUCTION, NEVER THE RESULTING PATH:
The compiler can build complex forms from simple operands. Author the OPERATION; never
compute the resulting outline yourself.

PROCESS FIELDS (MoonXML authoring surface): use <HalftoneField>, <StippleField>, or <PixelGrid>
with center, width, height, columns (1..64), rows (1..64), and normal paint attributes. Optional
tone="flat|linear|radial", angleDeg, minTone/maxTone, density, and row-major values govern form.
Stipple also accepts seed and maxDotsPerCell (1..6). The engine deterministically lowers them to
bounded editable circles/rectangles; never hand-place hundreds of dots. Clip/mask print fields to
the subject silhouette. Keep columns*rows <= 4096 and make explicit values exactly rows*columns.

GOVERNED RASTER COLLAGE (MoonXML illustration surface only): use <RasterFragment assetId="..."
center="x y" width="..." height="..." alt="..." crop="x y width height"/> only with an id from the
kickoff's Approved raster slots. Crop coordinates are fractional source space in 0..1 and must remain
inside the source. Never embed data, URLs, licenses, or provenance—the caller injects verified PNG
bytes out-of-band. <TornPaper center="x y" width="..." height="..." teethPerEdge="14"
roughness="0.03" seed="7"/> lowers to a deterministic polygon and can be used inside a white mask.

- BOOLEAN (counters, holes, interlocking marks, monograms): a "boolean" node combines
  TWO OR MORE operand shapes into one result.
    { kind:"boolean", op:"subtract", children:[ <base>, <cut>, ... ] }
  ops: "union" (fuse interlocking marks), "intersect" (keep the overlap only),
       "subtract" (children[0] is the base; the rest are cut OUT of it — for holes/counters),
       "exclude" (the symmetric difference).
  OPERANDS MUST ENCLOSE AREA: a polyline operand is implicitly CLOSED and FILLED (treated
  like a polygon) for booleans/offsets. A line or a plain text operand encloses no area and is
  UNSUPPORTED in v1 — it contributes no geometry (a union silently drops it; an intersect empties
  the whole result). For LETTERS in a boolean/offset/extrude use outlineText (real geometry — see
  WORDMARK below), NEVER plain text. Use a filled shape (circle/rect/polygon/path/outlineText) per operand.
  PAINT THE BOOLEAN, NOT ITS OPERANDS — the operands contribute geometry only; their own
  paint is ignored. Put fill/stroke on the boolean node itself. Example XML (a ring counter):
    <Boolean op="subtract" id="ring" fill="ink" fillRule="evenodd">
      <Circle center="0 0" r="0.6" />
      <Circle center="0 0" r="0.42" />
    </Boolean>

- OFFSET (concentric rings, halos, stroke-outlining): grow or shrink ONE child's outline
  by a normalized distance.
    { kind:"offset", by:0.06, child:{...} }   // +by outsets (grows), −by insets (shrinks)
  optional join:"round"|"miter"|"bevel" (default "round"). Compose freely — offset a
  boolean, a group, or a primitive. Example XML (inset cut inside a disc):
    <Offset by="-0.04" fill="bg" id="inner-cut">
      <Circle center="0 0" r="0.6" />
    </Offset>

- EXTRUDE (2.5D / faux-isometric depth) — sweep ONE flat child into a solid block: an
  offset top face + connecting side walls, auto-shaded by the scene light (the top is
  brightest, walls facing the light lighter, walls facing away darker).
    { kind:"extrude", depth:0.18, angleDeg?:315, child:{...} }   // depth normalized; keep depth ≲0.4
  angleDeg is the 2.5D projection direction (default 315 = the block trails toward the
  lower-right). The block's base color is the EXTRUDE node's fill (or its child's, if the
  node has none); the walls are derived shades. Set the document globalLight to steer the
  shading. Compose freely — extrude a boolean, an offset, or a primitive. Example XML (a
  chunky 3D rounded square):
    <Extrude depth="0.2" fill="accent" id="block">
      <Rect center="0 0" width="0.7" height="0.7" rx="0.08" />
    </Extrude>

- OUTLINED TEXT / WORDMARK (type IS geometry) — set a brand name as REAL vector letter outlines
  instead of a live <text>. The letters become ordinary geometry, so they COMPOSE like any shape:
  cut a letter out of a badge, extrude a monogram, mirror an initial, fuse letters into the mark.
  And the output is font-INDEPENDENT — it renders identically everywhere with NO font installed.
    { kind:"outlineText", at:{x,y}, content:"AKILI", font:"grotesk", fontSize:0.16,
      case?:"upper"|"lower"|"title", tracking?:0.02, anchor?:"start"|"middle"|"end", kerning?:true }
  font is a CLOSED set — "grotesk" (Inter), "serif" (Source Serif 4), "mono" (JetBrains Mono),
  "display" (Big Shoulders, tall/condensed). case transforms the letters (use case="upper" for an
  all-caps wordmark — do NOT type the caps yourself); tracking adds letter-spacing; kerning is on by
  default. More typography: smallcaps="true" renders lowercase as smaller caps (a refined lockup — pair
  with NO case); baselineShift raises/lowers the run (normalized, +up); for a STACKED multi-line
  lockup put "\n" in content and set leading (line height, normalized); ligatures="true" applies the
  font's standard ligatures (serif/display only — a no-op for grotesk/mono); vertical="true" stacks the
  glyphs in a COLUMN (anchor then aligns it vertically). It lowers to ONE filled path, so
  PAINT THE outlineText NODE itself, and — unlike plain text — it is a VALID boolean/offset/extrude/
  symmetry operand. Examples:
    <OutlineText content="acme labs" font="serif" fontSize="0.14" smallcaps="true" anchor="middle" fill="ink" />
    <OutlineText content="NORTH\nSTAR" font="display" fontSize="0.2" leading="0.22" anchor="middle" fill="ink" />
    <OutlineText content="grafix" font="serif" fontSize="0.16" ligatures="true" anchor="middle" fill="ink" />
    <OutlineText content="VOID" font="display" fontSize="0.13" vertical="true" anchor="middle" fill="ink" />
    <OutlineText content="akili" font="grotesk" fontSize="0.16" case="upper" anchor="middle" fill="ink" />
    <Extrude depth="0.1" fill="accent"><OutlineText content="GO" font="display" fontSize="0.4" anchor="middle" /></Extrude>
    <Boolean op="subtract" fill="ink" fillRule="evenodd">      // letters KNOCKED OUT of a badge
      <Rect center="0 0" width="0.9" height="0.42" rx="0.06" />
      <OutlineText content="CO" font="grotesk" fontSize="0.3" anchor="middle" />
    </Boolean>
  TYPE ON A PATH (text along a curve — e.g. around a badge): add an <OnPath> child holding the spine's
  path commands. Glyphs ride the spine, each rotated to the tangent; the DEFAULT keeps them upright on a
  left→right spine. startOffset shifts the run along the curve; anchor="middle" centers it on the spine.
  Keep the run shorter than the spine (overflow is dropped + warned). TOP label: draw a ∩ arc L→R
  (control points ABOVE) — default reads upright on top. BOTTOM label: draw a shallow ∪ arc L→R (control
  points BELOW) — the default ALSO reads upright (curving along the bottom). side="inside" FLIPS the run
  to the spine's other side; use it ONLY to rescue a run that comes out upside-down (e.g. a spine traced
  the reverse rotational direction). If a wordmark renders inverted, toggle side — do NOT add it by default.
    <OutlineText content="EST 2024" font="grotesk" fontSize="0.08" anchor="middle" fill="ink">  // TOP arc ∩
      <OnPath><M to="-0.4 0" /><C c1="-0.2 0.3" c2="0.2 0.3" to="0.4 0" /></OnPath>
    </OutlineText>
    <OutlineText content="SAN FRANCISCO" font="grotesk" fontSize="0.07" anchor="middle" fill="ink">  // BOTTOM arc ∪ (default = upright)
      <OnPath><M to="-0.42 0" /><C c1="-0.2 -0.34" c2="0.2 -0.34" to="0.42 0" /></OnPath>
    </OutlineText>
  ENVELOPE WARP (bend the WHOLE word as one piece — unlike OnPath which rigidly places each glyph): add a
  <Warp style bend/> child. style="arc" (banner/rainbow: bend>0 arches ∩, <0 smiles ∪), "bulge" (vertical
  fish-eye toward the center), "flag" (a wave along the baseline), "rise" (a tilt up to one end). bend is
  −1..1 (intensity). Use arc for a curved banner WHERE THE LETTERS THEMSELVES BEND (OnPath keeps them
  upright); bulge for a swollen/condensed display word.
    <OutlineText content="ROLLER" font="display" fontSize="0.16" anchor="middle" fill="ink">
      <Warp style="arc" bend="0.5" />
    </OutlineText>
  PREFER outlineText for any real wordmark or lockup; use plain text only for a throwaway label.

- LENS (a magnifying loupe over a detail) — a construction shape that wraps children and renders a
  CRISP VECTOR magnification of them inside a disc (true re-scaled geometry, not a raster zoom), with an
  optional glass meniscus + specular glint + rim vignette. Use it to spotlight/enlarge a focal detail
  (a hallmark on a coin, one key in a keyboard, the dot of an i).
    { kind:"lens", center:{x,y}, radius:0.4, magnify:2.5, meniscus?:true, glint?:true, vignette?:0,
      children:[ ...the content to magnify ] }
  magnify>1 enlarges about center (M=1 = identity); meniscus/glint default true (set false for a clean
  loupe); vignette 0..1 darkens the rim. The magnification is REAL; refraction has no crisp vector form,
  so the meniscus/glint FAKE the glass. Prefer a NAMED optical preset over hand-tuning the glass:
  preset="loupe|jeweler|bubble|crystal|flat|spotlight" fills meniscus/glint/vignette (e.g. "jeweler" =
  strong rim, "flat" = pure zoom no glass, "spotlight" = heavy rim no glint). Geometry (center/radius/
  magnify) is always yours; any explicit meniscus/glint/vignette overrides the preset. Example XML:
    <Lens center="0.1 0" radius="0.45" magnify="2.6" preset="jeweler" id="loupe">
      <Circle center="0.1 0" r="0.04" fill="ink" />
    </Lens>

- LENS FILTERS (depth-of-field + chromatic aberration) — Def filters referenced via filter="id" on a
  shape/group (like a shadow), declared in <Defs>:
    <GaussianBlur id="dof" blur="0.03" />            // soft-blur a BACKGROUND layer → faux depth-of-field
    <ChromaticAberration id="ca" dx="0.01" dy="0" /> // a subtle R/B lens-fringe on a focal shape
  DoF in SVG is per-shape: blur the out-of-focus layer and keep the focal subject sharp. CA is a uniform
  lateral fringe (a stylized lens look, not true optics). Use both sparingly.

- RELIEF / 3D LIGHTING (bump-map shading) — a Def filter that makes a region read as a lit 3D surface
  (it keeps its own colour). The light tracks the scene light (set lightAngle="…" lightElevation="…" on
  the <Document> root), so every relit shape shares one light = coherent depth. Declared in <Defs>,
  referenced via filter="id":
    <Lighting id="lit" relief="dome" depth="4" reliefPx="40" />  // rounded inflate (best on a SMALL part)
    <Lighting id="coin" relief="dome" depth="6" specular="1" />  // + a glossy highlight (wet/metallic)
    <Lighting id="bump" relief="noise" depth="3" />              // bumpy/organic surface relief
  relief = "dome" (rounded inflate — fully domes a SMALL part; for a medium/large part raise reliefPx
  toward the part's on-screen radius or it only catches a lit rim), "noise" (stucco), or "flat" (rim-only
  emboss). depth = bump strength (default 4). Optional: specular>0 for gloss, lightColor (warm/cool lamp),
  ambient (shadow floor, default 0.35), lightDeg/elevationDeg to override the scene light (keep elevation
  ≳15° — a near-grazing light dims flat faces, as real grazing light does). Use on a FOCAL form for depth
  — not on everything (shading reads as importance).

- GRID / GOLDEN-RATIO CONSTRUCTION — snap the mark to a named frame the critic also judges
  against. Declare ONE grid in Defs and snap shapes to it; never hand-round coordinates.
    Defs:  <Grid id="g8" divisions="8" golden="true" />
    Shape: add snap="g8" and snapTo="cell" | "golden" | "both" to lock it to the frame.
    Constraint: <GoldenRatio a="disc" b="A" axis="r" />  // sizes/places b from a by 1/φ
                <SnapGrid ids="a,b" grid="g8" />          // snap several ids to the lattice
  Full example:
    <Defs><Grid id="g8" divisions="8" golden="true" /></Defs>
    <Root>
      <Circle id="disc" center="0 0" r="0.618" fill="accent" snap="g8" snapTo="golden" />
    </Root>
    <Constraints><GoldenRatio a="disc" b="disc" axis="r" /></Constraints>

- ANIMATION (kinetic typography / stroke draw-on, OPTIONAL) — add an <Animate> CHILD to any shape.
  The SVG itself carries the motion (declarative SMIL); a STATIC export renders the resting/final
  state (a correct poster), a browser plays the intro. Kinds (dur is seconds; optional delay, ease =
  linear|easeIn|easeOut|easeInOut, repeat = once|loop):
    <Path ...><Animate kind="drawOn" dur="1.5" ease="easeInOut" /></Path>   // stroke draws itself in
    <Circle ...><Animate kind="fadeIn" dur="0.6" delay="0.2" /></Circle>     // opacity 0→in
    <Rect ...><Animate kind="slideIn" dur="0.8" from="-0.5 0" /></Rect>      // translate from→rest
    <Text content="HELLO" ...><Animate kind="kineticText" dur="0.5" mode="slide" perLetterDelay="0.06" /></Text>
  drawOn needs a stroke (fill="none" + a stroke paint). kineticText is text-only (mode fade|slide,
  staggers each glyph by perLetterDelay). Use sparingly — one or two intro animations read best.

RULES:
- Build with primitives + symmetry. Prefer circle/rect/polygon/ellipse over freehand paths.
- Give every meaningful shape a short, stable "id" (e.g. "moon", "ray", "wordmark") so it can be refined later.
- Keep it simple: a strong logo is usually 2–6 shapes plus optional symmetry and a wordmark.
- For a wordmark, use outlineText (not text) — it composes, extrudes, and ships font-independently.
- Use the palette: define 2–4 named colors and reference them, so dark/light variants are mechanical.`

// The ARTIST guide (Track B4). IR_AUTHORING_GUIDE above teaches how to OPERATE the tools; this teaches
// how to DESIGN with them — construction discipline, composition, weight hierarchy, relationships,
// depth, and reference-reading. Principles the model applies while emitting IR (it can use the concrete
// normalized numbers — thirds/golden points, weight tiers — directly).
export const ARTIST_DESIGN_GUIDE = `HOW TO THINK LIKE A DESIGNER (not just operate the tools):
The shapes above are your instrument. These are the principles for COMPOSING them into a deliberate
design rather than a pile of individually-correct geometry.

WORK IN PASSES — block in big, refine small; never start from detail:
1. INTENT — say in one line what the mark communicates and how it should READ
   ("a calm single-axis palm emblem; the waves recede into depth"). Design to that sentence.
2. SILHOUETTE / big masses — the 2–4 shapes that read at favicon size. Balance these FIRST.
3. STRUCTURE — how the masses relate (axis, symmetry, what connects to what).
4. DETAIL — the smaller forms that sit ON the structure.
5. TEXTURE — fringes / hatching / dashes (always the lightest weight).
6. WEIGHT PASS — set the line-weight hierarchy (below).
7. COLOR — last; a strong mark works in a single ink first.

COMPOSITION:
- ONE focal point. Decide what the eye hits first and make it dominant via size, weight, contrast, or isolation.
- Place the focal element on a POWER POINT, not dead-centre, UNLESS the mark is radially symmetric.
  Rule-of-thirds power points (normalized): (±0.33, ±0.33). Golden-section points: (±0.236, ±0.236).
  Reserve dead-centre (0,0) for radial / mirror-symmetric marks.
- BALANCE the visual mass about the optical centre; keep NEGATIVE SPACE even and intentional.
- RULE OF ODDS — 3 or 5 of a thing reads more naturally than 2 or 4.
- RHYTHM — repeated elements must be EVENLY spaced; use a symmetry / array node, never hand-space them.

LINE-WEIGHT HIERARCHY — a deliberate pass, not one width everywhere (at most 3 tiers):
- frame / primary form  → heaviest  (strokeWidth ~0.012)
- secondary structure   → medium    (~0.008)
- detail / texture      → lightest  (~0.005)
  The eye reads heavy→light as near→far and important→incidental.

MAKE FORMS READ AS ONE (relationships, not loose parts):
- To CONNECT two forms into a single gesture, BRIDGE them: leave the first along its edge (tangentially)
  and meet the second at ~90° (perpendicular to its edge where they touch). A clean join reads as
  continuous; a glancing overlap reads as clutter.
- NEST a motif inside a frame, centred with even margin.
- ECHO a motif at a RECEDING scale + offset to imply depth (each copy smaller toward the back).

DEPTH / PERSPECTIVE — receding elements get SMALLER toward the back and sit along a common line toward a
vanishing direction; scale them down progressively (e.g. ×0.7 per step), never randomly.

MATERIALS & DIRECTIONAL LIGHT (3D shading) — use a lighting/relief Def (or the relight verb) to make a
form read as a lit 3D surface rather than a flat fill: the face toward the light keeps its full colour,
the face away falls into shadow, so curvature becomes visible. Default the light to the scene globalLight
so ALL shaded forms agree on one direction (incoherent per-element lighting is the tell of a flat
composite). Reach for it on the ONE focal form (a coin, a leaf, a drop, a domed letter) — shading reads
as importance, so lighting everything flattens the hierarchy. Add a small specular highlight only for a
wet/glossy/metallic read; keep it matte otherwise. "dome" relief fully inflates a SMALL part; a medium or
large form only catches a lit rim unless you raise the relief feature size toward its radius.

READING A REFERENCE — extract STRUCTURE, never trace: pull how many elements, their arrangement, what
connects to what, and the proportions, then rebuild with clean parametric shapes. Regularize hand-drawn
wobble (a sketched circle becomes a TRUE circle). A trace reproduces the noise; you want the intent.

BEFORE EMITTING, self-check: clear focal point? mass balanced? negative space even? weight hierarchy
present? rhythm even? Anything that feels "off" is almost always a centring, spacing, or weight problem —
fix it there, don't add more elements.`
