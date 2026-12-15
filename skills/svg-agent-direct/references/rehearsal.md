# Direct · M55.1

Use `scripts/film.sh`. See `docs/HYBRID.md` and `docs/SERIES.md` for general projects. Run `rehearsal inspect DIR` before editing the rehearsal.

1. Assemble shots on one program clock. Keep motion offsets aligned with cuts. For baked Blender projection, keep the film camera neutral unless you intend a second crop. Keep the source camera, unit scale, frame rate and cache hash. Check cuts for changing hand size, costume layers, light, background motion and sound tails.
2. Keep `recipe.json`, `lock.json`, `film.json`, `rig.json`, `review.json` and `captions.srt` together. The film and recipe digests guard reopen. The remaining files are derived evidence. Use `examples/rehearsal/pause.json` for a timing edit and `replacement.json` for a pickup. The schema is `{id,before:{take,frame},after:{take,frame}}`. Change one field. Timing may move up to eight frames from the original mark without overlap.
3. Run `rehearsal revise DIR EDIT NEW`. Check the unchanged shots, other voices, contact and clipped count. Run `rehearsal undo NEW RESTORED` to reverse the last edit into a fresh directory. Compare restored film bytes with the parent. Never overwrite a signed edition.
4. Use `package` for offline playback and `rehearsal export DIR CACHE MOVIE` for a resumable movie. Inspect the decoded frame count and listen across the joins. Preserve the WAV, captions, browser folder, source assets and review notes. Report unavailable tools separately.
