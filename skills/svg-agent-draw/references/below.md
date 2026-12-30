# Retime an answer across two cuts

In *The Bird Below*, Ama hears a pair of taps and strikes the glass with a clock key. The next cut shows the source of the answer. The decision, the contact and the response belong to the same action.

## Separate the clocks

**Film time** sets the camera, wheels, wind and cuts. **Action time** samples the performance. Keep the scene moving while Ama waits. Give the hand enough room before and after the change. At both ends of the edit, return to the same pose.

Use the first frame of each event in `examples/life/below/chapter.json`. The film uses one-based inclusive frames. The internal edit intervals start at zero and exclude the end. When moving a cue, include the interval that it leaves. Check both sides of each cut. A good test also restores the original timing.

| What to watch | Original | Six frames later |
| --- | ---: | ---: |
| First two sounds from below | 581 and 606 | 581 and 606 |
| Ama starts to answer | 731 | 737 |
| Cut to the grip | 781 | 781 |
| Key touches glass | 790 and 815 | 796 and 821 |
| Cut to the bird | 833 | 833 |
| The bird chirps | 852 | 858 |

## Test the grip

Run these commands from the engine root. Use a new folder for each drawing.

~~~sh
node --import tsx cli.ts construct below film --frame 796 --answer-delay 6 --pass lines --layers Front --out Grip
node --import tsx cli.ts construct below film --source Grip/source.json --pass color --layers Front,Crystal --out Tap
node --import tsx cli.ts construct below film --frame 780 --through 834 --answer-delay 6 --check --json
~~~

Look for contact at the thumb, index and middle fingers on the bow of the key. In a close shot, the tip must reach the same spot on both strikes. Check the gap at the tip in space. A screen overlap on its own cannot prove contact. An early glint can make the key look soft. Test the recoil and the moment just before the next hit.

## Compare the result

Use a matching compact project. A project that already has `late` needs a different new name. Inspect the plan before you save an edit. Check any painted exposures that the plan flags. Keep an artist’s version separate if the two changes conflict.

~~~sh
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6 --plan
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6
node --expose-gc --import tsx examples/life/below/preview.mts Window/Take.sqlite main Quick 721 900 1920
node --expose-gc --import tsx examples/life/below/preview.mts Window/Take.sqlite late Wait 721 900 1920
~~~

Play the clips once without sound. Watch the eyes, the tip and the little bird. Then listen without the picture. The metal strike and glass response should move together. The train should keep moving. Verify each caption against the selected sound. Keep the same start and end frames for both OpenToonz exports. The reconstruction commands and take format are in `examples/life/below/README.md`.
