# Movement under load

Use these steps for a figure who gets up, moves with a prop and operates a mechanism. The First Tick uses Ama and the same clock key that Oru passed to her. The key, ward, shelf, stool, garment and hand poses are specific to this scene. Refit them if you change the character or the equipment.

## Decide which surface carries each load

1. Mark the seat, ledge and floor in the set. Give each boot two pivots, one at the heel and one beneath the forefoot. Set the standing height from the sole and ankle. Keep the thickness of the sole when the heel lifts.
2. Move the chest over the boots before the hips rise. Let the large mass of the pelvis lag behind the chest. Unload the seat as the weight moves forward. Keep the rib cage and pelvis distinct. Retain Ama’s fuller lower torso in the side and rear views.
3. Shift the pelvis over the supporting boot. Roll the other boot over its toe. Lift it clear, swing it through and land it on the heel. Keep the supporting pivot fixed in the set until it lifts. An airborne foot carries zero load. Solve both knees from the ankles and hips. Check the pole of each knee near full extension.
4. Place the new hand on the bow of the key before the old hand stops supporting the shaft. Keep the three working pads in key coordinates. Open the free hand on the way to the ledge. Fix its contact points in set coordinates. The two contact frames must now move independently.
5. Align the bit with the channel. Check the axis, roll, depth and clearance of the last tooth at the mouth of the slot. Slide along the axis. The socket takes the weight. The wrist can still apply torque. Do not turn before the bit clears the front plate.
6. Draw each stroke in two parts. Advance the key and drum together. Return the key while the ratchet holds the drum. Drive the follower and the sound cue from the same tooth crossings. Let the wrist slow as resistance increases. Transfer some pressure to the supporting palm and follow with the shoulder and ribs.
7. Release the spring latch. Reset the input angle before pulling the bit back through the slot. Take the weight with the right hand again. Use the eyes and chest to show the response.

## Inspect one action from several cameras

| Exposure at 30 fps | Examine |
| --- | --- |
| 25 and 36 | The right fingers close while the left hand still supports the shaft. |
| 45, 55, 69 and 82 | Check the seat, the knees, the full waist and the trailing coat hem. |
| 104, 109, 125 and 137 | Look for a planted supporting boot and a separate swinging boot. |
| 179, 205 and 223 | Plant the left hand, align the bit and transfer the weight to the socket. |
| 240, 260 and 277 | Follow the moving input and the first six teeth through a reset. |
| 305 and 353 | The second and third strokes end at 12 and 18 teeth. |
| 383, 399 and 439 | The minute hand reaches twelve. The key leaves the slot. Ama looks up. |

Use the commands below in the drawing skill folder. Choose a new output directory for each drawing.

```sh
./draw.sh construct winding clock --frame 104 --shot study --azimuth -3 --elevation 5 --out Step
./draw.sh construct winding clock --frame 125 --shot study --azimuth 34 --pass structure --out Stance
./draw.sh construct winding clock --frame 240 --shot grip --azimuth 166 --elevation 18 --out Thumb
./draw.sh construct winding clock --frame 334 --quality detailed --width 3840 --out Wind
./draw.sh construct winding clock --frame 334 --check --json
./draw.sh construct winding clock --source Wind/source.json --resistance 0.6 --shot hands --out Lighter
```

Use `film` for the cut, `wide` for the room and `hands` for the lock between frames 190 and 404. Use `study` or `grip` for free camera angles. These views omit the clock and show the whole key, including the part inside the barrel. All views use the same pose at a given time.

Use the detailed color view to check the line weights, shared shadows, rim of the glasses, coat volume and overlap of the fingers. Turn the camera to inspect the hidden thumb. Look at the waist, seat, knees and soles in profile and three-quarter view. Check the actual ink as well as the construction.

## Limits and reuse

The shares of support and the resistance are animation controls. They do not give physical force readings. The resistance override changes hand pressure, bracing, hip position, rib tilt and facial effort. The key stays on axis and the clock timing stays fixed. For new choreography, edit `examples/life/wind/score.mts` and inspect the full range with `check.mts --deep --samples 2`. Review the first failure before adjusting the pose. A contact check covers the specified surfaces. Check cloth, hair and other objects by eye as well.
