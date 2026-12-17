# Static trace review

Use a local JSON file for the inspection plan. Start with the accepted SHA-256 in `source` if you know it. Omit that key for a new plan. The downloaded plan includes it. All boxes use source pixels as `[left, top, width, height]`. Use the full PNG, even when intake used a smaller palette crop.

```json
{
  "background": "#c8fcdc",
  "tolerance": 32,
  "minArea": 225,
  "parts": [
    {"id":"eye","box":[544,678,60,77],"mode":"keep"},
    {"id":"trim","box":[520,1010,180,90],"mode":"simplify","minArea":100}
  ]
}
```

Replace the example coordinates. Mark pupils, mouth corners, dial strokes, small objects, negative spaces and thin lines with close boxes. Name each region once using lowercase letters, numbers and hyphens. For a plain opaque background, supply its hex color. Omit it for transparent artwork. Background tolerance affects measurement and silhouette display only.

The default backend is VTracer. If the native library is unavailable, explain why. Offer `--backend reference` as a separate, labeled study. Never compare geometry hashes across backends.

- **Fine, Balanced and Compact** use minimum region settings 6, 64 and 225. Use `--select fine`, `--select balanced` or `--select compact`. The numeric values still work. Inspect corners, circles and thin marks at the final use size. A small global error can hide a missing pupil.
- **Local** starts at zero. Keep protects intersecting contours. Simplify permits removal of small shapes. Redraw adds closed polygons above the original ink. Use a background-colored patch before drawing a replacement on a flat opaque surface. For actual transparent holes, repair the underlying curve separately.
- **Cleanup** shows changes against the unfiltered trace. **Difference** compares with the source. Inspect the silhouette on light and dark backgrounds. Review tiny openings at both 64 and 256 pixels.

Save the plan to preserve proposed edits. Apply it in a new run with `--select local`. The SVG download is the measured version, without pending changes. If `static.svg` is absent, inspect the failing regions. Review the new geometry before handing it off. Use `--compare /absolute/path/to/report.json` with the same source, backend and plan for a repeatability check.
