# KIT motion library

Run the three-clip sample from an SVG-Agent checkout with the locked dependencies and Chromium installed. Choose unused paths. These commands leave the source files unchanged.

```sh
npm run kit:library -- examples/kit/sample.json kit-demo
npm run kit:check -- kit-demo kit-check.json
```

Open `kit-demo/index.html` in a browser. The gallery works offline. Switch between Robot and Fox, filter by recording, and step through an orange interval to inspect a gap. Playback starts when you select Play. With reduced motion enabled, use the scrubber or step buttons.

- **Recipe** saves motion you can apply to another compatible character in Studio or with `motion.retarget`. Use a profile with the `arm.right` and `grasp` roles. Toasts also require `drink`.
- **Action** saves the editable targets on the selected rig. Open **Rest project** first in Motion Studio. Expand **Two-bone reach** and load the action.
- **Project** saves the current drawing and its baked tracks. **Profile** saves its character bindings.
- **Landmarks** saves the original shoulder and wrist points, confidence values, estimated scale and assumed timestamps. Loading the landmarks as a free reach does not apply the artistic adjustments in the recipe.

## Repair a gap

Try `npm run kit:library -- examples/kit/gap.json gap-demo`. This example uses the same CC0 archive as the sample below. It contains the left-hand toast from subject 1, take 7. You can also open a complete library.

1. Open `index.html`. Use **Review gaps** on the selected recording. On a clip with no editable gap, **Find gaps** switches to an eligible recording in the current filter. You can also open the page with `#repair` at the end of its URL.
2. Choose an interval. The editor lists the longest gaps first. The first interval in the example is frames 34–48. Its midpoint is frame 41. The purple line marks the current wrist path.
3. Drag the dot to adjust the wrist. Alternatively, enter drawing coordinates in X and Y and select **Pin wrist**. The marker turns purple. Check the movement before and after the pin. Use more pins near changes in direction if needed.
4. Select **Show original** to compare the unedited recipe. Select **Show edits** to return. **Recipe**, **Action** and **Project** save the version you are viewing. **Landmarks** always saves the original measurements. **Remove pin** and **Undo** apply only to the current clip.
5. Select **Save edits** before closing. This downloads one `kit-edits.json` file for all edited clips. **Load edits** merges the file into a compatible library. Open a fresh copy to replace edits on the same recording. The editor checks the hash of each original clip and recipe, validates every pin and solves both characters before applying the file. Undo history stays in the tab.
6. Rebuild with the saved file to export updated recipes and repeat the contact checks. Use the original input JSON. If the edits cover more than one clip, the input must contain every edited recording.

```sh
npm run kit:library -- examples/kit/gap.json gap-edited kit-edits.json
npm run kit:check -- gap-edited gap-check.json
```

A pin stores the correction in arm-length units. The editor blends the correction linearly between pins and tapers it to zero at the surrounding protected frames. A pin cannot alter a reliable frame, the authored approach or the return. The toast also locks the first two held frames and the final held frame to protect fractional contact samples. The sweep locks the last active frame because it is repeated on exit. Orange intervals can extend into these protected regions. Correcting an animation does not change its source confidence.

## Measure reconstruction error

Run `npm run kit:gaps -- kit-input.json gaps.json` on the full set after extraction. The command masks the wrist in one eligible interval per recording and gap length. It selects the middle eligible start, with four reliable guard frames on either side. It rebuilds the masked action and supplies the exact midpoint from the original adapted action. It scores the remaining frames against that action. The metric is root mean square wrist error in arm lengths. The report records all intervals, including regressions.

| Hidden frames | Windows | Before | One pin | Better | Worse |
|---:|---:|---:|---:|---:|---:|
| 3 | 111 | 0.00965 | 0.00592 | 102 | 8 |
| 7 | 103 | 0.04057 | 0.01281 | 103 | 0 |
| 15 | 86 | 0.05955 | 0.03399 | 75 | 11 |
| 31 | 63 | 0.08279 | 0.05657 | 43 | 20 |

One three-frame window was unchanged. For gaps of seven or more frames, the command also supplies exact points near one-quarter and three-quarters of the interval. It excludes all three pin positions from both sides of this second comparison. On 31-frame gaps, error fell from 0.05529 with one pin to 0.03405 with three. A recording can contribute at multiple lengths. These are controlled tests of the adapted motion. Missing human poses remain unknown. The test cannot measure how precisely or quickly an animator can place the pins.

## Rebuild the full set

