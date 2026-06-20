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
- text:     { kind:"text", at:{x,y}, content, fontSize, fontWeight?, anchor? }  // fontSize is normalized (0.1 ≈ a tenth of canvas height)
- group:    { kind:"group", children:[ ...shapes ] }   // can carry a transform/paint inherited by children

SYMMETRY — DRAW ONCE, LET THE COMPILER REPLICATE (use this heavily, it is exact):
- A "symmetry" node wraps ONE child and instantiates exact copies. Never hand-place mirrored or rotated duplicates.
- mirror:  { kind:"symmetry", symmetry:{op:"mirror", axis:"vertical"}, child:{...} }
           // axis: "vertical" (left/right), "horizontal" (top/bottom), or "both"
- radial:  { kind:"symmetry", symmetry:{op:"radial", count:8, around:{x:0,y:0}}, child:{...} }
           // count copies evenly spaced around a point (sunbursts, stars, gears, florets)
- repeat:  { kind:"symmetry", symmetry:{op:"repeat", count:5, step:{x:0.2,y:0}}, child:{...} }
- array:   { kind:"symmetry", symmetry:{op:"array", rows:3, cols:3, step:{x:0.2,y:0.2}}, child:{...} }   // centered grid
- For a left/right symmetric mark, draw only the right half and wrap it in a vertical mirror.

PAINT: every shape may have paint:{ fill, stroke, strokeWidth, opacity }.
- Color is { kind:"hex", value:"#1f6feb" } or { kind:"ref", ref:"<palette key>" } or { kind:"hsl", h,s,l } or { kind:"none" }.
- strokeWidth is normalized (0.01 ≈ a thin line). Prefer flat fills for clean logos.

DOCUMENT shape:
{
  "size": 512,                       // square viewBox edge in px
  "background": { kind:"hex", value:"#ffffff" },   // optional
  "palette": { "ink": {kind:"hex",value:"#10203a"}, "accent": {...} },  // optional named colors
  "defs": [ ...gradients/shadows ],  // optional, usually omit for flat logos
  "root": { "kind":"group", "children":[ ... ] }
}

RULES:
- Build with primitives + symmetry. Prefer circle/rect/polygon/ellipse over freehand paths.
- Give every meaningful shape a short, stable "id" (e.g. "moon", "ray", "wordmark") so it can be refined later.
- Keep it simple: a strong logo is usually 2–6 shapes plus optional symmetry and a wordmark.
- Use the palette: define 2–4 named colors and reference them, so dark/light variants are mechanical.`
