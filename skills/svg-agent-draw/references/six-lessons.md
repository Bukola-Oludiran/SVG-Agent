# Six drawing lessons

Use these methods on a single editable construction. Keep the user's character, action and view. Reopen a drawing from its `plan.json`. The `--perform` argument is a JSON object. Use only the controls you need.

Run `draw.sh` from the directory of this skill. Each `draw` command needs its own new output folder. Inspect `thumb.png`, then `out.png` at the delivery size. Read `report.json` for checks. Retain `plan.json`, `out.svg` and `source.xml`.

```sh
./draw.sh construct schema performance
./draw.sh construct schema finish
./draw.sh construct draw oru-ready --perform '{"action":{"beat":"bound","lead":"left"},"acting":{"emotion":"alarm"},"finish":{"mode":"line"}}' --out reach
```

In the illustration agent, give `drawing_method` a JSON string in `performance`. Use `measure` to inspect the proposal. Use `prepare` to get the editable source. Check `performance.operations`, `performance.view`, `performance.refit` and `performance.checks` in the report. Select a single `actor` by item ID when more than one figure is present. Left and right refer to the actor.

## 1. Draw the action

1. Decide where the force starts. Show the foot that bears weight or leave both feet free in a jump.
2. Carry one sweep through the leading joint, ribs, pelvis and trailing foot.
3. Turn the masses separately. Keep the shoulder socket attached to the shoulder blade. Let the ribs overlap the pelvis on the compressed side.
4. Check the far arm against the face and the back leg against the front leg. Test at thumbnail size.

Use `action.beat` with `sprint`, `bound`, `recoil`, `akimbo` or `point`. Adjust `lead` and `strength` from 0 to 1. For a run, build the trouser bridge across the pelvis. Keep the waistband in a continuous turn. Give the boot an independent opening, shaft, heel, toe box and sole. Check the space at the cuff and the hinge over the instep.

## 2. Check foreshortening

Run `./draw.sh study NEW_FOLDER plan.json` on the actual pose. Follow the [drawing practice](practice.md) to separate the effect of orientation from the change of scale with depth.

Choose `depth.focus` from `palm`, `fist`, `sole`, `knee` or `head`. Measure the two end faces of a limb. Check how much the axis shortens and which edges overlap. Keep the far eye and other limbs readable. Preserve the bone lengths. Change the camera or the pose to recover a hidden limb.

```sh
./draw.sh construct draw oru-ready --perform '{"depth":{"focus":"sole","force":0.91},"finish":{"mode":"both"}}' --out boot
```

Use `depth.pose` set to `keep` if the pose already exists or you supply `action`. The default `advance` creates a pose. Use a free figure. Inspect props at the crop. If the whole figure seems skewed, use `construct diagnose` and compare a longer lens at the same target.

## 3. Draw the thought

Start with a verb and a direction of attention. Turn the head before judging the expression. Check both eyelids on the spheres, the moving brows and the corners of the mouth on the dental arch. Use the actor's jaw and ear connection. Read the face in profile and at three quarters. Keep the mouth opening between the two arches.

Use `acting.emotion` with `anger`, `protest`, `worry`, `question`, `smile`, `alarm`, `hush` or `wry`. Choose a leading side for an uneven expression. Vary `strength`. Check the difference against a neutral drawing in the same view. `oru-worry` is a worked example.

## 4. Give the character a life

Choose an occupation, habit and task. Ask what the character carries and how the work changes the way they stand. Establish two or three distinctive proportions at rest. Avoid using size, age or sex as a shortcut for character or morality. Keep a recognizable silhouette when the tool, hair and outfit are absent.

Use `design.shape` for the head (`square`, `long`, `pear`, `taper`) and `design.frame` for the build (`athletic`, `lean`, `compact`, `broad`). Choose the anatomical starting `template` independently (`neutral`, `female` or `male`). Use `outline.shape` for the whole torso and its support (`pear`, `column` or `wedge`). Use `accent.accent` with `angular` or `mature` for a small change to the brow, lid and jaw. Work from a saved base when you compare variations.

