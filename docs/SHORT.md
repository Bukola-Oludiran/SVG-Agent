# The Last Wick · M45

The anonymous screening is separate from these production notes. Withhold the title, brief, boards, alternate cut and all project files from first-time viewers until they return their impressions.

## Rebuild

Start at SVG-Agent revision `e87cda3` with the M45 source files overlaid. In the production ZIP these are under `code/`. Use the repository lockfile and installed Playwright Chromium. The reference build used Node 26.3.0, Chromium 149.0.7827.55, FFmpeg and ffprobe 9.0.2 on macOS arm64. FFmpeg needs libx264, AAC and the PSNR filter. The browser test also uses libvpx-vp9. Use a fresh working directory on a filesystem with hard links and several GB of free space. Run all commands from the repository root.

```sh
npm ci
npx playwright install chromium
mkdir -p build/m45/production
cd_build=build/m45
prod=$cd_build/production
cache=$cd_build/plates
node --import tsx scripts/short/review.mts boards "$cd_build/blocking"
for cut in first revised
do
  node --max-old-space-size=6400 --import tsx scripts/short/author.mts "$prod/$cut" "$cut"
done
node --max-old-space-size=6400 --import tsx scripts/short/review.mts audit "$prod"
node --max-old-space-size=6400 --import tsx scripts/short/render.mts "$cache" "$prod"
for cut in first revised
do
  node --max-old-space-size=6400 --import tsx scripts/short/finish.mts "$cache" "$prod" "$cut"
  node --import tsx scripts/short/evidence.mts "$prod/$cut"
done
node --import tsx scripts/short/playback.mts "$prod/revised/player/index.html" "$cd_build/playback"
```

The board, author, inspection, playback and screening commands create new directories. Preserve existing work by choosing another build folder. Run render again against the same cache to reuse complete shots. An interrupted shot starts again in a fresh temporary directory. Successful shots retain the encoded clip, PSNR trace, frame hashes and join checks. They discard temporary PNGs. The assembly command replaces the MP4 and evidence for the selected cut. A changed renderer, host, font environment or codec can change bytes. Start with an empty cache when changing dependencies.

## Edit the film

- `examples/short/` holds the brief, shot boundaries in seconds and original reservation record. The animatic uses three held drawings per shot.
- `scripts/short/cast.mts` controls acting, the two grip anchors, articulated limbs, blinks and prop shape. `coast.mts` paints and animates the weather, water and locations. `ink.mts` generates SVG and motion tracks. `picture.mts` sets cameras, lights and version pins. `score.mts` creates three stereo stems and cues at 2,000 samples per frame.
- Each cut includes its own `authoring/manifest.json`, hashed SVG catalog entries and WAV stems. Match the hashes in `cue-sheet.json` to the WAV filenames. The `art/` directory contains editable SVGs, target lists and motion keys for each shot. Edit the generators and rebuild to update all projections. Editing an exported SVG alone does not change a pinned asset.
- In `revised/player/` open `index.html` with its adjacent files intact. Use `library.html` to inspect pinned scenes. Open `film.mp4` for the encoded screening version.
- `revision.json` compares both authoring manifests. Frame numbers are zero-based. Each cut has a contact report, camera and hand hashes, cue sheet, per-frame source hashes in `evidence.json` and numbered frames in `inspection/frames.json`.

## Scope of verification

The film uses absolute shot-local tracks and hard cuts. The renderer accepts the generated SVG group syntax, document translations, origin rotations, scale and opacity. It samples SVG-Agent motion and camera functions, then decodes a fresh SVG image into a Chromium canvas. Use this path only for this production. It does not implement general Studio playback, dynamic physics, crossfades, nested pivots, video assets or live performance overrides. The illustrated cloth, weather and water use authored motion. MP4 PSNR compares decoded H.264 against the PNGs in YUV 4:2:0. It measures encoding loss. It does not measure fidelity to the interactive DOM player. Browser peak memory is unavailable for this adapter and recorded as zero.

The audit checks every sampled anchor and foot plant in the applicable shots. It compares the transfer with its foley cue. The package and render checks cover pinned inputs, valid motion bindings and fresh frame comparisons at internal joins. The finalizer verifies clip hashes and sample timing, decodes the complete video and compares the left audio channel with the master at six windows. Review the cut sheets, transfer, placement, walk, blink and full playback separately. An automated playback pass cannot establish creative approval.

## Anonymous first viewing

```sh
movie="$prod/revised/film.mp4"
node --import tsx scripts/short/review.mts screen "$movie" "$cd_build/screening"
mkdir "$cd_build/responses"
node --import tsx scripts/short/review.mts collect "$movie" "$cd_build/responses" > "$prod/audience.json"
```

1. Give at least three independent viewers only the screening folder. Keep this study separate from comparison tests.
2. Ask each viewer to open `index.html` and watch once with sound at normal speed. Press M to mark moments. Complete the form before discussion.
3. Save one returned JSON file per viewer with a unique anonymous filename. Exclude practice data. The form sends no information.
4. Run `collect` again. Append the actual invitation count after the responses directory if known. Write the result outside that directory.
5. Check the film hash, first exposures, independence, duplicate submissions and pauses manually. The uninterrupted flag checks only completion, speed and seeking. Retain blanks, missing returns, times, dissent and defects. Never infer approval from a count.

## Regression checks

```sh
npm run typecheck
npm test -- test/short.test.ts test/delivery.test.ts test/direction.test.ts test/film-audio.test.ts test/continuity.test.ts
npm run e2e -- short.spec.ts delivery.spec.ts --workers=1
```
