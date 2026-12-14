# Perspective and SVG paint order · M49.1

The [camera](../src/film/projection.ts) projects world points into the SVG drawing. A filmmaker can still use the [plane editor](DEPTH.md) for parallax on an existing flat shot. When you bake a perspective shot, keep the Film camera neutral unless a second crop is intentional.

## Set the camera

Use one world unit for every actor, object and camera coordinate. Positive X points right, Y points down and Z points away from the camera in its rest orientation. Screen coordinates, the principal point and focal length use the same units as the SVG view box. If a film exports a 960 × 540 drawing at 1920 × 1080, use the drawing dimensions for projection.

```ts
import {
  lensSchema, project, unproject, groundPoint, focalFromFov, fovFromFocal,
} from '../src/film/projection'

const lens = lensSchema.parse({
  position: [483, 209, 0],
  yaw: 0, pitch: 0, roll: 0,
  principal: [483, 209], focal: 900, near: 1,
})
const boot = project(lens, [245, 466, 900])
const world = unproject(lens, boot.point, boot.depth)
const plant = groundPoint(lens, boot.point, 466)
const field = fovFromFocal(960, lens.focal)
const focal = focalFromFov(960, field)
```

Here the reference depth is 900. The boot stays at `[245, 466]` and both inverse operations return `[245, 466, 900]`. Moving the boot twice as far puts it at `[364, 337.5]` with half the projected scale. The ground remains at world Y = 466 throughout. In a level camera the horizon passes through the principal point.

- Rotate around the camera’s local axes in yaw, pitch and roll order. All angles use degrees. Positive yaw looks right. Positive pitch looks down. Positive roll tilts the camera clockwise, so the artwork appears to rotate counterclockwise.
- `project` returns the 2D point, depth along the optical axis and scale at that depth. The scale is focal length divided by depth. Compute it separately for each point that can move in depth. Project both ends of a limb to measure its apparent length.
- `unproject` needs optical depth. Distance from the camera along a diagonal ray is a different quantity. For a known horizontal support surface, use `groundPoint` to intersect the camera ray with that surface.
- Points on or behind the near plane and rays parallel to the ground fail explicitly. Offscreen points in front of the near plane remain valid.
- Lens conversion uses horizontal field of view and square pixels. Moving the camera toward a character changes relative distances to the background. Increasing focal length alone enlarges every plane by the same factor.

## Change which surface is visible

Use a `paintOrder` track on each direct child SVG group involved in a crossing. This example puts a sleeve behind a parcel at time zero and in front at one second.

```json
[
  { "id": "sleeve-order", "target": "sleeve", "property": "paintOrder",
    "keys": [{ "time": 0, "value": -2 }, { "time": 1, "value": 2 }] },
  { "id": "parcel-order", "target": "parcel", "property": "paintOrder",
    "keys": [{ "time": 0, "value": 0 }] }
]
```

The renderer sorts active groups from low to high. For depth sorting, use negative optical depth so the nearest object paints last. Ties follow the original SVG order. Groups without active tracks keep their original slots. The order changes only on a key, even when its interpolation is linear. Reverting or destroying the player restores the original order.

The property accepts finite numbers on independent SVG tracks. Presets, sequences, meshes, nested targets and direct shapes cannot use it. Split artwork into separate groups where part of the same object needs to cross behind another object. For example, a far thumb can pass behind a handle while the knuckles stay in front. The renderer sorts whole groups and does no per-pixel depth test.

## Verify the projection

```sh
npx vitest run test/projection.test.ts test/paint-order.test.ts
npm run studio:e2e -- e2e/paint-order.spec.ts --workers=1
```

The [browser check](../e2e/paint-order.spec.ts) compares the frontmost painted surface and complete child order at several times, including a reverse seek. It also checks that an unchanged order causes no child-list mutations.

### Optional Blender reference

```sh
node --import tsx scripts/spatial/check-projection.mts camera-proof
```

Use a new output folder. To select a Blender executable, supply its path after the folder name. The [test driver](../scripts/spatial/check-projection.mts) generates a separate 72-frame calibration shot with a 30-degree orbit, changing lens, pitch, roll and principal point. It passes world points and lens settings to a [headless Blender script](../scripts/spatial/blender-check.py). Blender uses a 36 mm horizontal sensor, square pixels and its own `world_to_camera_view` function. The script maps each stage point `[x, y, z]` to Blender `[x, z, -y]`. It converts normalized bottom-left coordinates back to 960 × 540 top-left screen coordinates.

The driver compares five points per frame, including a moving handle and a point outside the image. Each screen error must be at most 0.001 pixel and each depth error at most 0.001 world unit. Inspect `camera.json` for input, `blender.json` for independent results and `comparison.json` for the SVG-Agent measurements and maxima.

Blender 3.4.1 passed all 360 samples in the original test. The largest image error was below 0.00055 pixel and the largest depth error was below 0.0005 world unit. This checks the camera conventions. Verify grip, floor contact and overlap separately on the final SVG shot. Playback needs no Blender installation.
