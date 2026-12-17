# Staging and editing a comic beat

Use this when the story depends on who notices what, a change of status, a concealed object or an exact response. For a simple joke, the decision may fit one line of shot notes.

## Block the information

At the turn, describe what a viewer can already infer, who in the scene knows less, and which sound, word or shape changes that. Choose whether the audience should discover it **before**, **with**, or **after** the character.

| Intended experience | Try first | Check for failure |
|---|---|---|
| Anticipate a mistake | Let the audience see the obstacle while the actor is busy elsewhere. Keep both in one readable frame. | A tight crop hides the obstacle. The spectator has no reason to wait. |
| Discover something together | Lead the viewer's eye to the right place. Reveal the identifying detail on a look, turn or change in sound. | The shadow, subtitle, reflection or score has already given it away. |
| Catch up to a character | Stay on the listener as a speaker continues. Show the cause when we want to know what the listener saw. | The listener telegraphs the exact answer or seems to react to nothing. |
| See who now has power | Return to the same composition with possession, seating, access or gaze reversed. | Another line repeats the result and takes us away from the consequence. |

Start a physical exchange with a useful master shot. Test whether the viewer can see both the offer and the refusal. Move in when the smaller evidence deserves the whole frame. For a transformation, distinguish an intentional offscreen surprise from a missing drawing. If we must believe the grip or the trajectory, show the contact and release in a coherent view.

## Direct the actors

Give each actor a playable task directed at someone. Example for a clerk who says “I didn't see you sign.” Try to make the customer start over. Then try to get them to look at the clock. Keep the words fixed. The second take may need only an eye movement. Show the listener's change of plan at the instant it becomes interesting. An actor who refuses to react may own the shot.

For Spin Cycle and Adult Swim-inspired comedy, give the actors a chance to surprise the script. Try a conversational take where one person is busy, distracted or already answering the wrong question. Then try one oddly intense choice, such as sudden professional urgency in a ridiculous emergency. A scratch voice or a board is enough to compare. Keep the rough inflection, interruption or awkward breath if it sounds like someone actually reacting. Preserve important words when voices overlap.

The speaker can continue offscreen. Carry the voice across the cut on the master clock. Use a sound bridge for continuity, an abrupt sound change for a consequence, or a missing expected sound for a refusal. Check whether an anticipatory sound gives the surprise away. In a silent commission, stage the same information visually.

## Review the comedy in the cut

Start with the writer’s proposed laugh or pick the strongest moment in the scene. Play the rough cut once at speed without introductory notes. What actually dominates that instant? In a production review, put the intended moment, what plays instead and the chosen change in the existing review notes. Scale the review to the scene.

- **A clear story with no bite.** If the only pleasure is seeing how the pieces fit, try a more embarrassing decision, a stranger image or a response that makes someone complicit. Return to the writer before polishing a pause. With a locked script, try another performance or staging within scope.
- **A sweet scene where the laugh should be.** Listen without the score. Compare the shared smile with someone exploiting the situation immediately. Keep tenderness when it belongs. In *Waiting*, the look between Jo and Cal takes on a different meaning when she needs him to back up her lie.
- **A funny idea that disappears on screen.** Let one element get out of hand while the rest stay ordinary. Try an uncomfortably close drawing, one sudden burst of movement in a locked wide shot or a painfully recognizable sound from out of frame. Choose the one that makes the behavior impossible to miss. Remove the competing cut, wink or music sting. Preserve a genuinely funny still pose.
- **A payoff the audience can recite early.** Check the cue that gave it away. Protect intentional anticipation. For a surprise, try interrupting the setup, withholding the reverse angle or splitting the caption. When everyone sees it coming anyway, let someone make a worse choice.

Compare the revision at speed. Keep the earlier cut if the new accent buries the joke. In the delivery version, check that the actual take, score, crop, cover and subtitles preserve the winning moment. If feedback is available, ask “What stuck with you?” and “Did anything make you laugh? Where?” before explaining. A good retelling proves clarity. Record a laugh only if reported or observed.

## Test the smallest edit that answers the question

Use the real take or a clearly marked scratch read. Cut a rough board with held drawings, silhouettes and necessary sound. Pick the uncertainty and keep the other variables fixed.

- If attention is split, compare the same dialogue over a two-shot and over the listener. Keep the line timing and mix identical.
- If the answer feels announced, compare the immediate reply with a considered reply. Move one cue or redistribute time inside the same window. Preserve physical causality. Check for new speech collisions and keep exits aligned.
- If the tag feels weak, compare the first clean exit with a further consequence. Check whether the extra image changes the meaning or merely explains the line.

In review notes write the changed variable, the first visible evidence, the decision and one cost. Reuse existing material when possible. An alternative can be a short disposable edit. The approved version belongs in the authored film and motion data.

## Verify the reveal

Use the film's integer frames. Inspect the frame before the evidence, the first readable frame, the recognition and the exit. With a cut at frame 96 and recognition at 101, the shot-local frame is 5. Evaluate motion at `(motionStartFrame + 5) / fps`. A line that began at 90 stays on the master clock. Inspect both sides of a cut with `bash <skill-dir>/scripts/film.sh capture film.project.json NEW_DIRECTORY --frames 95,96,100,101`, substituting actual frame numbers.

Play at speed first. Check the staging muted with captions hidden, then listen for unintended advance cues. Finally watch with captions at the intended display size. For wordplay, the muted pass tests the speaker, target and change of intent. It cannot prove the verbal joke works. For a vertical version, inspect the caption area and the cover independently. Preserve the two-shot if cropping breaks the cause and result.

Keep untested timing, audience response and technical checks distinct. If only stills are available, limit the verdict to what the drawings show.