- **Ama repairs the clockworks.** Let the torso widen from the lower ribs to the low belly and hip. Carry that weight on full thighs, substantial calves and well-spaced feet. Keep the apron outside the belly. Turn the base construction and the dressed figure together.
- **Sena guards the gate.** Use the visor, stance and strong upper mass. Check the visible eye in the shadow of the cap.
- **Miro tunes bells.** Use a long, lean outline and a precise hand. Let the fork and earphones explain the job.

Try `ama`, `sena` and `miro`. The engine can refit their standard outfits after a change of build or pose. Inspect cuffs, hem and belt. Custom edits to the same field take precedence. Check any preserved edits listed in the report.

## 5. Stage the exchange

Choose a single event. Place the centers of interest in the same perspective. Make the line of sight, gesture and silhouette lead to the same place. For a hand that has yet to take a key, leave a small visible gap. After contact, check where the fingers wrap around the key.

```sh
./draw.sh construct draw ama-key --perform '{"actor":"ama","scene":{"partner":"pip","lead":"left","framing":"close"},"finish":{"mode":"both"}}' --out key
```

Use `scene.interaction` set to `open`, `touch` or `rank`. The camera can preserve an existing touch. Set the actual grip in the model. Inspect the selected view and alternatives. Use `scene.pick` for an alternative from the same shot list. Choose `whole` or `close` in `framing`. Use a single camera choice. Both `depth` and `scene` set their own framing.

## 6. Use line weight and shadow

Draw three kinds of line. Turn the nib at the outside edge. Let an overlap carry weight across a break. Ease pressure on an interior fold, hair strand or seam. Preserve deliberate eye and mouth accents. Check if each crease still has room on a small hand. `handLines` set to `scale` keeps the outer fingers and eases tiny details. Use `full` for all marks.

1. Make the drawing work in `line`. Keep the contours intact in bright areas.
2. Show `form`. Find the turn on the cheek, shoulder and lower leg.
3. Show `cast`. Follow a single ray from the visor to the forehead, from the chin to the neck and from a cuff to the hand.
4. Show `both`. Join the dark shapes. Check that eye whites and teeth stay legible.
5. Turn the light. A form shadow follows the turn of the surface. A cast shadow follows its blocking object across the receiving surface.

```sh
./draw.sh construct draw sixth-bell --out bell
./draw.sh construct draw oru-worry --perform '{"finish":{"key":[-0.68,0.98,0.916]}}' --step shadow --out face
```

Give `finish.key` as a vector toward the light. Positive components point right, up and toward the viewer. Use `"world"` to follow the scene light. Adjust pen size with `weight`. Adjust shadow strength with `amount`. `floor` set to `"auto"` finds the lowest surface. Use an explicit world height for a known floor. Use `--step shadow` to isolate the masses and `--step contour` to check the edges. The default finish has no hatching.

For a small panel, check the edge of the shadow under the visor or glasses. If you lose it, keep the pen and form tones fixed. Use `strongCast` as the recipe in the engine or supply the following JSON. This is an optional artist adjustment. It changes the cast shadow and any enabled floor shadow. The ordinary strength slider changes all tones.

```sh
./draw.sh construct draw ama-key --perform '{"finish":{"mode":"both","recipe":{"turn":"round","plane":"deep","cast":"dark"}}}' --out print
```

Use `finish.touch` set to `trained` for the second pressure pass. The nib changes its angle through an overlap. Pressure rises and falls twice around a complete loop. Each visible half gets a long swell. Choose `off` to compare the first pressure pass. Try `light` if long seams or hair marks compete with the face. This last adjustment is manual. Keep deliberately drawn eyelids and lips intact.

```sh
./draw.sh construct learn 'Pepper & Carrot line weights and shadows'
./draw.sh construct draw sena --perform '{"finish":{"mode":"line","touch":"light"}}' --out seams
```

The line and shadow targets come from separate ink and character paint layers in David Revoy's [The Potion Contest](https://www.peppercarrot.com/en/webcomic/ep06_The-Potion-Contest.html), *Pepper & Carrot*, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We measured relative widths and local contrast. We checked the second pressure pass on a different set of views with [episode 5](https://www.peppercarrot.com/en/webcomic/ep05_Special-holiday-episode.html). A colour change is a guide to a possible overlap. Check the actual planes and occlusion in the drawing. The numbers cannot judge appeal. The experiment and replay instructions are in `examples/construction/performance/README.md` in SVG Agent.
