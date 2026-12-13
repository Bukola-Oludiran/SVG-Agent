# Compare a hand-keyed action with a landmark import

Use this pilot to test one question. Does importing a reference reduce cleanup time while preserving grip quality and reviewer preference? The trial also reports total labor. A shorter cleanup phase can hide time spent marking footage.

## Rehearse with the pickup

Use a checkout with npm dependencies, Playwright Chromium, FFmpeg with libvpx-vp9 and ffprobe. Choose new output paths. The commands run locally.

```sh
npm run trial:check
npm run demo:reference -- pickup-input
npm run reference:trial -- time pickup-input clock.html
npm run reference:trial -- prepare pickup-input pickup-review
mkdir responses
npm run --silent reference:trial -- score pickup-review responses > report.json
```

Open `pickup-review/blind.html` in Chrome. Both versions share one video clock. The example uses the robot and fox at 24 fps. The report starts as `incomplete`. The demo derives both performances from the same hand-keyed pickup. It stays incomplete even when all votes and timings are present.

## Plan an independent run

1. Choose authorized footage independent of the hand-keyed baseline. Keep permission records outside the reviewer files. Use neutral case IDs.
2. Freeze the brief, destination drawing, rig, clock, grip interval, reviewer count and the definition of each timed phase before work starts. Use a new study ID for every run. Alternate which workflow goes first across briefs.
3. Create `study.json` in a new input directory. Replace the example fields with the agreed study details. Set `independent` to true only after checking provenance. The tool cannot verify rights or independence on its own.

```json
{
  "version": 1,
  "study": "pickup-pilot-01",
  "independent": true,
  "minReviewers": 3,
  "cases": [
    { "id": "c01", "reference": "take01", "settings": "settings01" }
  ]
}
```

The three reviewers in this example are a pilot choice. Set the count in advance. Use 1–30 cases. IDs and file stems start with a letter or digit and can contain letters, digits, underscores and hyphens. Use at most 64 characters.

4. Generate the clock with `time` before work begins. The clock only needs `study.json`. Open the HTML file and keep it open until you save. Start or pause each phase. You can also enter measured seconds. Do not invent times for missing measurements. Use one log for the complete study.

| Phase | Count active work for both methods |
|---|---|
| Preparation | First keying pass, or marking, extraction and first import |
| Cleanup | Timing and pose corrections, grip repairs and retries |
| Review | Animator checks and final verification |

Exclude unattended compute time from active labor. Track compute and shared rigging costs separately. Include failures in the study record. If a case cannot be finished, keep it open and record the reason. Avoid dropping it from the denominator.

5. Supply the following files in the input directory. Follow the [landmark guide](REFERENCE.md) for authoring and corrections.

| Example file | Contents |
|---|---|
| `c01.rest.project.json` | Shared SVG rest project. Use a 1280 × 720 viewBox for the reference pixel scale. |
| `c01.character.json` | Profile for the destination arm and prop |
| `take01.json` | Authorized manual or extracted landmarks |
| `settings01.json` | Import settings with the approved grip, or `{}` for a free gesture |
| `c01.keyed.action.json` | Independently hand-keyed baseline |
| `c01.action.json` | Final edited action from the landmark import |

Both actions must use the same arm, chain, frame rate, last frame and grip as the initial import. Use required targets and a tolerance of at most one document pixel. This trial covers a single arm without foot plants. Retain the original source and edits for audit. The tool compares settings and poses but cannot determine who made an edit.

## Render and collect results

1. Run `prepare` with the input directory and a new output directory. The command saves the first import, solver report, gap review and paired PNG frames. It checks the rendered grip at every held frame and at fractional frames near attachment and release. It rejects static clips and verifies WebM size, frame rate and frame count. Allow space for two sequences of 1280 × 720 PNGs per case.
2. Keep `packet.json` private. It contains the method order, input hashes, clip hashes and contact results. Give reviewers only `blind.html`. The two methods appear in random order. The reviewer page also swaps sides independently per case on each load. Use the same file for all reviewers.
3. Assign a unique reviewer code to each person. Ask each reviewer to watch the full clips at normal speed and choose A, B or no preference for each case. Each person saves one JSON file. Codes detect duplicate submissions under the same code. They do not authenticate reviewers.
4. Save `timing.json` from the clock. Put the time log and all ballots into a separate response directory. Keep test responses out of this directory. The clock binds to the protocol, and ballots bind to the prepared packet. The scorer rejects foreign records, duplicate entries and incomplete rows.
5. Run `score` as shown above. Redirect its output outside the response directory. Reuse the original prepared packet for every scoring pass.

## Read the decision

- `incomplete` means independent inputs, timing, the planned reviewer count or a grip comparison are missing. Unknown times stay null.
- `hold` means complete evidence shows a grip gap above one document pixel, no positive median cleanup saving, or more votes for hand-keying. A failing baseline also needs investigation.
- `eligible-for-human-review` means these pilot checks passed. A human still needs to assess acting, practical costs and whether the sample is representative.

Each saving is the median of the paired differences in seconds, hand-keyed minus imported. Positive numbers favor import. Total time includes all three phases. The report warns if total labor does not decrease. Each completed ballot has one vote per case. Ties favor neither method. Check individual rows before drawing conclusions. A small pilot cannot establish statistical equivalence.
