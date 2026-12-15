# Illustration tools

## M57 · Check a drawing

Run this from the repository with dependencies installed. Use a separate output directory for each review.

```sh
node --import tsx cli.ts illustration review drawing.svg --width 960 --out review
```

Open `review/index.html` for color, outline, flat color, grayscale and lighting plates. Set optional crops in viewBox units, for example `--focus "390,250,410,320;90,350,320,330"` for the face and hand in Solar Tide. The outline plate traces every shape. Flat color uses the first stop of each fill gradient. Give shadow groups IDs starting with `shadow-` and highlight groups IDs starting with `shine-`, `highlight-` or `glint-` for separated lighting plates.

`review.json` lists advisory findings in viewBox coordinates. Review checks the static project SVG subset. Broken references and unsafe SVG fail validation. It looks for empty clips, crossings within individual flattened contours, gaps under one output pixel at open ends, and strokes under half a pixel. Clipping, occlusion and intended overlaps can make a finding harmless. Relative paths and unsupported commands get an unchecked-path note. A truncated report means the comparison or finding budget was reached. No semantic anatomy or lighting judgments are inferred.

Transform scales now retain significant digits through MoonXML and SVG. A 1200-unit square can use `scale="0.0016666666666666668 -0.0016666666666666668"` directly without a second correction group.
