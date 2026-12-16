# M93 · Editing a shot after review

At project frame 478 the fingertip misses a moving switch by **68.07 px**.
Open the motion trace at film frame 19. Select **Edit this sample**. The inspector
opens the same frame and shows the reach and switch points. The repair uses the
existing M84 articulated drawing and solved wrist keys. It does not generate a
new arm or fix the known sleeve contour.

## Try the inspector

Open `index.html` offline in a desktop browser. Use the production menu to
switch films. Each film has its own journal in memory. The player stops at the
end of the selected shot. The slider and canvas use the shot clock. The
readout shows film frame, shot offset and drawing frame. Click a dot to inspect
the fingertip. Its path uses composed screen coordinates. The other films show
one motion channel in source units. The audio lane shows Junior's isolated
voice during the call and the master mix elsewhere.

1. Select **Bind fingertip to switch**.
2. Select **Preview**. Check all three contacts with the press buttons.
3. Select **Compare** for the accepted take. Select **Show draft** to return.
4. Select **Apply**. This changes the in-memory journal.
5. Select **Save journal** to keep the accepted revisions and last previewed draft.
6. Select **Undo**. The earlier take returns. The displaced work stays in the
   form and needs a new preview. Save again under a new name to keep this state.
7. Reload the inspector. Choose the same production and use **Reopen** with
   the first journal. Check that the gap at 478 rounds to 0.00 px.

The original source stays intact. Preview a form change before switching films
or saving. Browser playback can drop frames on a busy machine. Step through
the exposures for timing decisions.

## Rebuild and export

Use the project dependencies, Playwright Chromium and `unzip`. Choose new output
directories. The [inventory](../examples/performance/phase-7/inventory.json)
identifies the two private working archives by filename and project SHA-256.
Place `The-Sky-That-Answered-Studio.zip` and `Waterfront-Property-Studio.zip`
together. The checked-in switch and dialogue tests run without the archives.

```sh
node --import tsx scripts/film-agent.mts retake-demo output/m93 /path/to/archives
node_modules/.bin/vitest run test/retake.test.ts
node_modules/.bin/playwright test e2e/retake.spec.ts
```

Open `output/m93/trace/index.html` for the original motion review. Open
`output/m93/index.html` for direct editing. Each example has a source and
one or more revisions. These commands reproduce the laugh edit.

```sh
src=output/m93/sky/source.json
draft=output/m93/sky/reaction/draft.json
node --import tsx scripts/film-agent.mts retake "$src" "$draft" preview output/look
node --import tsx scripts/film-agent.mts retake "$src" output/look/journal.json apply output/accepted
node --import tsx scripts/film-agent.mts retake "$src" output/accepted/journal.json undo output/back
node --import tsx scripts/film-agent.mts retake "$src" output/back/journal.json reopen output/restored
cmp output/back/film.json output/restored/film.json
```

To author another version, copy the draft. Remove `draft.approval`, edit
`draft.reason` and adjust `draft.settings`. Keep the parent and base digests.
Use `delay` in whole frames from −12 to 12, `color` as a six-digit hex value
with a leading #, `shared` for all uses, `solve` for the press, or `voice`
(original, short, long) with `ripple` for the call. Omit `color` for the original
stripe. Each proposal describes the whole desired state against the frozen
source. An undo journal is a useful starting point for a new preview.

Preview and apply emit a receipt. `dependencies` gives the rebuild ranges from
the frozen source. `changes` records the differences from the accepted parent.
Ranges include the first frame and exclude the last. Reopen exports the
accepted version. Preview exports the candidate. Delivery includes Film v1,
a stereo WAV where applicable and SRT for the dialogue. The film embeds a
flattened master. Keep the original archives for stem edits.

The browser and CLI parse the same request and validate the same source,
parent, settings, reason and review digest. An approval is a consistency check,
not an identity signature. The CLI writes a fresh directory and publishes the
journal last. The recovery trial interrupts a generation write before publishing
its successor. The last published draft survives. A second writer cannot
replace a successor. See `refusals.json` and `press/history`. A downloaded
browser journal remains a separate file.

## Production results

**The Sky That Answered.** Preparation added the ID `cuff-stripe` to one
existing copper path before either run. No geometry or color changed during
preparation. The two independent edits start from that same source.

- **Laugh** moves the gasp and laugh exposure keys from 868 to 874. Only
  frames 868–873 changed. The head, compass, camera, blowing snow and score
  keep their timing. The WAV is byte-identical.
- **Cuff stripe** changes the fill to `#22d2cd` on a local copy in *Ask*.
  All 96 frames in that shot change. **Edit all Meridian shots** lists
  *Catch*, *Ready*, *Ask* and *Joy*. Shared drawing invalidation includes
  frames where the cuff is outside the crop. It is a conservative dependency
  count. The shared stress test includes journals and a receipt. Use the CLI
  to export that variant.

**Waterfront Property.** Junior asks “Oga! You get house?” in *Oga*. Both
replacement takes come from [M90](M90-DIALOGUE.md), using Kokoro am_puck.
The preceding “Anything?” ends at 257. The new speech starts at 260.

