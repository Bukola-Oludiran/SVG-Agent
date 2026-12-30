# Acting through a cut

Use this procedure when one performer responds to an event that the camera also sees. In *On the Sixth Stroke*, a clockwork bird leaves a perch, lands on Oru's glove and bows. Ama holds the key. The example uses head heights for distance, degrees for rotation and one-based frames at 30 fps.

## Set the performance

1. Mark the audible events in the set. Fix the trigger, release, first contact and end of the load transfer before changing a reaction. Here the clock strikes at 24, 90, 156, 222, 288 and 354. The peg releases at 193.
2. Block a different decision for each performer. Ama moves her eyes to the bird, steps away, checks Oru and relaxes. Oru first ducks, then offers her glove. The bird needs room to approach. Check the negative space above each silhouette and between the beak and the face.
3. Aim each head from the rib cage through the fitted neck. Use one target in set space for the two eye spheres. Let the eyes find it before the chin arrives. Project the target through each camera. Give the characters different blink times. Vary the height of the inner brows and the corner of the mouth. Check the bridge, far eye and inside of the mouth in a close shot.
4. Check support in the final geometry. Put two separate points on the palm triangles. Follow each point through the wrist motion. The leg starts at the toe when the bird is on the glove. Fold the leg from the hip when the bird takes off. Refit the marks and align the new feet for another visitor.
5. Separate landing and compression. The downstroke carries through contact at 354. Oru gives way until 360, overshoots at 369 and settles by 388. Do not introduce any free motion between the feet and the glove after contact. Check the fingers against the beak and the sight line. Keep the key in Ama's right hand throughout.
6. Give the other actor time to notice the change. Hold eye contact before the response. Let the shoulders, hands and jewelry settle on different frames. Check the performance with sound, at half speed and with the in-between drawings held.

## Rehearse a revision

Use the following commands from the draw skill folder. Each output folder must be new.

~~~sh
./draw.sh construct response clock --frame 354 --check --json
./draw.sh construct response clock --frame 354 --layers Ama,Oru,Hourbird --pass lines --out Contact
./draw.sh construct response clock --frame 175 --hold 9 --out Late
./draw.sh construct response clock --frame 360 --take alternate --width 3840 --out Landing
./draw.sh construct response clock --source Landing/source.json --energy 0.7 --out Soft
~~~

Separate the actor's time from the sound and camera clocks. Use `reactionTiming` to move a beat between protected frames. Keep the offset constant through the beat and monotone at the joins. Put a camera key at the start of each cut. Do not interpolate through a cut.

- `--hold -6..13` changes Oru's reaction at 150–215, across the cut at 175. Positive values delay her. Check the boundary frames 149 and 216.
- `--orbit -18..18` and `--height -6..10` move the view at 312–389. Both values are angular offsets. Confirm that the set points and load marks stay fixed. Check both actors for clipping at the limits.
- `--energy 0.4..1.15` changes the amount of wrist movement at 355–387. This is an acting control. The contact frame and the sound stay fixed.
- Use `--take path/to/Take.json` for a saved change. Use `--source path/to/source.json` for one drawing with its frame, print settings and levels. The default is detailed color. Use `--check` to inspect the pose without drawing.

For a new action, define fresh cues and contact marks. These timing windows and key contacts belong to this particular performance. The reusable tools are in `src/construction/response/`. Run the example checks in `examples/life/answer/check.mts` to compare both takes. Use the directions in the example README to make an independent OpenToonz copy. Preserve edits on the exposure sheet, confirm unchanged picture and sound, and stop if a drawing has conflicting edits.
