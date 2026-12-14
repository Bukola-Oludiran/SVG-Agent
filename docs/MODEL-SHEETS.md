# Character model sheets · M46

Use a single pose plan across different full-body drawings. Mira, an interplanetary courier, has eight authored views. Each view has 12 joints and three attachment points. Her right earpiece and her right glove stay on the same anatomical side. A turn uses discrete drawing changes. Each arm and the head can keep moving through a change.

See the [Phase 4 roadmap](PHASE-4.md) for facial controls, dialogue, walking, continuous turns, skill updates and the pilot. Existing [M37 acting sheets](ACTING.md) keep their original schema. This compiler takes a separate model sheet and emits ordinary Motion v1 tracks. No model service, runtime plug-in, mesh conversion or Blender installation is required.

## Try the courier

Run from the checkout with npm dependencies installed. Use a new output directory.

```sh
node --import tsx scripts/model/sheet.mts demo build/mira
```

1. Open `build/mira/index.html` in a browser. The player works offline.
2. Select a drawing. The timeline jumps to its first appearance.
3. Play the seven-second turn. The courier finishes with a raised, closed glove.
4. Select **Show rig**. The dots show joint pivots. The gold diamonds show sockets. Left and right belong to Mira.
5. Select a joint, set an angle and click **Set key**. Check the preceding and following views. Undo restores the previous plan.
6. Save the turn plan to keep the logical controls. Save the Studio project to edit individual tracks.

The browser demonstration uses the same compiler and SVG renderer as the editor. The eight thumbnail drawings show the original proportions at rest. A keyed pose affects the large preview. Use `index.html#sheet` at desktop width for the horizontal reference sheet.

## Use Motion Studio

1. Start `npm run studio`.
2. Open `build/mira/base.json` or `build/mira/mira.svg`. Keep the base separate from the compiled `turn.json`.
3. Expand **Character model sheet**. Load `mira.model.json`. Check that the panel reports eight views. Arrows without a drawing stay disabled.
4. Load `mira.turn.json`. Scrub across frame 34. The right profile replaces the front-right drawing on frame 34.
5. Preview another angle at that time. The joint controls stay active. The preview leaves the saved plan unchanged.
6. Select a cue. Change its frame or view. Select **Preview turn**. Review the edited boundary.
7. Save the turn plan. Select **Apply turn**. One Undo returns to the base with the plan available.

The Studio project holds the resulting tracks. Keep the original artwork, the model sheet and the turn plan for later revisions. Applying a second bake to the same targets fails the ownership check. Rebuild from the base to revise shared controls.

## Files and API

| File | Use |
| --- | --- |
| `mira.svg` and `base.json` | The layered source and the unbaked Studio project. |
| `mira.model.json` | Named drawings, joint hierarchy, attachment points and artwork hash. |
| `mira.turn.json` | Frame rate, duration in frames, view cues and joint rotation keys. |
| `motion.json` and `turn.json` | Motion v1 tracks and a self-contained Studio project. |
| `report.json` and `poses.json` | Build identity, unavailable views, track IDs and the location of each joint and socket at each frame. |
| `film.json` | The demonstration in a one-shot Film v1 project. |

```sh
node --import tsx scripts/model/sheet.mts inspect build/mira/mira.svg build/mira/mira.model.json
node --import tsx scripts/model/sheet.mts bake build/mira/base.json build/mira/mira.model.json build/mira/mira.turn.json build/revision
```

The first argument to `inspect` or `bake` can be a layered SVG or a Studio project. Use the project to retain independent motion. `bake` compiles the project, motion, model, plan, poses and report. The branded player and film are specific to `demo`.

Import `inspectModelSheet` and `bakeTurn` from `src/characters/model-sheet.ts` for programmatic use. `bakeTurn(base, model, plan)` returns `project`, `report` and `sample(frame)`. It leaves the inputs unchanged. Invalid input fails before writing a project. A missing requested angle raises `MissingDrawings`. Its `requests` array names the model, costume, angle and affected cue frames. The CLI sends these requests to standard error as JSON and exits with a failure status.

## Author another model

1. Use a layered SVG with a consistent viewBox and ground line. Place each view in its own independent group. Put distant limbs behind the body in that view. Use unique IDs across the document. Set the default drawing to full opacity and the other view groups to `opacity="0"`. Avoid CSS visibility, inherited transparency and references to drawing definitions as joint targets.
2. Set `version` to 1. Supply `id`, `costume` and `views`. Use `front`, `front-right`, `right`, `back-right`, `back`, `back-left`, `left` or `front-left`. A partial sheet works if it contains all the requested views. The compiler never invents a missing angle.
3. Give each view a `name`, SVG group `target`, `joints` and `sockets`. Use the same logical names and parent relationships across views. Each drawing can supply different pivot coordinates, silhouettes, target IDs and paint order.
4. Each joint needs a logical `name`, a group `target` and a `pivot` pair. Set `parent` to the logical joint above it. Omit it for the single root. The nearest bound SVG ancestor must match this declaration. A socket needs a `name`, owning `joint` and a `point` pair. Coordinates are rest positions in the final SVG viewBox, with y increasing downwards.
5. Inspect the result. Set the optional `artHash` to the returned fingerprint after reviewing the artwork. A stale pin blocks the bake. The Studio SVG importer can assign IDs to unnamed parts. It accepts the original pin only when the sanitized source matches the active artwork.
6. Start the turn plan with `version: 1`, `model`, optional `costume`, `fps`, `frames`, `cues` and `channels`. Cue and key arrays start at frame zero and increase strictly. The last valid frame is `frames - 1`. Each view cue contains `frame` and `view`. Each channel contains a `joint` and rotation `keys` with `frame`, `degrees` and optional outgoing `ease`. A positive rotation turns clockwise in document space. Use `hold` to keep a pose through the frame before the next key.

Each joint inherits its ancestors' motion. A mirrored parent reverses the local rotation sign. A nonuniform or sheared parent cannot preserve rigid document-space rotation. Move that transform into the artwork beneath the joint. Other independent tracks remain intact. A transform or visibility track that already owns a required group blocks the bake.

### Attach a prop

Give the prop an independent top-level SVG group with `data-motion-units="document"`. Add a plan entry like the one below. The point is the prop handle's rest position in the same viewBox as the actor.

```json
{
  "attachments": [
    {"target": "parcel", "socket": "gripR", "point": [210, 380]}
  ]
}
```

The compiler samples the selected socket each frame and emits x and y tracks for the prop. The prop holds its previous location until a view switch or a stepped parent change. Alignment is exact at the requested frame times. Between frames the prop follows straight segments. Rotation, changing grip drawings, release and depth order require separate art direction.

## Verify

With Playwright Chromium installed, run the following commands after generating the demo. The optional film render requires FFmpeg and FFprobe.

```sh
npm run typecheck
npm test -- test/model-sheet.test.ts
npm run studio:e2e -- model-sheet.spec.ts --workers=1
node --import tsx scripts/model/check.mts build/mira
node --import tsx scripts/film-agent.mts render build/mira/film.json build/mira-movie
```

The browser check requires exactly one intended view on each frame. It compares the renderer's actual joint transforms with the sampled joint and socket coordinates in both directions. It also checks editing, export, mobile layout and real-time playback. The check writes the model sheet, screenshots and `verification.json` beside the demo.

The motion inspector can flag identical movement on corresponding limbs in different drawings. This is expected because the views share channels and only one view is exposed. Review the rendered silhouette, foot placement, hand overlap and costume details separately. These tests cannot judge acting quality.
