# Carry a line through moving light

Use this exercise when an eyelid flickers, a glove merges with a face, or a shadow looks like a new part of the cheek. In *The Shadow Line*, the small lamp crosses Sena’s face, passes behind her visor, then crosses back.

## Keep the pose fixed

1. Draw the same exposure as lines, flat color and full color.
2. Compare the frame numbers, camera, contacts and construction. The `world` value for the same exposure should match across the three passes.
3. Inspect the contour and eyelid before you judge a light boundary. Compare the flat drawing if a patch of shadow looks like a bump. A fault in all three passes usually needs a change to the volume or the pose.
4. Play the complete swing at 30 fps. Also check it at a width of 320 pixels. Look at the near eyelid, jaw, visor rim and glove. Keep the far corner hidden where the nose occludes it.

Run from the SVG Agent root. Use new output folders.

~~~sh
node --import tsx cli.ts construct umbra film --frame 623 --pass lines --out Lines
node --import tsx cli.ts construct umbra film --source Lines/source.json --pass flat --out Flat
node --import tsx cli.ts construct umbra film --source Lines/source.json --pass color --out Color
node --import tsx cli.ts construct umbra film --frame 529 --through 738 --check --json
node --expose-gc --import tsx examples/life/umbra/study.mts Finishes
~~~

For a short check, append `620 625` to the last command. The three clips share the same frame numbers. Inspect `study.json` for the projected cover counts. The script checks registration before it keeps the clips.

## Keep pressure on the original stroke

Define the stroke on the posed surface. Measure distance along the complete curve before you remove hidden sections. Set the pen width as a function of that distance. At a boundary, find where visibility changes. Keep the computed pressure on either side of the break. Only the original ends get their intended taper. Clear the whole mark if the object hides all of it. Sample each exposure independently so a frame drawn out of order still matches the film.

Use the `motion` drawing option to enable this treatment on facial trails and glove creases. Aim the local light at the subject. Leave its own housing out of the light test. Keep the lamp and its housing in the camera test. Inspect the surfaces from both viewpoints.

## Separate contact from cover

A camera can see two objects in the same place while they remain apart in space. Check the lamp against the head, hands and clothing at each pose. Sweep between neighboring poses in each shot. Begin a new interval after a cut.

On the full drawing grid, the lamp hides part of Sena’s face at 552–572 and 683–711. The visor hides part of the lamp at 612–643. Inspect both sides of those boundaries. The quick check uses a smaller grid and can miss a grazing pixel. Compare a blink with the neighboring poses before you flag a lost line.

## Keep a useful edit

Print the full-color take with `storage produce --scene umbra`. The camera name is `shadow`. Isolate `Front` and `Crystal` for work on the cabin. Restore the required range with `storage shot` for OpenToonz. In the signal close-up the moving silhouette is on `Middle`. For the final flight the shadow is on `Shadows` and Pip is on `Flight`.

Check the film after any edit. Good contact does not guarantee a readable line. A matching frame digest shows that you reproduced the drawing. Judge the drawing at playback size.
