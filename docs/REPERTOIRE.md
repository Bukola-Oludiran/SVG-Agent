# Reuse an action and revise one shot

The robot and fox perform the same six-second pickup. Their arm lengths, joint positions, hand drawings and cup handles differ. The transfer uses the original target keys and solves the new arm again. It does not copy the robot's elbow angles.

## Generate the examples

Run these commands from the checkout. Use a new output directory. The default demo uses the native fill editor. To test VectorCraft, set `VECTORCRAFT_CLI` to the executable path first.

```sh
npm run demo:repertoire -- repertoire-demo
npm run film -- inspect repertoire-demo/fox.film.json
npm run film -- package repertoire-demo/fox.film.json fox-player
```

Open `fox-player/film.html` beside `player.js`. The film works offline. Use **Open film** to compare these versions.

| File | Change |
| --- | --- |
| `fox.original.film.json` | Original cuff and timing |
| `fox.color.film.json` | One cuff edit shared across both shots |
| `fox.film.json` | Six extra frames at the top of the lift in shot two |
| `fox.portable.film.json` | Same timing baked into ordinary projects for older Film v1 readers |

The robot files have the same structure. The revision directories retain the color transactions. The hold is a separate film edit. To recolor both shots together, edit the shared project in the editable film before making a portable copy.

## Load an action onto a character

1. Run `npm run studio`.
2. Open `repertoire-demo/fox.rest.project.json`.
3. Expand **Two-bone reach**.
4. Expand **Reuse a performance**.
5. Load `examples/repertoire/fox.json` as the character.
6. Load `repertoire-demo/pickup.recipe.json` as the recipe.
7. Scrub through pickup at frame 48, lift at 74 and release at 120.
8. Drag the target to adjust a pose.
9. Select **Save action** to keep the editable targets.
10. Select **Bake keys** to add the tracks to the timeline.

To compare the wave and idle actions, open `examples/repertoire/fox.svg` without the pickup's eye, head and shadow animation. Load the same character profile and choose `examples/repertoire/wave.json` or `examples/repertoire/idle.json`. The robot uses `examples/pickup/cafe.svg` and `examples/repertoire/robot.json`.

A profile maps roles to artwork IDs, rest landmarks, bend direction, joint limits and grip points. Supply the hand drawing inside the lower arm. A requested face or hand must already exist. The tool does not draw missing variants or switch visibility automatically. Keep the rest project, profile and recipe together.

## Transfer from the CLI

Use a new directory for each project and a new file for each output. `learn` converts the source action into normalized offsets. It does not train a model. A free key is relative to the shoulder. Keys that define the carry use the handle. Horizontal offsets follow the character's declared facing. Both offset axes scale with total limb length.

```sh
node --import tsx cli.ts project init robot-rest repertoire-demo/robot.rest.project.json
node --import tsx cli.ts project learn robot-rest examples/pickup/action.json --character examples/repertoire/robot.json --limb arm.right --hand grasp --prop drink --face smile --out toast.recipe.json
node --import tsx cli.ts project init fox-rest repertoire-demo/fox.rest.project.json
node --import tsx cli.ts project retarget fox-rest toast.recipe.json --character examples/repertoire/fox.json --out fox.action.json
node --import tsx cli.ts project solve fox-rest fox.action.json
node --import tsx scripts/motion-agent.mts capture repertoire-demo/fox.rest.project.json - fox-check --action fox.action.json --frames 8 --size 640
```

The final command saves the baked project, editable inputs, rendered poses and contact checks. See [the contact guide](CONTACTS.md) for repairs. This transfer handles one arm and an optional prop. A planted foot needs an explicit ground point on the destination.

## Delay the lowering movement in one shot

1. Run `npm run film:studio`.
2. Open `repertoire-demo/fox.color.film.json`.
3. Expand **Shot timing and continuity** below the player.
4. Select the `toast` shot.
5. Enter local frame `24` and hold duration `6`.
6. Select **Apply hold**.
7. Scrub through the cut at frames 59 and 60. Check the arm, handle, camera and eye direction.
8. Use **Download film** to save the editable result. Use **Undo timing** to compare the previous timing.

The hold starts at film frame 84. The fox already holds the cup still at that point. The first visible difference appears at frame 94. The release moves from frame 120 to 126. Head turns, blinks and camera keys keep their own timing. The film still ends at frame 143. The final six action frames fall outside the shot. Review the end pose before accepting the edit.

The same operation works without Studio.

```sh
npm run film -- hold repertoire-demo/fox.color.film.json delayed.film.json toast 24 6
npm run film -- inspect delayed.film.json
npm run film -- portable delayed.film.json compatible.film.json
npm run film -- render delayed.film.json delayed-render
```

A shot can declare one `performance` with an ID and explicit baked track IDs. Include both prop translation tracks, its rotation if used, the limb tracks and any dependent channels such as the shadow. The hold needs a key at the anchor frame on each selected track and later motion. The editor replaces an existing hold. Use a duration of zero to remove it. For moving parents, check that all dependent tracks use the same clock.

The cut report lists each project's shots, both boundary frames, sampled channel values and differences. It checks declared gaze, facing, occupancy, ownership and visibility cues. These declarations are author input. Inspect the rendered cut for visual continuity. Portable export copies the project for independently timed shots and removes the performance metadata. Keep the linked film for further authoring.

## Agent tools

The project MCP server exposes `motion.learn` and `motion.retarget` for Studio projects or a selected film asset. Use an unbaked rest project for both. `film.inspect` reports cuts and dependencies. `film.hold` returns a separate film. These operations leave the stored revision unchanged. See [the project guide](VECTORCRAFT.md) for the server setup.
