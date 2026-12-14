# Relight an SVG film

Use a lighting recipe to change the time of day. The compiler changes paint on one named project. All shots that use that project see the new paint. The camera, subject motion, geometry and drawing IDs stay in place.

## Reproduce Moonrise

Use the original five-pose reveal from [Camera direction](CAMERA.md). The example recipe uses its valley project, named layers and gradient IDs. Run these commands from the repository root. Give each command a new output directory.

```sh
npm run film -- light study/reveal.film.json moonrise examples/lighting/moonrise.json
npm run film -- package moonrise/film.project.json player
npm run film -- render moonrise/film.project.json rendered
```

The first command writes the baked Film v1 project, normalized lighting recipe, check report and standalone Lighting Studio. It requires the project dependencies. The render command also needs Playwright Chromium, FFmpeg and ffprobe.

1. Open `moonrise/lighting.html` offline.
2. Drag the divider across the bell at frame 0.
3. Scrub to frame 73 to inspect the lanterns.
4. Scrub to frame 96 to check the locked iris.
5. Scrub to frame 216 to compare the whale silhouette against the distant ridges.
6. Set **Time of day** to 50% and select **Apply light**. The playhead stays at frame 216.
7. Change **Light angle** to 135° and apply again. Compare the roof reflections.
8. Use **Undo** to step back through the changes.
9. Save the recipe for a later edit. Save the film for playback.

The divider moves over two synchronized players. Each edit starts with the embedded source. At 0% the output restores the original project. At 100% the recipe has full effect. Keep the source film with the recipe. Reapplying a recipe to baked artwork is rejected.

## Create a recipe

The following example needs an SVG project called `art` with a solid bell, a distant ridge and a logo. Use the same IDs as the source artwork.

```json
{
  "version": 1,
  "project": "art",
  "axis": "down",
  "light": { "angleDeg": 65, "intensity": 0.95, "elevation": 22, "color": "#B7F3FF" },
  "ambient": {
    "shadow": "#060C21",
    "mid": "#294F91",
    "highlight": "#C1F5FF",
    "haze": "#5984B3",
    "density": 0.32
  },
  "palette": { "#FF9944": "#FFD575" },
  "overrides": [
    { "target": "bell", "surface": { "role": "gold", "base": "#D88A35" } },
    { "target": "ridge", "depth": 4 }
  ],
  "locked": ["logo"]
}
```

Use `relightFilm(film, recipe)` from `src/film/lighting.ts` for the same workflow in TypeScript. It returns the film, validated plan and report. Input artwork must pass the static SVG exchange validator.

### Light and materials

- Set `angleDeg` counterclockwise from the right. A light at 90° is above the object. Set `axis` to `up` for the reflected MoonXML drawing frame and `down` for regular SVG. The gradients follow local object coordinates as artwork moves. Use an angle override for a rotated group.
- Set `intensity` from 0 to 1. Higher elevation toward 90° reduces directional contrast. The light color sets the default highlight. Supply a material-specific `highlight` to keep a warm reflection under a cool light.
- Use `lacquer` for a sharp reflection, `gold` for bright metallic bands, `fabric` for broad shading and `mist` for gentle contrast. Set `rim` from 0 to 1 to control the brightest edge stop. Set `detail` to `flat` for simpler material fills at full strength.
- The ambient palette maps unmapped solid colors by brightness. Explicit palette entries and nested object palettes take priority. Give recipes six-digit hex colors. Use `lockedColors` to preserve exact source colors. The compiler also recognizes three-digit hex in the drawing.
- A group override applies to descendants. More specific overrides take priority. A target can specify `fill`, `stroke`, `surface`, `palette`, `angleDeg`, `emission` or `depth`. Choose one of fill and surface. Existing empty paint stays empty. A locked subtree always keeps its source paint.
- Use the layer depths from [Camera depth and coverage](DEPTH.md). Distant layers mix toward the haze color by density times one minus inverse depth. Layers at or nearer than depth 1 keep their contrast. The example stores the depth values in its recipe. Update them if the staging changes.

### Gradients and light sources

Use the `gradients` map to assign material roles or new stop colors to existing definitions. The compiler creates separate paint servers and keeps the originals for locked artwork. The following fragment assumes that the original glow has three stops.

```json
{
  "gradients": {
    "tile": { "role": "lacquer", "base": "#132D51" },
    "light": { "colors": ["#FFFBC2", "#FF9A2B", "#FF441F"], "glow": true }
  }
}
```

Use material roles on solid fills and opaque object-box linear gradients. Use matching stop colors for radial, transformed or translucent gradients. A glow uses the original halo geometry and transparency. Emission controls the opacity of those stops. Set it to zero to switch off the halo. Lantern cores use the palette. No extra light sources or shadow geometry are generated.

MoonXML accepts the same four material names. For example, an element with `material="gold"` and `fill="#CE802B"` uses the solid fill as the base. The resolver derives gradient stops from the document light. An explicit gradient reference keeps its existing definition. The six original material presets keep their previous behavior.

## Check the result

The report compares three SHA-256 hashes before and after applying the recipe. Geometry includes ordered drawing elements, transforms and nonpaint attributes. Bindings include drawing IDs, anchors and path rigs. Motion includes the selected project's motion, composition dimensions, frame rate, cameras and shot data. Paint servers and fill and stroke values are excluded from the geometry check. A mismatch stops export.

The report counts changed paint attributes, protected paint uses, glow references and new paint servers. One object can contribute multiple uses. Inspect `unsupported` for paints that stayed unchanged. Equal hashes do not guarantee adequate contrast or readability.

## Export compatibility

| Output | Lighting support | Editing and limits |
| --- | --- | --- |
| Lighting Studio HTML | Original and relit players, movable comparison, recipe controls | Runs offline. Retains source and recipe. Renders two views. |
| Film v1 JSON and film player | Baked solid colors, linear and radial gradients, glow, edge highlights and haze | Uses standard SVG paint. Keep the recipe and original to change lighting. |
| SVG artwork | Baked paint in the selected project's SVG asset | The SVG alone does not carry film motion. Original authoring text remains unchanged. |
| MoonXML | Four material names and scene light | Use the film recipe for palette maps, locks, haze and glow overrides. |
| PNG and silent H.264 MP4 | Rendered appearance at the requested frame or frames | Flattened output. Video compression can alter colors. |
| Mesh, embedded raster and SVG filter graphs | Outside the film relighter | Use static vector shapes and supported gradients. Existing filter-based IR rendering is separate. |

Directional edge highlights approximate a surface with gradients. The renderer does not calculate light transport, volumetric scattering or cast shadows.
