# Edit a reach or plant a foot

A reach uses two connected segments. The solver turns document targets into rotation keys for the current limb. Studio can preview these keys without changing your project. The saved action contains the targets and constraints. The baked project contains ordinary v1 tracks.

## Run the moving leg example

From the checkout, use a new output directory.

```sh
node --import tsx scripts/motion-agent.mts capture examples/plant/leg.svg examples/plant/motion.json plant-check --action examples/plant/action.json --frames 8 --size 640
npm run studio
```

1. Open `plant-check/rest.project.json` in Studio.
2. Expand **Two-bone reach** under the parts list.
3. Load `plant-check/action.json`.
4. Scrub the action. The carriage moves and tilts. The foot stays on the green marker.
5. Turn off **Preview motion** to compare the original tracks at the same time.
6. Turn the preview on again.
7. Drag the gold target to move the plant. The new position applies throughout that interval. A drag outside a plant inserts or updates a single target key.
8. Use **Undo target** to restore the original position.
9. Choose **Save action** to keep your editable targets.
10. Choose **Bake keys** to add tracks to the timeline.
11. Choose **Save project** to download the baked copy.

Keep the rest project and the action together. To change a baked solution, use **Undo** in the same session or reopen the rest project with the saved action. Saving a project during preview saves the source tracks. The preview stays separate until you bake it.

## Repair a missed pickup

Generate the pickup files with `npm run demo:pickup -- pickup-demo`. Open `pickup-demo/rest.project.json` and load `examples/pickup/action.json`.

1. Expand **Contact timing**.
2. Change the first frame to 30.
3. Select **Apply timing**. The hand is still approaching the mug. Baking is blocked.
4. Use **Go to grip miss** to inspect frame 30.
5. Choose **Undo target** to restore the original pickup at frame 48.
6. Inspect the pose at frame 74. Use **Rotate prop with wrist** only when the prop should turn with the forearm. The mug normally stays upright.
7. Set limits in **Joint limits** if needed. The limits are offsets from rest in degrees. Clear both fields to remove a limit.
8. Select **Check reach**. Review the solved pose and the error before saving.

The mint line shows the solution. The dashed lines show rest and nearby poses. The strip marks grip intervals in green and plants in blue. The editor displays the first and last included frames. The JSON uses an exclusive end. Frames 48 through 119 are stored as `"start": 48, "end": 120`.

## Action files

- Express `chain.root`, `joint` and `tip` in the document at rest, after SVG transforms. Targets, handles and planted points use the same document coordinates. Positive Y points down. The bend sign refers to the local chain, including on mirrored parents.
- Place the lower segment inside the upper segment. Leave both segment groups and any group between them untransformed. Put static SVG transforms, such as a mirror or unequal scale, on an outer group.
- Give each translated parent `data-motion-units="document"`. Translation tracks use positive Y up. Parent rotation and scale need an explicit document point or root pivot. Animated screen-unit translation and inferred box pivots cannot establish the same target at all display sizes.
- Use `plants` for fixed goals. For example, `[{"start":0,"end":72,"point":[630,540]}]` overrides the trajectory through frame 71. Overlapping contacts on the same chain fail. A required plant takes precedence over a soft reach.
- For a grip, give the independent SVG prop `data-motion-units="document"`. Keep its ancestors stationary and untransformed. The optional `grip.rotateWithWrist` turns it around the handle. The last position and angle hold after release.
- The solver rejects existing transform tracks on the controlled segments and prop. Unrelated channels stay intact. The editor does not support simultaneous two-hand ownership, animated mesh parents, mesh prop attachments or a full-body solve.

## Check the result with an agent

Use `project solve` or MCP `motion.solve` to get `canBake`, sample poses, peak error and frame-specific failures. The solver reports errors in document pixels. A required miss prevents `project bake` or `motion.bake` from returning a baked project. Resolve conflicting source tracks before solving.

```sh
node --import tsx scripts/motion-agent.mts capture pickup-demo/rest.project.json - grip-check --action examples/pickup/action.json --frames 12 --size 640
```

The capture command writes `reach-report.json` before baking. If solving succeeds, it saves the editable inputs, baked project, motion, pose sheet, onion skin and `report.json`. The browser measures SVG contact from the rendered element transforms at each contact frame and at selected quarter-frame boundaries. The sample count for this check is independent of `--frames`. The one-pixel limit uses document pixels. Missing landmarks and failed measurements block success. Mesh contacts lack this SVG measurement.

The check follows the declared tip and handle. Review the actual artwork, weight and timing separately. A numerical match cannot show whether a hand looks convincing.
