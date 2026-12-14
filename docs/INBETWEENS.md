# Pose intervals and contact repair

Milestone 39 turns a pose plan into editable Motion v1 tracks for a layered SVG. The plan keeps the artist's story poses and breakdowns. A preview shows the closest attainable pose when a target is out of reach. Acceptance checks the requested inclusive range before applying it.

## Try The Beacon Keeper

Run from the repository root. Use a new output folder.

```sh
node --import tsx scripts/inbetweens.mts examples/poses/reach.project.json examples/poses/reach.poses.json trial
npm run studio
```

1. Open `trial/baked.project.json` in Motion Studio.
2. Expand **Inbetweening** and load `trial/motion.poses.json`.
3. Scrub to 0.5 seconds. Select **Preview A** and **Preview B** to compare the same frame with different timing.
4. Select **Play at 1×** for the selected range. Enable **Preview on twos** for two-frame exposures. **Step frame** advances one timeline frame.
5. Select the breakdown at frame 18. Set **New frame** to 21. Select **Preview breakdown**. The report should show two intervals rebuilt.
6. Select a first and last frame. Check the maximum error and any unreachable goals.
7. Select **Accept range**. Use **Undo** to return to the prior project. **Restore original plan** discards the draft and clears the preview.
8. Save the project for playback. Save the pose plan separately for further edits. A partially accepted project stores the actual mix of timings. Loading the plan alone and rebaking the entire range replaces that mix.

The command accepts optional first and last frame numbers after the output directory. It saves the input project, parsed pose plan, straight comparison, report and baked project. A blocked range produces `preview.project.json` instead of a bake and exits with status 2. Use `inspectInterval` for diagnostics and `bakeInterval` to enforce acceptance in application code.

## Pose contract

Use the four project and plan pairs in `examples/poses` as templates. Each project has a six-second timeline. The pose at frame 144 is the endpoint at 24 fps.

- Supply version 1, a stable plan ID, 24, 30 or 60 fps and the semantic character map from `actions.ts`. The plan supports up to 16 two-bone limbs, 256 hard keys and 60 seconds. Use a free body group with `data-motion-units="document"`. Put static mirrored artwork inside this group. The lower limb must be a descendant of the upper limb in the same rest plane.
- Use SVG document coordinates in the viewBox, with positive Y down and clockwise degrees. Map the character landmarks after any static mirror. Set the bend sign in the limb's local plane. The compiler converts vertical displacement to Motion v1 and unwraps rotations across the shortest arc.
- Start at frame zero and end at the project duration. Both endpoints must be story keys. Each story key or breakdown supplies an absolute body offset from rest, an angle around the body pivot and a document-space goal for every limb. The compiler preserves all hard poses in a full bake. Use a new drawing when the silhouette changes. Each swap set activates one drawing at a time with stepped visibility keys.
- Select `linear`, `smooth`, `early` or `late` spacing. An outgoing `arc` offsets the midpoint of the body path. An outgoing `hold` keeps a hard pose through the last exposure before the next key. A guide supplies a point, a frame and a weight from 0 to 1. Set a limb name for an absolute tip guide. Otherwise the point describes a body offset. Guide influence falls to zero at the adjacent hard keys.
- Contact windows are inclusive. A hand or foot can target a fixed document point or a stationary prop handle. The solver checks the landmark even when a drawing covers it. Overlapping contacts on one limb and hard poses that contradict a contact are rejected. Moving handles and mesh characters are outside this version.
- Choose a landmark error budget in document units, up to 0.9. The default is 0.35. The solver resolves the moving body before each two-bone solve. Key reduction reconstructs the body pivot, roots, hinges and tips with forward kinematics at every authored-rate frame. Hard keys, hold boundaries and contact boundaries are retained. Measurements refer to composition size and discrete frames.
- Optionally supply a [dynamics recipe](DYNAMICS.md) and bindings. A binding names the first segment of a strip and either a body point or a limb tip. The compiler samples the resulting motion after contact repair to build its pins. This option supports up to 256 frame samples. A changed pin can affect the later secondary motion until a reset.
- A range preserves the existing pose samples outside it. On a first bake with no prior pose tracks, the comparison uses straight interpolation there. Studio uses the originally loaded plan for this baseline. The compiler owns tracks with the prefix `pose:<id>:`. Save manual edits before replacing them. Unrelated channels remain in the project.
- Pass the previous result's cache to reuse unchanged interval solves. Moving one breakdown invalidates its two neighboring spans. The compiler reassembles and validates the complete timeline. The runtime player only sees ordinary keys.

## Evidence and blind review

```sh
npm test -- test/inbetweens.test.ts
npm run e2e -- inbetweens.spec.ts --workers=1
node --import tsx scripts/pose-review.mts review.html
```

The reviewer sees the reach and walk in independently randomized A/B order. Choose A, B or Tie for each. **Save review and reveal methods** saves a local JSON record of the choices, methods and corrected frame counts. The page never transmits a vote. An optional replay-order JSON file supplies two zero-based indices for the repaired clips. This is a visual blind review. Its source contains the answer key.

A corrected frame has a worst contact miss above 1 pixel under straight joint interpolation and at most 1 pixel after repair. Each frame counts once. The browser checks every authored frame against the actual SVG transforms. Four additional tests inject unreachable goals, one per study. All four were flagged and blocked.

| Study | Intervals | Straight peak (px) | Rendered peak after repair (px) | Corrected frames |
| --- | ---: | ---: | ---: | ---: |
| Reach with occluded handle | 6 | 2.044 | 0.0842 | 39 |
| Walk | 6 | 1.742 | 0.0875 | 34 |
| Mirrored turn | 6 | 7.438 | 0.1981 | 44 |
| Flight with ribbon | 6 | No plant | No plant | 0 |

The 24 intervals corrected 117 frames. The maximum rendered flight attachment drift was below 0.007 pixels. The artistic decision is pending a human ballot. Automated review tests use synthetic choices only.
