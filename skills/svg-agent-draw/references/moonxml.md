## The loop

1. Write your document to a file, e.g. `design.xml`.
2. Compile and render:
   ```bash
   ~/.codex/skills/svg-agent-draw/draw.sh design.xml <outDir> [pngSize=512]
   ```
   Prints one JSON line: `{"ok":true,"warnings":[],"png":…,"thumb":…,"silhouette":…,"svg":…}` or `{"ok":false,"error":…}`.
   Outputs: `<outDir>/out.svg`, `out.png` (full size), `thumb.png` (96 px), `silhouette.png` (every inked
   pixel black on white; omitted when the document has a background), `ir.json`.
3. **Look at `out.png` and `thumb.png` with the Read tool** (they are images). Fix what you see,
   re-run. Always inspect before declaring a drawing done; the thumbnail tells you whether the
   silhouette reads at small size.

## Coordinate space (the key idea)

- Normalized, **center-origin, y-UP**. x and y run from -1 to 1. `(0,0)` is the canvas center.
- +y is **up**. A head above a body has a *larger* y. Keep content within about ±0.9.
- Sizes (`r`, `rx`, `width`, `strokeWidth`) are in the same units: `0.02` ≈ 1% of the canvas.
- Points are written `"x y"`; point lists `"x y, x y, x y"`.

## Document skeleton

```xml
<Document size="512">                       <!-- omit background= for a transparent PNG -->
  <Palette>
    <Color name="ink" hex="#3D2E28"/>       <!-- then use fill="ink" / stroke="ink" -->
  </Palette>
  <Defs>
    <PencilTexture id="paper" roughnessPx="0.8" grain="0.1" stroke="0.04" blotch="0.05" seed="3"/>
  </Defs>
  <Root>
    …shapes…
  </Root>
</Document>
```

## Shapes

| Element | Attributes |
|---|---|
| `<Circle>` | `center="x y" r` |
| `<Ellipse>` | `center rx ry` (+ `rotate` degrees) |
| `<Rect>` | `center width height` (+ `rx` corner radius) |
| `<Line>` | `a="x y" b="x y"` |
| `<Polygon>` / `<Polyline>` | `points="x y, x y, …"` (closed / open) |
| `<Path>` | children `<M to/>`, `<L to/>`, `<Q c to/>`, `<C c1 c2 to/>`, `<Z/>` |
| `<Group>` | wraps children; paint + transform are inherited |
| `<Limb>` | `joints="x y, x y, …" widths="w"` or one width per joint (+ `smooth="false"` for straight segments): a filled tube through the joints with round caps, width easing between joints. Use for arms, legs, necks, tails, branches. |
| `<Symmetry mirror="vertical">` | wraps ONE child and adds its exact mirror (also `horizontal`, `both`). Draw the left side once. |
| `<HalftoneField>` | `center width height columns rows tone="linear" angleDeg minTone maxTone` — a dot field (screentone) |

**Paint attributes** (any shape or group): `fill`, `stroke`, `strokeWidth`, `strokeLinecap="round"`,
`strokeLinejoin="round"`, `opacity`, `filter="<def id>"`. Use `fill="none"` for outline-only.

**Transforms** (any shape or group): `translate="x y"`, `rotate="deg"`, `scale="s"` or `scale="sx sy"`.

**Paint order** is document order: later elements draw on top.

## Variable-width (tapered) ink lines

SVG strokes have one width along their whole length. For a line that swells and tapers like a pen
stroke, draw it as a **thin filled shape**: go out along one edge and back along the other, with the
two edges meeting at the tips.

```xml
<!-- a tapered stroke from (-0.36,0.1) to (-0.3,-0.2), widest in the middle -->
<Path fill="ink" stroke="none">
  <M to="-0.36 0.1"/><Q c="-0.42 -0.1" to="-0.3 -0.2"/><Q c="-0.39 -0.08" to="-0.36 0.1"/><Z/>
</Path>
```

The distance between the two control points sets the maximum width. Tips meet at a shared point.

## Tips

- Name important parts with `id` (e.g. `id="head"`) — easier to revise and to animate later.
- Draw limbs as `<Limb>` through their real joints (hip, knee, ankle), not as ovals or stick lines. The
  compiled path keeps the joints (`data-joints`), and the rig helper builds its bone chain along them, so
  the drawing and the skeleton always agree. A bend then reads as a knee or elbow.
- Check `silhouette.png`: the figure should read as its pose in solid black. Hollow outlines there mean
  the parts have no fill.
- Build big masses first (silhouette), then interior detail, then texture.
- Use `<Symmetry>` for anything left/right symmetric instead of hand-placing both sides.
- If the compiler errors, read the message — it names the element and attribute.
- **`rotate` on a shape turns it around the canvas origin `(0,0)`, not its own centre.** To spin a
  part in place, wrap it: `<Group translate="x y" rotate="deg"><Ellipse center="0 0" …/></Group>`.
- **`<HalftoneField>` inherits `stroke` from its parent `<Group>`**, which outlines every dot. Set
  `stroke="none"` on the field (or keep it outside stroked groups).
- Advanced features (gradients, clip paths, booleans, constraints) exist; see
  `$SVG_AGENT_DIR/src/ir/xml.ts` and `src/ir/types.ts`.

## Setup

`draw.sh` runs SVG-Agent's own `tsx`. It defaults to `~/Code/SVG-Agent`; point it at another
checkout with `SVG_AGENT_DIR=/path/to/SVG-Agent` (the checkout needs `npm install`).
