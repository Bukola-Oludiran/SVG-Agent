# M83.1 · Hand construction and grip review

An attached hand can keep its position while the drawing gives little sense of grip. Start with the wrist, back of the hand and knuckles. Decide where the thumb supports the object. Draw the outline and changes of finger angle before adding nails, contact shadows or highlights.

## Try the tool

Use a fresh output directory for each command. Run from the SVG-Agent checkout with dependencies installed. The full example uses local Chromium and FFmpeg.

```bash
P=examples/illustration/phase-6/grip
node --import tsx cli.ts illustration grip --guide "$P/guide.json" --out underdrawing
bash "$P/run.sh" meridian-grip
node --import tsx cli.ts illustration grip meridian-grip/art.svg --guide "$P/guide.json" --out check-grip
```

1. Open `underdrawing/index.html`. Switch between Joints and Depth. Use `guide.svg` as a transparent drawing layer. Keep its view box aligned with the crop.
2. Inspect `meridian-grip/before.png` and `after.png`. The index catches the loop. The other fingers reach across the edge at different angles. The thumb passes behind the dial.
3. Open `check-grip/index.html`. Toggle the art and joint overlay. Follow the solid front fingers and dashed thumb. The Depth button rotates only the construction by 58 degrees. It does not generate a second view of the hand artwork.
4. Open `report.json` to check segment lengths, bends, view factors, palm span and wrist width. Check the contact flags against the artwork. Inspect the spaces between fingers, the joint angles and the silhouette at final size.
5. Play `meridian-grip/movie/study.mp4`. Check clearance between the needle and fingers when the needle turns. The hand itself is fixed. A different grip or a release needs new keys or drawings.

## Make an original study

Copy [guide.json](../examples/illustration/phase-6/grip/guide.json). The guides let you work before you have artwork. They never generate the final anatomy. When the art is ready, supply a static SVG with explicit, separate IDs for the object and each digit. Keep decorations and shadows outside those contact layers where possible.

- `crop` is the viewing rectangle in root drawing units, ordered x, y, width, height. Keep all landmarks inside. Choose a crop no wider or taller than three times its other dimension.
- Set `principal` to the camera center on the drawing plane. Set `focal` to the camera distance from that plane. A landmark is [drawing x, drawing y, depth]. Positive depth recedes. X increases to the right and Y increases downward. The tool uses the projection module to recover positions in space from your supplied depths.
- Set the wrist endpoints on the index and little finger sides respectively. The four main knuckles and wrist form a palm outline. `thickness` offsets its second plane along the viewing axis. This gives a volume guide for the current pose. Use the optional `palm.maxWristRatio` to cap wrist width relative to the distance between index and little finger knuckles in the authored 3D guide. Choose a limit for the character. There is no default anatomical cutoff.
- Supply the digits in index, middle, ring, little finger and thumb order. Give each four points from its base through two bends to the pad. On a thumb, use the base of the thumb, its two joints and the pad. Set the pad radius in scene units. The two bend angles are changes of direction in degrees. A view factor near zero indicates a segment pointing toward or away from the camera. A value near one indicates a segment parallel to the picture plane.
- For contact, set the surface depth and the side of the prop. Omit `contact` for a free digit. In this study the front plane of the compass is at 0 and the rear plane at 16. Pad compression is the fraction of an ideal spherical pad that overlaps this plane along the depth axis. This is a drawing aid. It cannot measure force or infer geometry from the image.
- `illustration grip` reports nearly repeated projected finger chains, missing opposition, reversed depth, floating pads and excessive penetration. It checks the alpha of the isolated digit and prop at the authored pad center, plus SVG paint order. It cannot detect interference from a third layer or prove that all the fingers are anatomically plausible. Inspect the whole hand even if the report says `clear`. The CLI exits normally for review findings. Inspect `notes` for automation. Invalid input fails.

## Scope of this revision

The project owner ranked Solar Tide above Meridian and identified the compass grip as a weakness. This new drawing turns the back of the hand toward the viewer. I added a narrow gold band with a teal stone to show the ring finger turning around its axis. The band follows the existing jewelry palette. The contact shadow and five digits are editable in [hand.svg](../examples/illustration/phase-6/grip/hand.svg).

The example verifies the exact M83 input hash before replacing only the hand layers. The compass and cuff keep their original geometry. The revised drawing has its own hash and no inherited M83 rating. The first redraw had a broad wrist. The revised guide narrows the wrist from 124.59 to 75.65 units at an unchanged knuckle span of 93.54. The 0.9 limit applies only to this example. The lower palm tapers into the cuff and the five digit guides are unchanged. Both cuts use the same M83 timing and four-second exposure sheet. A lossless comparison against the recorded M83 run found zero changed pixels outside the rectangle from (735, 445) to (1000, 780) across all 96 frames. The 1600 px still matched outside the scaled rectangle. Human review of the new grip is open.
