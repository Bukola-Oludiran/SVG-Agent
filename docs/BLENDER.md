# Blender point export · M52

*First Light* repeats the [café robot](../examples/pickup/cafe.svg) lift over 72 frames at 24 fps. A 50 mm camera travels through 30 degrees. Blender evaluates the parented mug handle, rim, café sign, window vista and pendant. SVG-Agent turns the handle samples into [reach keys](CONTACTS.md) and solves the two arm joints. The other samples drive the cup scale, steam, shadow, sign and background movement.

The shoulder stays at the original test position. The robot and counter are flat artwork. Only the named anchors use the Blender camera. The scene uses an original synthesized soundtrack.

## Replay without Blender

Start in an installed SVG-Agent checkout. Use a new directory for each output.

```sh
npm run film -- blender replay examples/blender/cafe.json morning
npm run film -- blender inspect morning/cache.json morning/expected.json
npm run film -- render morning/film.json screening --fresh-svg --verify-all
npm run film -- render morning/clear.film.json control --fresh-svg --verify-all
npm run film -- package morning/film.json player
```

1. Open `morning/review.html` offline.
2. Select **Overlap** to see frame 54.
3. Enable **Show handle path**. The circle marks the projection. The cross marks the wrist.
4. Turn **Foreground sign** off. The grip becomes visible at the same position.
5. Step through frames 51–57. The sign covers the wrist on frames 52–56.
6. Select **Play 1×** to hear the synchronized audio.

The sign switch and guide are review controls. **Save project** keeps the complete artwork. **Save projection** keeps all camera and point samples. The two film JSON files have separate visibility settings. The player needs its companion files. Rendering uses Chromium and FFmpeg.

## Export a scene

The demo builds a small editable calibration scene and reopens it through the same exporter used for an existing file.

```sh
npm run film -- blender demo fresh
npm run film -- blender export fresh/cafe.blend examples/blender/points.json exported
npm run film -- blender inspect exported/cache.json fresh/expected.json
npm run film -- blender bake fresh/base.json exported/cache.json fresh/binding.json baked
```

The demo and export commands accept an optional final argument for the Blender executable. The default is the standard macOS application if installed, then `blender` on PATH. The commands launch Blender in background mode with factory settings and script auto-execution disabled. A scene that needs custom drivers or plug-ins must have that animation baked first.

For your own shot, save the active scene with a perspective camera. Name the objects in the active view layer. Use a request like this one, with inclusive Blender frame numbers.

```json
{
  "version": 1,
  "start": 1,
  "end": 72,
  "points": [
    {
      "id": "handle",
      "object": "Mug",
      "local": [-0.5625, 0, 0],
      "occluders": ["Medallion"]
    }
  ]
}
```

A local point uses the evaluated object’s coordinate system. Use `[0,0,0]` for an Empty or an object origin. Parent motion and object transforms apply before projection. For a deforming mesh, attach an animated Empty to the desired point. Each optional occluder must be an opaque mesh. The exporter intersects the camera-to-point segment with the listed meshes and saves the nearest hit. This tests one line of sight. Transparent materials, hidden portions of a silhouette and automatic mask generation require separate treatment.

Use square pixels, an uncropped single view, a positive integer frame rate through 120 fps and 2–2,048 consecutive frames. Export up to 64 named points per request. Split at camera cuts. The exporter rejects missing objects, unsupported cameras and points outside the clipping planes. It reports offscreen positions separately because a character can carry a prop out of frame.

## Bind a projected point

1. Use `fresh/binding.json` as a template. Choose a point ID.
2. Set `expected` to the complete contents of the approved `expected.json`. Keep it with the shot. It includes a fingerprint of the camera and every lens sample.
3. Define the action with the existing reach schema. Omit `keys`. The importer supplies them from the selected point. Frame zero corresponds to the first export frame. Grip end frames are exclusive.
4. Set the action fps to the exported fps. Use an SVG view box of `0 0 width height` in the exported resolution. Define the chain in rest coordinates. If the hand carries a prop, set its independent group to `data-motion-units="document"` and supply the rest handle position.
5. Run the bake command with your own base, cache and binding. Inspect `projection.json` and `reach.json`. Open `project.json` in Motion Studio.

The generic bake writes editable joint and prop tracks, the generated action and both reports. The demo additionally directs the head, gripper, moving set, sound and diagnostic viewer. Keep the Film camera neutral to preserve the coordinates in the cache.

After a camera change, export again and compare with the approved settings. Inspect the new view before updating `expected`. Re-export after object changes, too. An offline cache cannot detect an unsaved edit in Blender. A camera mismatch blocks a stale binding. A different prop trajectory with the same camera changes the projection revision.

## Check the evidence

The [exporter](../scripts/blender/export.py) records the physical lens, sensor, fit, shift, clipping range and normalized camera-to-world matrix per frame. Matrices use rows. Coordinates remain in Blender axes. Optical depth is measured along camera-local negative Z in Blender units. The unit system and meters per unit travel with the shot. Screen positions use the top-left origin and positive Y down.

The [importer](../src/spatial/blender.ts) independently reprojects world points. It checks camera rigidity, sample order, depth, hit range and pixel error before baking. The [browser test](../e2e/blender.spec.ts) measures the mounted lower arm, hand and mug with the sign both visible and hidden. It checks the topmost painted element at the projected handle on every frame in both directions. A correct wrist coordinate alone cannot prove visibility.

```sh
npm run typecheck
npx vitest run test/blender.test.ts
npm run studio:e2e -- e2e/blender.spec.ts --workers=1
```

Set `SVG_AGENT_BLENDER` to the executable path when running the browser test to include a fresh Blender export, a second export of the saved scene and a missing-object control. The committed example cache was generated with Blender 3.4.1.