Use the [KIT Bimanual Actions Dataset](https://bimanual-actions.humanoids.kit.edu/original_dataset) by Christian R. G. Dreher, Mirko Wächter and Tamim Asfour. See the [paper](https://doi.org/10.1109/LRA.2019.2949221) and [KIT terms](https://bimanual-actions.humanoids.kit.edu/terms-of-use). The action annotations and derived pose data are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The RGB-D recordings have separate scientific-use restrictions. This workflow uses no source images or audio. The CC0 designation applies to the KIT data. SVG-Agent supplies the artwork and player.

Download [2D body poses](https://bimanual-actions.humanoids.kit.edu/download/bimacs_derived_data_body_pose.zip) and [action annotations](https://bimanual-actions.humanoids.kit.edu/download/bimacs_rgbd_data_ground_truth.zip) from KIT. The Python 3 extractor checks the published SHA-256 values before reading individual JSON entries directly from the archives.

```sh
python3 scripts/kit/extract.py bimacs_derived_data_body_pose.zip bimacs_rgbd_data_ground_truth.zip kit-input.json
npm run kit:library -- kit-input.json kit-library
npm run kit:check -- kit-library kit-check.json
```

The full set covers six participants and ten takes each of task 3 and task 4. The sample includes `drink-s5-t2`, `drink-s6-t8` and `wipe-s6-t1`. The separate gap fixture is `drink-s1-t7`. The ID encodes the source task action, subject and take. `index.json` includes the original segmentation, right or left hand, source frame bounds, confidence gaps and solver results. Intervals in JSON exclude the end frame.

KIT reports 30 fps with some recordings at 15 fps. The archives used here do not identify individual rates. The default assumes 30 fps for every take. Use `--fps 15` on the extraction command to make a separate playback assumption. That option applies to all takes. No measured duration or human speed should be inferred from these timestamps.

## How the mapping works

1. Read the hand with the drink or wipe label. For drinks, isolate the lift immediately before drinking through the end of placement. For wipes, use the wiping interval. Keep nearby frames for a transition in and out.
2. Estimate arm length at the 95th percentile of projected upper-arm plus forearm lengths with all three joint confidences above 0.5. Retain the measured shoulder and wrist data. Mirror left-hand movement onto the right-arm rig.
3. Use the reference importer with minimum confidence 0.6 and smoothing radius 3. Provisional interpolation fills missing positions. The gallery marks gaps in orange. It flags a recording for review when fewer than 80% of active frames are reliable or an active gap exceeds 0.2 seconds at the assumed rate. These are pilot thresholds. A higher coverage score does not certify accuracy.
4. For a **toast**, rotate and scale shoulder-relative wrist travel to fit the side-facing arms, compensate for different placement positions, and limit excursions to the available reach. The mug stays upright. The grip interval comes from action labels. KIT supplied no measured cup handle in the pose files.
5. For a **sweep**, center and scale the active hand path above the counter. The vertical movement is compressed. No sponge, surface constraint or measured contact is implied.
6. Use an authored approach and return for both actions. Keep each source frame index in the exported action. The hand stays on the handle through the release boundary. The library retains the original landmarks for revision.

## Evaluation limits

The browser check compares the rendered wrist against every adapted target and uses SVG transforms to check each held frame and fractional samples around pickup and release. It fails if either distance exceeds one document pixel. The source confidence check measures a different risk. An interpolated wrist can meet its drawing target even when the human wrist was hidden. `rawFreeReachFailures` counts unreachable targets for the uncalibrated free reach. It does not measure pose estimation accuracy.

In the full 30 fps run, all 240 transfers passed on 39,054 frames. There were 10,574 grip samples. The peak distance was 0.153 document pixels. Fourteen toasts and 42 sweeps met the source review condition. The browser results apply only to these two drawings.

## Compare with the hand-keyed pickup

The builder includes `study` when both selected drink takes are present. The robot uses S5/T2 and the fox uses S6/T8. These high-coverage cases were selected for inspection. S4/T0 was used to develop the adjustment. Both comparison cases come from different subjects. The hand-keyed version retimes SVG-Agent's existing toast to match the approach, grip and release clock. It uses no KIT wrist targets.

```sh
npm run reference:trial -- prepare kit-library/study kit-review
mkdir responses
npm run --silent reference:trial -- score kit-review responses > kit-report.json
```

The preparation command needs FFmpeg with libvpx-vp9 and ffprobe. Give reviewers only `kit-review/blind.html`. Keep the matching packet private. Use the [paired trial guide](REFERENCE-TRIAL.md) for reviewer codes, ballots and scoring. Collect at least three independent reviews for this pilot. A comparison made from existing files has no measured creation time. To measure labor, plan a fresh paired run and start the clock before authoring. Do not backfill estimates. The selected examples cannot establish broad quality or time savings.
