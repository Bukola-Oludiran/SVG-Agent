# Running through a moving shot

Use this method for a chase, a leap, a stair or a camera that turns around a moving pair. See `examples/life/passage` for the Oru and Ama film. All lengths use the actor construction unit, one head. The world axes give height to Y. The forward direction follows the course tangent.

## Set the route before the cameras

1. Give each actor a list of prints. Specify time, side, distance, lane and surface height for every strike. Alternate feet. Leave two spare prints before and after the action.
2. Draw a path with `bend(radius, heading)`. Use an infinite radius for a straight. Add the lane offset in the local cross section of the path.
3. Build each run with `stride`. Use the appropriate stance fraction, compression, stride length, hip sway and heel recovery. Check the actor's proportions in a clean silhouette.
4. Time the actors separately. Look for a change in the distance between them. Give one of them the decision. Let the other watch and choose when to follow.
5. Mark the obstacle and the first safe foothold in the set. Use those same marks for the artwork and the moving surface.
6. For a long jump, put the apex lift on the last bearing print before the gap. Finish the toe roll before the free flight. Let the rear leg fold under the moving hip. Open the leading leg before the heel takes weight.
7. Use one increasing time map for both actors and the set. Convert every physical event back to an exposure for foley. A slow passage must preserve the order of strikes and releases.

## Draw the weight

The sole is rigid between its bearing edges. Use `rock` and `shoe` for the heel, full sole and toe phases. Keep the bearing edge on its original floor mark as the pelvis advances. Check the two ends separately on a flat foot. Leave both boots clear during a leap.

Fit the pelvis to the two ankle targets. Preserve the rib cage, neck seat and jaw. Turn the ribs against the pelvis. Derive the free wrist and elbow from the shoulder swing. Give a hand that carries a prop its own constraint. Check finger pressure and the printed metal at every exposure. Give the sleeve, cuff, apron and tails time to follow their anchors.

Use `tracking` to aim the lens at a set mark. Use `plate.fit` on the actual body vertices before the depth pass. The sole must project to the same pixel as its set mark. Taper the perspective correction below the rib cage. Draw the head from its local camera angle. The skull and near eye must retain their shapes through a turn.

For a trace, project the earlier positions with the current camera. A line that joins the old screen positions includes camera travel. Use the actual contact point for the filled marker. Use the ankle for the recovery arc.

## Run the checks

From the drawing skill directory, inspect the first heel contact.

```sh
./draw.sh construct travel kingfisher --frame 419 --check --json
```

Draw the midair pose in detailed color from the higher camera. Use an unused output directory.

```sh
./draw.sh construct travel kingfisher --frame 409 --take alternate --quality detailed --out Crossing
```

Isolate the two silhouettes.

```sh
./draw.sh construct travel kingfisher --frame 409 --pass silhouette --layers Oru,Ama --out Silhouettes
```

Inspect these exposures in the film.

| Frames | Check |
| --- | --- |
| 21, 26, 27 | Two claws press into the palm and release together. The wrist follows the elbow. |
| 151–208 | Watch the different footfalls. Keep the ankle inside a solid boot. |
| 220–222 | Only the middle beak position touches the canal. |
| 372, 401 | The last toes leave the paving at separate times. |
| 409 | Both figures clear the gap. Keep the key in Ama’s right hand. |
| 419, 433 | Oru’s right heel lands first. Ama’s left heel follows. |
| 585–667 | They look up and then at one another. Watch the eyes behind the glasses. |
| 668–750 | Keep the guide bird legible as the destination grows in view. |

Check the first and last frame of each cut at output size. Check the color image and the isolated levels. Back a painted field with an opaque color before two rotated gradients meet. Inspect the alpha channel on the background. Decode the final movie. Test seeking to the last frame. Render the saved OpenToonz scene and compare its drawings with an independent composite.
