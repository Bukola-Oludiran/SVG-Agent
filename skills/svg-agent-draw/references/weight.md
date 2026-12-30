# Hands that take weight

Use this exercise for a handoff or a grip on a rigid prop. The supplied solver fits Oru’s right glove to the flat sides of a ring and Ama’s left hand to a round shaft. Transfer the construction method to other props. Measure new contact surfaces and fit new grips when the shape, scale or cast changes.

## Block the action

1. Give the prop one local coordinate system. Put the axis through the shaft. Mark the ring, the smooth section, the raised teeth and the estimated balance point. Keep this coordinate system through camera cuts.
2. Give each hand a different job. Oppose the gloved thumb and index finger across the ring. Tip the receiving palm under the shaft. Leave space for the teeth beyond the thumb.
3. Place the wrist, the heel of the palm and the knuckle arc. Draw the wedge at the thumb base. Draw all three links of each finger, including the part behind the shaft. Turn the nail planes with the tips.
4. Solve the grip on the outer skin. A joint can stay clear while the pad passes through the metal. For a round shaft, measure the radial gap. For a flat grip, measure both opposing planes and check the rim.
5. Advance the shoulder with the reach. Set an elbow direction that continues the palm through the wrist. Keep the arm lengths. If a wrist cannot reach, move the chest, the offer or the shoulder.
6. Check the palm side and the view from above. Keep each fingertip legible. Check which surface casts each small shadow. Show a break between the key and the glove after release.

## Animate the transfer

Use one prop transform. Work in head heights and degrees. The animated share is a fraction of the supported weight. At 0 the giver holds all of it. At 1 the receiver does.

| Exposure | Action | What to check |
| --- | --- | --- |
| 46 | Offer | The ring moves with Oru’s pinch. Ama opens her fingers. |
| 82 | Touch | The shaft meets the palm without a jump. Oru still supports it. |
| 92 to 111 | Close | Little, ring, index and middle fingers settle in succession. The thumb closes last. |
| 128 to 150 | Hesitate | Ama takes 44% and yields to 27%. The contacts stay in place while both actors look up. |
| 170 | Support | Ama carries 100% while Oru still touches the ring. |
| 171 to 188 | Release | Oru opens her hand. Ama’s wrist gives and recovers. The teeth clear the thumb. |
| 227 | Lift | The ring hangs beyond the supporting wrist. The retreating glove relaxes. |

A resting hand can touch an object before it carries any weight. Set each contact once in prop coordinates. Change the size and flattening of the contact patch with pressure. Keep the supported pad in place. Free fingers relax at different times. Move both hands and the key around the same pivot during the wrist response.

Use the horizontal distance to the balance point to judge the turning effect. Recheck the direction when the support changes hands. Here the brass ring pulls down once the shaft carries the weight. The engine estimates the center from solid volumes. It counts overlapping components separately. The response uses an authored load curve and a damped spring. These controls guide the drawing. They do not measure force in newtons.

## Run the study

Run these from the drawing skill directory. Each output directory must be new.

```sh
./draw.sh construct handoff key --frame 82 --shot hands --out palm
./draw.sh construct handoff key --frame 142 --shot wide --quality detailed --out exchange
./draw.sh construct handoff key --frame 168 --shot hands --pass structure --azimuth 164 --elevation 31 --out reverse
./draw.sh construct handoff key --frame 168 --shot hands --plain --out loaded
./draw.sh construct handoff key --source loaded/source.json --share 0 --out light
./draw.sh construct handoff key --frame 170 --check --json
```

Compare `light` and `loaded`. The prop pose stays fixed in this test. Look for the change in the glove, free fingers and supporting pads. To change the amount of wrist give over time, adjust `weightTrack` in `examples/life/key/score.mts` and rebuild the track.

Open `contacts.json`. Check contact count, gap, drift, reach and intersections. Use `examples/life/key/check.mts` in the checkout to check all exposures and half exposures. Test a deliberately misplaced grip. Confirm the check catches a crossing. Inspect the camera views as well. The tests sample specific surfaces and times. They cannot judge the clarity of a silhouette, the timing of a thought or every possible collision.
