# Sena and the station

Use this study to carry one character through a turn, a handoff and a landing. Keep the acting, the camera and the drawing pass separate.

## Cast the captain

1. Use `src/construction/life/sena.json` for Sena. Her default build is `tall`. The other builds are `oru`, `ama` and `compact`. A build supplies pose measurements. The character supplies her head, hand scale, uniform, colours and movement limits. A saved pose keeps its measurements.
2. Compare her silhouette with `examples/construction/workshop/sena.json`. Check the slopes of the cap, the point of the visor, the ear and chin, and the clear space inside each earring. The moving head has a closed cap crown and a slightly fuller jaw hinge to smooth the turning cheek shadow.
3. Turn the head with the neck. Solve the eyes and nose bridge from the new angle. Keep the small far corner behind the bridge when it turns away. Check the cast shadow under the visor with her eyes open.
4. Let each shoulder board follow the shoulder. Bind the buttons to the coat front. The sleeve can cross the buttons without carrying them. Swing each drop from its own lobe.
5. Turn on planted feet in a fixed camera. Lead with the eyes, head and upper chest. Move the weight onto one leg before the other foot leaves the floor. Inspect both profiles, the back, the coat tails, the boot heels and the final settle.

From the SVG Agent checkout, use a new folder for each drawing. Frame numbers start at 1.

```sh
node --import tsx cli.ts construct life sena --body tall --pass color --quality detailed --out Captain
node --import tsx cli.ts construct station turn --frame 42 --pass lines --out TurnLines
node --import tsx cli.ts construct station turn --frame 42 --pass color --out TurnColor
node --import tsx cli.ts construct station turn --frame 81 --pass silhouette --out TurnBack
```

## Give her a reason to move

Sena checks the gate first. Her gaze reaches the key before her hand does. Give the approach four short steps. Put her left hand under the shaft and keep her right hand free. Let that hand catch the late passenger. Use the same performance in long shots and close shots.

| Film frames | Check |
| --- | --- |
| 1–17 | Keep the last pose of *The Return Trip* through the cut. Oru and Ama part their hands. |
| 121–205 | Read the visor shadow, the change in gaze, the shoulder boards and the first three footfalls. |
| 206–239 | Settle the last step. Fit the palm and five fingers to the shaft. Keep Oru's three pads on the bow. |
| 240–249 | Shift the load to Sena. Each hand carries half at 244. The shaft carries the full load at 249. |
| 250–273 | Open Oru's fingers. Clear the bow before the arm withdraws. Check the thumb at the base of the ring. |
| 603–653 | Put Pip's two feet on the moving glove at 621. Settle the weight by 623. Bend the arm and knees with the impact. |
| 654–780 | Keep the feet on the glove as it lifts. Look at Pip before the last light comes on. |
| 781–843 | Check the new marks in the carriage. Keep the key and the perch in their respective hands. |

The turn has 180 frames. The exchange has 306 frames and shares the film clock. Both accept `lines`, `flat`, `color` and `silhouette`. The 1,110-frame film uses detailed color. Sound and the native scene use the film clock at 30 fps.

```sh
node --import tsx cli.ts construct station exchange --frame 244 --pass lines --out GripLines
node --import tsx cli.ts construct station film --frame 244 --width 3840 --out Grip
node --import tsx cli.ts construct station film --frame 621 --check --json
node --import tsx cli.ts construct station film --frame 669 --out Perch
node --import tsx cli.ts construct station film --frame 669 --layers Front,Pip --out OnGlove
```

Check `contacts.json` and the picture. Check which actor occupies each level before you isolate it. The front actor can change. `--check` solves a single exposure. Test intervals with the full audit in `examples/life/station/README.md`. Inspect motion at speed as well.

## Render a pickup

Use `Take.json` from the film drawing. Keep the movie outside the catalog. Restore the frames needed for the next edit. The 4K movie and HD cels use separate raster sizes.

```sh
node --import tsx cli.ts storage produce --scene station --take Grip/Take.json --out Pickup \
  --first 239 --last 249 --jobs 1 --effects --verify-all
node --import tsx cli.ts storage restore Pickup/Take.sqlite --name main --frames 244 \
  --levels Rear,Front --out Hands --jobs 1
```

In a skill folder, use `svg-agent-draw/draw.sh construct` for drawings and `svg-agent-animate/scripts/animate.sh storage` for the catalog. See `docs/COMPACT-TAKES.md` in the checkout for recovery and revision commands.
