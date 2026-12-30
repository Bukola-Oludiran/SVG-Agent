# Two Lights for Goodbye

*A Song for Six · Chapter X*

The express turns away from the whales. Ama lifts a hand too late. Oru starts to speak. Each of the two readings uses the same four words. Let the pause tell you why she says them.

## Direct one performance

Work from the SVG Agent root. Use a new output folder for each command. The film runs for 1,800 exposures at 30 fps. The silent study runs from 1 to 150. Its first exposure is film frame 421. The two settings are `doubt` and `concern`. The film defaults to the latter.

~~~sh
node --import tsx cli.ts construct farewell silent --frame 99 --direction doubt --out Withdraw
node --import tsx cli.ts construct farewell silent --frame 99 --direction concern --out Reach
node --import tsx cli.ts construct farewell film --frame 612 --pass lines --out Contact
node --import tsx cli.ts construct farewell --source Contact/source.json --frame 616 --pass color --out Release
node --import tsx cli.ts construct farewell film --frame 750 --through 780 --check --json
~~~

Inspect `frame.png`, `frame.svg` and `contacts.json`. A frame can pass a contact check and still tell the wrong story. For a new scene, describe what each actor sees and what they choose. Show the pause without dialogue. Ask what the actor will do next. Keep the responses separate from measured checks.

## Follow the construction

| Change | Start here | Check |
| --- | --- | --- |
| Task, wrist, feet and shoulder | `blocking.mts` and `hold.mts` | Six pads stay on the handle. Check the elbow and both people between poses. |
| Silent thought | `pause.mts` and `src/construction/performance/intent.ts` | The eyes lead the turn. The wrist stays on its path as the fingers curl. |
| Spoken close-ups | `offer.mts` and `confession.mts` | The listener has a gaze and breath. Only one face receives speech. |
| Speech | `timing.json` and `src/construction/performance/speech.ts` | On B the lips meet. The lower teeth and chin follow the jaw on the vowel. The upper teeth stay in place. |
| Light | `beams.mts`, `call.mts` and `outlook.mts` | Two tips of the lantern precede two replies in separate lenses. |
| Timing and sound | `chapter.json`, `dialogue.mts`, `foley.py` and `captions.py` | Check each recording at speed, then review the sound and captions on a short export. |

`stage.mts` samples one pose at the requested time. Both camera passes and the film use the same body and head. The contact check covers the posed geometry and motion between consecutive actor exposures. Exterior shots use separate drawings. The check does not grade intent, eye appeal or all possible cloth folds.

## Edit a line

The three isolated mono masters in `voices` use 48 kHz, 16-bit PCM. They are synthetic Sound stock voices recorded for these characters. Both readings of Oru use one voice. The second uses the correct middle words from the first recording. The installed takes include the dialogue edits before panning, reflections and train sounds. The project contains no voice model.

1. Use [compact production](../../../docs/COMPACT-TAKES.md#direct-the-offer) to export a working copy.
2. Open `timing.json` beside the `voices` folder. The `first` field is one-based. Each `cues` entry uses a zero-based local frame. For a drawing-only change, edit those entries. Start with frame zero and keep the frames in order.
3. For a different recording, import its WAV and timing with `importTake` from `src/film/voice.ts`. Replace the WAV and its matching sheet together. Put the returned fields except `wav` in the sheet. Retain the correct source and terms. Check the words and consonants by ear.
4. Check the listening pose against the new duration. Each frame holds 1,600 samples. Round up the last part. The pause is 38 frames. A line must fit its close-up. If its words change, update the caption split and the actor’s response too.
5. Produce a new folder. Verify the new film before replacing any work. Keep the older catalog for comparison.

| Take | Film frames, inclusive | Lip contact |
| --- | --- | --- |
| Oru, doubtful | 586–643 | 623–624 on “back” |
| Oru, selected | 586–631 | 612–613 on “back” |
| Ama after the selected take | 670–770 | 730–731 on “goodbye” |
| Ama after the other take | 682–782 | 742–743 on “goodbye” |

The automatically aligned spans preserve the first estimate. The edited cues drive the drawings. The breath after “I just” belongs to the expression track. The first silent study was hard to read. In the revised scene, a viewer described an idea followed by disappointment in one performance and an idea about to be spoken in the other. The viewer did not explicitly identify concern.

## Repeat the checks

~~~sh
./node_modules/.bin/vitest run test/construction-farewell.test.ts test/construction-farewell-speech.test.ts test/farewell-cli.test.ts test/film-farewell.test.ts --minWorkers=1 --maxWorkers=1 --testTimeout=180000
node --import tsx cli.ts construct farewell film --frame 1 --through 1800 --check --json
~~~

The last command checks the film without saving a sequence of images. Look for `"ok": true` and an empty error list. Run the spoken passage with `--direction doubt` to check the other reading. See the [feature record](../../../docs/features/phase-10.md) for the design and the review.
