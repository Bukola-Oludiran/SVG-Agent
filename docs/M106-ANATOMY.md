# M106 • Anatomical motion

Use one articulated chain per arm or leg. Work in a common drawing space before the shot camera. Place the shoulder or hip on the torso. Author the wrist or ankle path, then solve the middle joint. In a planted interval, keep the goal on the support, including its motion. Plan a body shift before the reach. If the chain cannot reach, change the timing, body position or contact. Redraw a view when joints hide each other.

## Solve and inspect

Run these commands from the checkout. The API in `src/characters/limb.ts` also exports `solveLimb` and `inspectLimb`. This example bends a 30 and 40 unit chain toward a goal 50 units away.

```sh
echo '{"rig":{"socket":[0,0],"lengths":[30,40],"bend":-1},"frames":[{"frame":0,"torso":{"pivot":[0,0],"shift":[0,0],"rotation":0},"goal":[50,0]}]}' | node --import tsx scripts/limb.mts solve -
echo '{"rig":{"socket":[0,0],"lengths":[30,40],"bend":-1},"frames":[{"frame":0,"torso":{"pivot":[0,0],"shift":[0,0],"rotation":0},"goal":[50,0],"marks":{"shoulder":[0,0],"elbow":[18,24],"lowerStart":[18,24],"wrist":[50,0],"handSocket":[50,0]}}]}' | node --import tsx scripts/limb.mts check -
```

Use a file path instead of the final dash for a saved plan. Both commands emit JSON. Exit 1 means an unreachable goal or failed inspection. Exit 2 means invalid input.

- Coordinates use positive y down. Rotate the torso in clockwise degrees about its pivot, then apply the shift. Set bend to +1 or -1, and optionally set signed planar flexion limits in degrees. A straight limb has zero flexion.
- Lengths are fixed in model units. Optional depth is the pair of joint and tip z coordinates relative to the shoulder plane. Positive z is farther from the camera. Specify depth from staging and reference views before solving. Keep the depth of a planted wrist fixed. Default depth is zero. Without a camera, projection is orthographic.
- A rig can include `"camera":{"center":[500,600],"focal":2400}`. The pinhole scale at depth z is focal divided by focal plus z. The solver removes each segment's depth component, solves the remaining lengths in the camera plane and projects the result. A collapsed segment needs another view. The model uses supplied depths. It cannot infer anatomy from pixels.
- Read the exported drawing anchors independently. Measure the end of the upper sleeve and the start of the forearm separately. Do the same for the wrist and hand. Pass consecutive frames, including holds, to the inspector. It reports shoulder, elbow and wrist gaps, length changes, bend reversals, joint limits and missed goals. The distance tolerance defaults to 0.5 drawing units. Check actual visible contact with the prop separately.
- Review the silhouette in motion. A mechanically valid joint can still have an awkward crease, occlusion, pace or shape. Draw tapered sections with overlap on the inside of a bend. Let the cuff follow the forearm and turn the hand around the wrist.

## Ring Twice acceptance test

Start at the repository root with the Node dependencies installed. The audio builder uses Python, NumPy and SciPy. SVG-Agent uses local Chromium and FFmpeg for film export.

```sh
set -eu
export SVG_AGENT_DIR="$PWD"
F="$SVG_AGENT_DIR/skills/svg-agent-direct/scripts/film.sh"
OUT=$(mktemp -d)
cd examples/ring-twice
python3 score.py
node --import tsx build.mjs "$OUT/films" anatomy
node --import tsx verify.mjs "$OUT/films" anatomy
node --import tsx check-anatomy.mjs "$OUT/films"
"$F" render "$OUT/films/revised/film.json" "$OUT/movie" --fresh-svg --verify-all
```

The anatomy take shares the twelve pose references, paw drawings, sound and camera edit of the guided take. It adds shoulder motion, a rotating torso, a braced paw and closed sleeve contours. The illustrated weight shift is authored. There is no force simulation. Each arm measures 166 and 174 units. At frames 267, 270 and 273 the projected forearm measures about 151, 164 and 177 units. The earlier take measured 106, 179 and 212. The last projected length can exceed 174 with a pinhole camera.

The checker reads the exposed SVG groups and compares the two sides of each seam. It checks both arms through the revised cut, including the four-frame delay. Inspect the bell contact at 270, the release at 271–276 and both hands at 465–499. The comparison uses the original M105 independent paths as a failure case. Run the guided build without changing its source to reproduce that take.
