# The Return Trip

Use a single performance for the exchange, run, stop and offered hand. Two different actors can perform either part. In this example Oru starts on the river side of the picture. Her right glove takes the key from Ama’s left hand. The reverse camera sees the same hand on the other side of the picture.

## Set the action

1. Put the heel and toe marks on the walk surface. Give each foot a lift, departure, landing and settle time. Set the pelvis, rib cage, shoulder swing and head turn around those marks.
2. Select the giver and receiver. Keep the prop at real scale. On the clock key, put the left palm and five fingers on the shaft. Fit the receiving thumb, index and middle finger to the three bosses on the bow.
3. Start contact before pressure. Increase the new hand’s load as the first hand unloads. Transfer ownership once. Keep the outgoing hand until it opens, then move it off the shaft before it swings.
4. Attach the key to the receiver’s rib cage for the run. Solve back through each wrist, elbow and shoulder. Preserve the thigh and coat volume. Let the free arm counter the step. Check the arm on the inside of the turn.
5. Give an intentional touch a physical location. Face the two hands toward each other. Match the surfaces at one point with a separating plane. Both hands keep their own size. A touch alone carries no load.
6. Set the cameras after the performance. Put the contact at the shared projection pivot. Redraw both figures with the correct depth and cast shadows. Draw the prop once. Use its depth to hide the correct parts of the other hand.
7. Check the whole action at speed. Stop on contact, full load, withdrawal, the first braking heel and the final touch. Examine the torsos and feet in the wide view. Examine each finger and the far eye in the closer view.

## Operate the engine

Run these commands from the SVG Agent checkout. Each drawing needs a new folder. Frame numbers start at 1.

```sh
node --import tsx cli.ts construct return river --frame 125 --width 3840 --out Brake
node --import tsx cli.ts construct return tower --frame 36 --out Grip
node --import tsx cli.ts construct return close --frame 36 --pass silhouette --out Shape
node --import tsx cli.ts construct return river --frame 55 --carrier ama --delay 6 --out Recast
node --import tsx cli.ts construct return tower --owners Recast/owners.json --delay 6 --frame 55 --out Reverse
node --import tsx cli.ts construct return river --frame 51 --through 60 --samples 2 --carrier ama --delay 6 --check --json
```

`--carrier` names the new owner. The shaft clears on frame 63 plus the delay. An edit of 0 to 6 frames changes the release and withdrawal. Full load still arrives on frame 40. A body plan uses zero-based owner keys. The exported `owners.json` uses 0 and 39. Import that record after checking the prop name, owner and socket at the previous cut.

Use `--source` with a saved `source.json` to reproduce one drawing. Use `--take` with `Take.json` to share the cast and timing across cameras. Use `--layers Rear,Front` for the transparent actors. The actor at the front can change. Check the cast record or the OpenToonz project's `extras/Cast.csv`.

## Review only the drawings you need

For the compact workflow, see `docs/COMPACT-TAKES.md` in the checkout. Key the action once. Render one movie per camera. Keep the catalog with them. These commands add a revision to a working copy of the catalog and restore two actor levels to a new folder.

```sh
node --import tsx cli.ts storage retake Working.sqlite --base main --name late --delay 6
node --import tsx cli.ts storage restore Working.sqlite --name late --camera tower --frames 52-60 --levels Rear,Front --out Pickup
```

Start the timing change from a clean procedural take. Save painted cells as an overlay. Check the actor order again after a recast. Use a full restore for an editable OpenToonz scene.

## Verify a change

- Change the actor first. Fit the same key to the new hand. The load total must stay at one. Look for lost pressure, slip at a material point, a surface crossing or a planted foot that moves.
- Delay the release six frames. Compare the feet, head cues, set and lenses with the original. The key path and arms can react to the delay. The performance must agree again by frame 79.
- Inspect gaps on both the hand and the prop. A correct gap alone cannot detect a slip along the metal. Keep an intentionally displaced grip as a failing test.
- Check the release at higher time resolution. Run `node --import tsx examples/life/return/withdraw.mts` to sample the outgoing palm and fingers 32 times per frame around release. Run range checks on the entire action before delivery. A missing test or an unresolved interval needs review. Straight paths between samples can miss a curved crossing.
- Judge the acting separately. Watch once without guides or sound. Check that the viewer can tell who has the key and who chooses to wait.

For another scene, use the functions in `src/construction/performance`. Supply new marks and pose curves. See `examples/life/return/README.md` for the production and test commands. A different prop requires its own grip geometry.
