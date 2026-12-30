# Direct a pause before the line

Start with the action the audience can see. A character on a departing train lifts a hand too late. Her friend can reconsider her own choice or see what the silence has cost the other person. Both might say “We could go back.” Use the moment before the words to separate those thoughts.

## Try it in silence

1. Choose two observable outcomes. For example, Oru starts to offer help and then stops. In the other take she stays with Ama until she can speak.
2. Hold the camera, light, task, other actor and wrist path fixed. Change what the eyes follow. Move the head after the eyes. Let a breath affect the ribs. Decide if the fingers will close or relax.
3. Play each take at speed without a title or voice. Keep enough of the event that caused the reaction. Ask what the actor does next. A plot guess can be useful even when a viewer gives no emotion label.
4. If the readings blend, change the order and duration of the looks. In this study a sustained look and a head shake read more clearly than a small brow change. If the viewer only identifies one reaction, report that limit.

## Check the construction

- Check both eyes against the same point on the set. A chin dropping under a fixed high gaze can look like an eye roll. Aim at the cuff or collar before returning to the face. Keep the bridge in front of the far eye and check the iris through each lens.
- Open the mouth around the dental arches. The upper teeth stay with the skull. For a vowel, release the jaw hinge early enough for a dark gap. On B, P or M, check the shared seam between the lips. Keep even a one-frame closure. Check the profile in line art and the final color pass.
- Keep the hand grip, heel and toe marks and collision checks active on a close shot. Sweep both actors between exposures. If a fingertip enters a coat, follow the shoulder to the wrist. Lowering the elbow can give more clearance than pulling the hand sideways. Recheck the full arc.
- During a breath let the face return to the actor’s expression. An automatic aligner may mark breath noise as words. Listen for the actual consonants. A second speaker can act during the first speaker’s line.

## Use the engine

Run these examples from the SVG Agent root. Choose a new output folder each time.

~~~sh
node --import tsx cli.ts construct farewell silent --frame 99 --direction doubt --out First
node --import tsx cli.ts construct farewell silent --frame 99 --direction concern --out Second
node --import tsx cli.ts construct farewell film --frame 612 --pass lines --out Closed
node --import tsx cli.ts construct farewell film --frame 616 --out Vowel
node --import tsx cli.ts construct farewell film --frame 750 --through 780 --check --json
~~~

The silent range 1–150 maps to film frames 421–570. Film frames start at one. A local mouth cue starts at zero. At 30 fps and 48 kHz, a frame holds 1,600 samples. Place each new line after the previous recording and the directed pause. Check partial final frames and the caption boundaries.

Use `examples/life/farewell/README.md` in the checkout for the edit and `docs/COMPACT-TAKES.md` for the storage commands. `storage source` exports the timing sheet and the separate dry takes. `storage shot` draws only the selected exposures with the matching stereo mix. Keep the original compact film when making a new cut.
