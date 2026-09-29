# Motion Studio

Run `npm run studio` and open `/studio.html` (port 5175). Override with `npm run studio -- --port 5180`. `npm run studio:build` produces a static site in `dist-studio`.

Open SVG, MoonXML, a Scopper version-1 rig bundle, or a saved studio project. The Example button supplies a small fox. Select a part, add a preset, and scrub. Convert a preset to editable keys, or select a property and set keys directly. Drag timeline diamonds to move keys; drag a sequence block's end to resize it. Sequence steps also have a JSON inspector for target lists, labels, and shared pivots.

To deform artwork, check non-overlapping parts and choose **Rig checked SVG parts**. The complete scene becomes textured mesh layers; source vectors stay in the project. In **Edit rest pose**, add/parent bones, drag their handles, and reset automatic weights or paint/erase weights. Switch to animation mode, select a bone, and add `angle` keys. Mesh density is 12×12 cells by default; textures use twice the source dimensions. Group shared filters, masks, clips, or compositing before conversion. This release does not edit SVG path geometry or infer hidden artwork.

**Save project** contains source, motion, textures, meshes, bones, and weights. **Save motion** contains animation only and must be used with its matching asset. All saves download files; no server filesystem writes occur.

## Embedding

```ts
import { createMotion } from 'svg-agent/motion'
const motion = await createMotion(
  svgElement,
  { kind: 'svg', source: svgText },
  spec,
  {
    idPrefix: 'panel1__',
  },
)
motion.play()
motion.pause()
motion.seek(1.25)
motion.revert() // authored pose, paused
motion.destroy() // restore and release resources
```

For mesh playback, pass an HTML container and the saved project's mesh asset. The generic factory lazy-loads its renderer. `svg-agent/motion/svg-player` exposes `createSvgMotion`; `svg-agent/motion/mesh-player` exposes `createMeshMotion`. Neither requires the drawing compiler. Package entry points are TypeScript source, consistent with this repository's source-distribution setup; consumers need a TypeScript-aware bundler.

`svg-agent/motion/core` exports types, `emptyMotion`, `parseMotion`, `parseProject`, `compileMotion`, and `convertPreset`. `svg-agent/motion/rig` exports Scopper import, skinning, coordinate helpers, and weight operations.

## Motion contract

- Version 1 uses seconds, degrees, and screen pixels. Positive `y` moves upward. Translation and rotation are offsets from rest; scale and opacity are factors of rest.
- Each target/property has one owner. Duplicate owners fail validation rather than depending on runtime ordering. Different properties can animate concurrently.
- A preset `period` is one complete cycle. Negative delay advances phase; positive delay postpones a track. Sequence labels mark the end of their step; `at: "impact+=0.15"` is supported. Shared box pivots use `{kind:'box', target:'arm', x:.5, y:1}`.
- Keyframe easing belongs to the outgoing segment. `repeatDelay` holds the final pose. Optional `timeEase` remaps a complete track's time (used for floating keyframe groups).
- Principle presets: `squash` keeps area constant (`scaleX = 1/scaleY`; also `preserveVolume` on scale tracks and sequences); `follow` bakes a damped-spring follow-through from `source` channels into linear keys (looping when its sources loop); `jitter` is a seeded straight-ahead flicker. Document or track `steps` quantizes time (12 = on twos). `src/motion/principles.ts` provides `scaleMotion` (exaggeration) and `analyzePrinciples` (volume, twinning), reported by the capture helper along with landmark `paths` (arc ratio). Studio exposes squash and jitter; follow is JSON-authored because it needs source channels.
- `visible` is an absolute, stepped on/off channel for revealing parts authored at opacity 0 (alternate drawings); opacity remains a factor of rest. Rig import keeps such layers as `hidden` mesh parts.
- Blinks use the document seed and track ID. Their generated keys cover the preview range when converted; increase the preview range before converting if a longer authored clip is needed.
- SVG pivots support box fractions, nearest-box joints, authored roots, and explicit document/normalized points. Mesh coordinates follow Scopper's aspect-aware, center-origin, y-up convention. Mesh group transforms and bone transforms are separate.
- Missing targets are skipped and reported through `diagnostics`. Invalid documents, cyclic hierarchies, invalid indices, and nonnormalized weights fail before playback.
- Players start paused. Reduced motion disables automatic playback; explicit seeking remains available. Visibility pause retains local time. WebGL failure displays a static poster with a diagnostic, leaving the project editable.

## Verification

`npx vitest run test/motion.test.ts` covers deterministic sampling, schema failures, sequence timing, actual Scopper oracle poses, weight normalization, and serialization.

`npx playwright test e2e/motion-studio.spec.ts e2e/motion-player.spec.ts e2e/motion-parity.spec.ts` covers authoring, imports, pivots, keyframes, rigs, persistence, lifecycle, coordinate transforms, and Homesteader parity. Spatial parity compares eight timestamps per panel with a seeded legacy clock; blinks also have direct/backward-seek and exact keyframe-conversion tests. Browser screenshots and numerical measurements are attached to parity results.

`npm run studio:e2e` builds the static site and runs the authoring tests against its production chunks.

Portfolio replacement, agent skills, GIF/MP4/SMIL export, Lottie import/export, mesh topology editing, and IK are deferred.
