# M87 · Reach paths and impact spacing

Change the approach, lift or exit while the finger follows a moving button during each press. The example pairs the original M84 reach with a new path. Both use the same corrected arm drawing. Use the original film from M85 to compare the old one-piece arm with the articulated arm.

## Try the editor

Install the project dependencies and Playwright Chromium. Run from the repository root. Use a fresh output directory for each command.

```sh
npm run film -- reach-demo m87
npm run film -- reach-demo m87-scene /path/to/archives
```

The first command uses the small switch fixture in the repository. The second checks the M84 archive digest and extracts the Switch shot from Skip-Ad-Studio.zip or its matching directory. Neither command writes to the archive.

1. Open `index.html` locally. Compare the original and edited path. The dots represent frames. Watch the space between dots change on the approach. The graph shows speed, button travel and contact windows.
2. Select a lift. Choose the wrist or fingertip. Drag the square handles on a Bézier curve, select a line or draw the interior of a new path. The endpoints stay fixed.
3. Change the two speed controls independently. Wrist turn and finger curl peak inside the segment. An elbow guide steers the free wrist around the shoulder. It can deflect the chosen path. Clear it to follow the path exactly.
4. Use **Restore segment** to remove one edit. **Undo** and **Redo** operate on accepted takes. An invalid target reports the first failed frame. Move the path into reach or adjust the torso in the source project.
5. Select **Verify in player** after a change. This checks the displayed take before **Export film**. Save edits separately to keep the handles. Reopen an edit file with matching segment boundaries. For different boundaries, rebuild the editor with the CLI.

```sh
npm run film -- reach-path m87/rest.json m87-retake m87/rig.json m87/edits.json
```

`rest.json` is the unsolved single shot. `original.json` and `revised.json` are playable Film v1 takes. `trace.json` is an M85 inspection plan. `proofs.json` contains the measurements for both takes. Use the rest project again for each retake.

## Author a reach

Use `examples/performance/phase-7/switch/rig.json` and `arcs.json` as examples. `planReachPath` in `src/motion/reach-path.ts` accepts a Studio project and these two inputs. It emits ordinary rotation tracks through the existing two-bone solver.

- Supply one continuous shot with a rigid SVG chain. Nest the lower arm under the upper arm, the palm under the lower arm and the finger under the palm. Keep the solved groups free of competing transforms. Place optional fold groups under the upper arm. The arm parent can move or mirror. Keep the animated support independent of the solved arm.
- Set the frame rate and one consecutive chart row per project frame. Each row holds `[frame, tipX, tipY, palmDegrees, curlDegrees]`. Use the arm parent's local drawing coordinates for pivots, free positions, handles and guide. Palm rotation is absolute in this plane. Curl is relative to the hand. The surface mark belongs to its own SVG target. The press axis is in document coordinates.
- Contacts include the first frame and exclude the end. The surface replaces the chart position during contact. Supply the low frame for each press. The solver rejects early downward travel, extra lows and missed lows. Optional `pressZone` checks free tips against the plane within the specified half-width. This is a local plane test, not collision detection for the entire hand.
- Edit only the interior frames of a segment. Use `follow` values `tip` or `wrist`. A `curve` takes two handles. A `drawn` path takes up to 512 interior points. A `line` connects the endpoints. Start and end speeds run from 0 to 2 times mean speed. The curve uses a 128-step distance table. Turn and curl are signed degree offsets. An optional guide preserves the original bend direction.

## Evidence and limits

At 24 fps the study covers frames 459–485. Contact windows are [467, 470), [472, 475) and [478, 483). Both reaches preserved all 11 contacts and lows 468, 473 and 481. Peak fingertip error was below 0.001 screen px in the 1920 × 1080 browser check. The player also checks the wrist join, shoulder relative to its moving parent, animated surface and repeat seeks. The browser regression mirrors the arm, translates and rotates its parent and changes the camera.

The demonstration draws a shoulder backing and extends the wrist under a foreground cuff. Its browser test samples both fills at three shoulder points and 17 cuff points on every frame of both paths. At least 14 cuff points including the middle five must overlap. This drawing-specific test is separate from the editor's landmark check. It cannot certify an arbitrary drawing, the entire visible silhouette or the motion between frames. See [Phase 7A](PHASE-7A.md).

## Reproduce Vee's drawing studies

Use [M86](M86-ACTING-BEATS.md) take 1 and the full M87 scene. These scripts expect Vee's original drawing and dedicated shot projects. The optional second command scales head movement to 53% horizontally, 72% vertically and 66% in rotation.

```sh
node --import tsx scripts/performance/vee-study.mts m86-review/take-1-film.json m87-scene/revised.json vee
node --import tsx scripts/performance/vee-study.mts m86-review/take-1-film.json m87-scene/revised.json vee-small --restrained
```

`nose-only.json` adds skin behind the existing nose contour and a short join on the open eye. The ring and nose path stay fixed. `neck-only.json` follows two jaw points from the collar with one exposure per frame. These edits affect Reason and Paywall only. `combined.json` includes both and gives Switch its own copy of the revised arm project. The default retains the full head movement, sound and shot timing. Other shots keep their original artwork.
