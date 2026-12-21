# Turn the whole body

Use this method when the pelvis changes its facing with the torso. For a twist with planted legs, specify how far the ribs can rotate relative to the hips. For a travelling turn, chart the changes of support. During a jump, carry the turning axis along the flight path.

## Block the turn

1. Draw the line of action through the main mass and the support. Mark the pivot in stage space. A raised heel can turn around the ball of the foot.
2. Chart the transfer of weight. For a step, lift the moving foot before it travels. Land it before the other foot leaves the floor. Set a separate flight interval if both feet leave.
3. Turn the pelvis, rib cage and shoulder line around the same axis. Store the full angle through each revolution. An interpolation from 0° to 360° can collapse to a hold if the solver takes the shortest path.
4. Carry both hip sockets, the knee directions and the feet through the turn. Let the supporting foot swivel around its contact. Use depth to solve the knees. Adjust the height of the hips if the leg cannot reach.
5. Add the head lead or delayed gaze. Keep the shoulder seam on the same shoulder. Let loose cloth and hair lag the turn and settle after the stop.

## Construct and project

Use `figurePose` in `src/construction/pose.ts` for joint positions and `footSkeleton` in `src/construction/extremities.ts` for the contact pad. Express the model points and the pad in the same units. For an upright turn with positive Z towards the camera, subtract the pad from a point to get `[x,y,z]`. Rotate that offset to `[x cos θ + z sin θ, y, z cos θ − x sin θ]`. Add the stage contact position. Project each result once through `camera` in `src/construction/space.ts`.

Pass the knee and ankle depths relative to the socket to `solveLimb` in `src/characters/limb.ts`. Compare each model length with the hypotenuse of the orthographic projected length and its depth change. For perspective, check lengths in model space before projection. An apparent short leg in profile can be correct.

## Verify the exposed drawings

- Hide the head, arms and costume. Follow the hip sockets and knees through front, profile, back, opposite profile and front. The near and far sides exchange places. Two forward knees under a turning chest indicate a twist.
- Track the support relative to the stage or moving platform. Check the heel, toe and floor at the push, the landing and the next step. A camera move can displace the contact on screen.
- Check both sides of every overlap change. Preserve the identity of each limb when the side order reverses. Show the back of an asymmetric costume and hide the far seam where needed.
- For a full revolution, sum the signed changes of the hip axis in the ground plane. Expect one turn in the intended direction. Identical first and last poses alone also describe a hold.
- Play the rendered shot at full speed. Step through the transition into the next pose. Compare the body and its shadow if both are in the shot.

For related checks, run `scripts/animate.sh systems plant`, `systems joint` and `systems turn` with the same wrapper. They cover support, limb length and visibility.
