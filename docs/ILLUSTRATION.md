# Illustration tools

## M57 · Check a drawing

Run this from the repository with dependencies installed. Use a separate output directory for each review.

```sh
node --import tsx cli.ts illustration review drawing.svg --width 960 --out review
```

Open `review/index.html` for color, outline, flat color, grayscale and lighting plates. Set optional crops in viewBox units, for example `--focus "390,250,410,320;90,350,320,330"` for the face and hand in Solar Tide. The outline plate traces every shape. Flat color uses the first stop of each fill gradient. Give shadow groups IDs starting with `shadow-` and highlight groups IDs starting with `shine-`, `highlight-` or `glint-` for separated lighting plates.

`review.json` lists advisory findings in viewBox coordinates. Review checks the static project SVG subset. Broken references and unsafe SVG fail validation. It looks for empty clips, crossings within individual flattened contours, gaps under one output pixel at open ends, and strokes under half a pixel. Clipping, occlusion and intended overlaps can make a finding harmless. Relative paths and unsupported commands get an unchecked-path note. A truncated report means the comparison or finding budget was reached. No semantic anatomy or lighting judgments are inferred.

Transform scales now retain significant digits through MoonXML and SVG. A 1200-unit square can use `scale="0.0016666666666666668 -0.0016666666666666668"` directly without a second correction group.

## M58 · Draw a pressure stroke

Use the centerline for the gesture. Set width in local drawing units. See [the eye study](../examples/illustration/ink.xml).

```xml
<InkStroke id="upper-lid" brush="anime-ink" width=".055" color="#251537"
           pressure="0 .8 1 .6 0" smoothing=".85">
  <M to="-.6 0"/><C c1="-.38 .45" c2=".34 .46" to=".7 .06"/>
</InkStroke>
```

Choose `anime-ink` for tapered ends, `liner` for uniform pressure, `calligraphy` for a directional nib or `dry-ink` for edge grain. A stroke takes one open M/L/Q/C centerline with 2–128 commands. Pressure uses 2–64 values from zero to one at equal distances along the curve. Smoothing blends linear and eased pressure interpolation. Set `angle` in degrees and `aspect` from .05 to 1 for the nib. Texture ranges from 0 to 1. Use an unsigned 32-bit seed for reproducible grain.

MoonXML and JSON keep the recipe. The compiler samples the curve, builds two edges, joins the caps and unions overlaps. SVG export keeps the shape ID on a filled path. Edit the source recipe to change pressure later.