| Take | Speech frames | Cut to Why | Sign finding | Final horn |
| --- | --- | ---: | ---: | ---: |
| Original | 266–287 | 294 | 675 | 961 |
| Short, locked | 260–292 | 294 | 675 | 961 |
| Long, ripple | 260–341 | 343 | 724 | 1010 |

The long take needs 82 frames and one frame of release. With the cut locked,
the first conflict is *Why* at 294. Ripple extends *Oga* by 49 frames.
It regenerates mouth exposures, resamples the remaining local channels,
moves subsequent captions and keeps later shots on their original source
clocks. Compare follows shot identity and local offset. The **Sign** shortcut
still finds the one-frame M92 dropout at local frame 7. This revision preserves it.

Both takes use the original no-voices street bed. The longer version loops
and crossfades traffic. The replacement has short stereo reflections. The
master PCM matches through 259 and from the next cut through the horn,
after applying the offset. The original Nigerian Pidgin voice uses Meta
MMS-TTS under CC BY-NC 4.0. Keep this demonstration noncommercial. The
recordings still need a fluent listener's review.

## Verification and cost

A frame cache keys entries by shot ID and local frame. It resolves drawing,
pose, camera, visibility, particles and PCM. The planner includes two frames
of lead and four frames of settling around the edit and shifted cuts. These
margins apply to these baked hard-cut fixtures. Longer procedural tails need
their own dependency ranges. The checker compares every entry with a clean
build from the saved source. It also checks captions and PCM outside the edit.

| Trial | Rebuilt / total | Reused | Incremental / clean evaluation, ms | PNG checks |
| --- | ---: | ---: | ---: | ---: |
| Press | 27 / 27 | 0 | 23 / 29 | 27 |
| Laugh | 13 / 1080 | 1067 | 72 / 1536 | 18 |
| Local stripe | 102 / 1080 | 978 | 358 / 1540 | 119 |
| Shared stripe | 372 / 1080 | 708 | 556 / 1423 | 7 |
| Locked call | 40 / 1012 | 972 | 49 / 182 | 70 |
| Ripple call | 167 / 1061 | 894 | 97 / 222 | 119 |

The timings cover evaluation and hashing. Raster checks compare incremental
PNG output with fresh reverse seeks at 960 × 540 for the films and 1920 × 1080
for the press. The checks cover 333 selected film samples and all 27 press
frames. See `checks.json`, `benchmark.json` and `frames/pixels.json`.
The offline distribution omits intermediate PNGs. The demo command keeps them.

### Same-machine comparison

One run in Chromium 149.0.7827.55 used the same [M84](M84-PERFORMANCE.md)
fixture and moving landmark. The largest repaired gap across 11 required
contact frames was 0.00023 px. The 27 solved frames matched M84 exactly.

| Work | M84 trial | M93 inspector |
| --- | --- | --- |
| Diagnose from prepared measurements | 0.33 ms to score | 0.11 ms to find peak |
| Prepare repair | 22.07 ms to solve | 18.98 ms to validate preview of prepared solve |
| Apply and undo | Separate takes, no revision history | 18.92 ms and 0.06 ms |
| Cold and repeat picture | 1315 ms for 27 original frames, 166 ms to recapture one | 257 ms cold, 0.13 ms cached for one draft frame |
| Review file | 48,829,566 bytes for 12 scenes | 30,334,896 bytes for three productions |

M84 took 1397 ms to rasterize all 27 solved frames. M93 reused that solve
and prepared its two-take trace in 2917 ms. Loading both archives, naming
the stripe, mixing and preparing all fixtures took 1982 ms together.
The switch-only trace viewer is 4,392,547 bytes. The two review files differ
in coverage. The M93 draft uses half the linear resolution of the M84 capture.

M84 provides a precomputed A/B comparison and no apply or undo command.
From the selected trace frame the M93 path takes seven actions to open the
editor, enable the binding, preview, compare, return, apply and undo. Saving
adds one action. These are operation counts and scripted processing times.
No artist was timed. The inspector rebuilds the selected take for preview.
The frame-cache timings describe the separate rebuild and verification pass.

## Controls carried forward

| Source | Saved input retained | How this inspector uses it |
| --- | --- | --- |
| M85 | Trace plan, frame samples, settings and findings | Adds a link to the switch sample without changing the saved format |
| M86–87 | Beat sheet, rest drawing, reach rig and edits | Shows exposure beats and the baked wrist solve |
| M87.1–87.4 | Coverage rules, face and joint patches, inspection and undo files | Keeps the original correction tools and the M84 control separate |
| M88–89 | Weight and overlap plans | Includes baked secondary channels in frame checks |
| M85.1 and M89.1 | Skill trials and ballots | Leaves the trials and decisions unchanged |
| M90 | Voice takes, mouth cues and acting plan | Reuses Junior's two recordings and shape timings |
| M91–91.1 | Breakdown and surface plans | Preserves baked drawings and local clocks |
| M92 | Staging plan, record and sign finding | Revisits the listing at its original shot offset |

This is a bound editor for the three productions. Use the original tools to
change rig construction, generate new performances or revise saved review
decisions. M94 can test whether a fresh author can follow the workflow.
