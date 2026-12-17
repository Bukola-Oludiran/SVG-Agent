# Ring Twice • Image-guided key poses

This 22-second test uses the M105 hotel, shot lengths, 24 fps camera edit and original sound mix.

## Source drawings

Two generated model sheets define the main poses. Each sheet reads across, then down. The frame numbers below refer to the final cut, starting at zero.

| Sheet | Frames | Direction |
| --- | --- | --- |
| keys/acting.png | 21, 75, 214 | Sleep low, open one eye, then glare with both pupils visible. |
| keys/swat.png | 242, 259, 267 | Plant the paw, curl beside the cheek and lead with the fingers. |
| keys/swat.png | 270, 276, 306 | Turn the palm edge toward the dome, let the fingers drop, then settle the cuff. |
| keys/acting.png | 402, 475, 521 | Sleep through the delivery, spring up with both paws open, then force a smile. |

The artist interprets each panel in the established camera and costume. The native drawings differ in proportions, shading and facial details. The generated drawings guide the action. They are never embedded in the animated SVG. The background, prop inserts and tentacle use the original stage and timed tracks.

## Motion

- In poses.mjs, rest, fist, reach, edge and flop follow the swat sheet. Tuck and roll are extra drawings for the finger turns. Shock follows the last row of the acting sheet.
- SVG-Agent's contourSpan interpolates a closed outline with 22 matching points and three open creases. The thumb has a separate drawing for the fist. An extra key at 273 preserves volume through the fast wrist turn. The route function uses monotone tangents and SVG-Agent spacing to position the wrist and elbow. The far sleeve sits behind the jacket.
- Stage compiles individual exposures and the original camera, light, prop, ear, head and hat tracks. The near paw opens one frame after the far paw. The eyes use interpolated lid positions with masked pupils. The mouth uses discrete drawings.
- The original and revised directories are two timing and paint variants of this new animation. The revised cut delays the giant strike by four frames and uses teal paint. The standalone comparison uses the previous M105 final cut for the left side.

## Reproduce the study

From examples/ring-twice with SVG_AGENT_DIR set to the repository root, run the following commands.

```sh
OUT=$(mktemp -d)
python3 score.py
node --import tsx build.mjs "$OUT/films" guided
node --import tsx verify.mjs "$OUT/films" guided
node --import tsx guided/check-poses.mjs "$OUT/films"
```

The film passed reverse seeks on all 528 frames. The drawing check measured 65 separate arm drawings in the swat. These checks missed a defect. Independent elbow and wrist tracks took the projected forearm from 106 to 212 drawing units over frames 267–273. The opposite shoulder slipped relative to the torso. Keep this version as a comparison for anatomy tests.
