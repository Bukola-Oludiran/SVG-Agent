# Direct an editable shot

Open `docs/SHOT-HANDOFF.md` in the checkout for exact commands, the signal lamp example and the native SVG builder. Start in an empty working directory. Use `brief.md`, `source/art.svg`, `source/motion.json`, `source/shot.json`, optional `source/exposures.json` and `source/events.json`. Share `review.md` with the other three roles.

Before detailed drawing, freeze the format and action in the brief. Record what must stay fixed during a revision. Check the first pose, destination and final hold against the actual frame edges. Leave lead room in the direction of gaze. Check that contrasting edges guide attention to the action.

For each cut, record the absolute frame interval, camera center and scale, screen direction, body and prop state, weather density and phase, key direction and intensity, ambience and sound cues. Inspect both sides of the cut together. A local action edit should preserve the film clock. Use the full FilmProject workflow in the main skill for camera moves, multiple shots or audio. Verify silence if requested.

## Check the edges of the camera view

1. Run `scripts/film.sh bounds FILM.json` from the directing skill. The report uses zero-based film frames. Add 1 for an OpenToonz Xsheet. It measures how far the view reaches beyond each side of the nominal frame, in composition units. The reported frames include positions between keys.
2. Capture each extreme with `scripts/film.sh capture FILM.json NEW_FOLDER --frames 0,12,24`. Substitute the reported frame numbers. Compare the four edges with the source art and any compositor output. Include the frames on both sides of a cut.
3. If an SVG is meant to fill the wider view, extend the actual background and foreground. Check the root viewport. In an embedded SVG, a root clip can hide painted artwork before the film camera sees it. When the film viewport should crop the final picture, set `overflow="visible"` on the source SVG root and rebuild the matching asset. Keep intentional masks and mattes.
4. Repeat the capture. Check the edges, near and far contacts, and the framing against the same camera. A declared overflow setting cannot prove paint coverage. The check cannot read artistic intent, CSS overrides or nested clip paths.

Use `--json` for the per-shot distances and frame numbers. Use `--strict` to return an error when the camera crosses an SVG viewport with no explicit visible overflow. Leave it off when a deliberate border is part of the design. Run `scripts/film.sh bounds --check` to test the method.

## Review a revision

Build `original/` once. Validate and capture it before writing `edit.json`. Revise into `revision/`. Compare the parent digest, actual moved key frames, frames with different motion and the locked channels. Check the largest action and the exact transition frames with the film camera. Compare lossless stills outside the edited region. Watch for disconnected reflections, one-frame overlaps and collisions with other actions. Record failures and artistic decisions in `review.md`.

Deliver the editable source, exposure sheet if used, both built films and records, edit recipe, review notes, visual evidence and requested playback files. Check the movie's duration, frame rate, audio and first and last frames. Retain the generator and any custom drawings. Use unique new directories for each capture.
