---
name: svg-agent-script
description: Write, review and time original animated shorts, comedy, pilots and recurring series for SVG-Agent. Use for screenplays, timed boards, silent action, recorded takes, punch-ups, late caption reveals, dialogue revisions and production scripts.
---

# Write a short that plays

## Connect the script to the film clock

Use the [engine guide](../svg-agent-draw/references/engine.md) or run `../svg-agent-draw/draw.sh systems --role script` from this skill. Use `clock` for measured takes or silent action, `captions` for a late word, `board` for a silent animatic and `audition` for recorded speech. Pass the same frame numbers to the animation and direction skills. Check the exported timing after a retake.

For a wordless exchange, [link the answer to its consequences](../svg-agent-draw/references/below.md). Keep the question on its own cue. Let the return sound confirm that someone heard the action.

For a change of mind, [try the pause in silence](../svg-agent-draw/references/farewell.md). Let two intentions lead to the same words. Measure both takes. Place the reply after the selected recording and the listening beat. Retain the separate takes with their source, text and cues in the compact project.

## Develop the scene

For a script request deliver a readable screenplay. For a production request keep the script, takes and frame plan together. Use the existing cast, tone and approved drawings where supplied. Keep working titles and new continuity choices reversible.

For comedy, use [the writing guide](references/comedy.md). For Spin Cycle or a brief that asks for Adult Swim humor, start with [the adult animation references](references/adult-animation.md). Follow the requested tone for other work. Skip rewrites for timing-only requests.

## Find the turn

- State the ordinary task and the private thing each speaker hopes to avoid. Give the listener a way to make the speaker's situation worse without explaining the premise.
- Try a different last image before polishing the first line. Prefer the ending that makes an earlier detail funny a second time. Plant its prop, rule or phrase where the audience can see it. If the gag still needs explanation after that image, move the information earlier.
- For a cutaway, ask what new evidence it supplies. Establish the change of viewpoint in one readable drawing or sound. Let the return to the original situation prove or contradict that evidence. Drop a detour that only repeats the dialogue.
- For a pilot show how the relationship could generate another story. Avoid spending the opening on biographies. For a revision preserve the user's chosen beats and identify which setup a proposed cut would break.

## Review the comedy before recording

For a comedy draft or punch-up, run the [comedy review](references/comedy.md#review-the-comedy) before committing to takes or boards. Point to the exact laugh you are betting on. If the best you can say is “clever,” “relatable” or “sweet,” try a riskier choice and read it again. Keep a requested emotional landing. For a review alone, give the diagnosis and the most useful fix. For a writing request, deliver the revised scene without the checklist.

## Read it aloud

Write visible action in present tense. Separate what the viewer learns from what the characters know. Write each line as a response to a specific pressure. Cover the names and check whether the lines could be exchanged. Replace generic reactions with a concrete choice, evasion or silence.

Time a scratch read against the intended duration. Reserve time for prop recognition, reaction, the final image and any required credits. Listen without the picture for speech rhythm. Review the sequence without audio for entrances, gaze and reveals. If a line spoils a visual surprise, delay the sound or cut the line. When over time, remove a redundant exchange before speeding up voices. If a laugh could cover essential information, test a later entrance or put the information in the picture. Compare it with an immediate interruption when that is funnier.

## Hand off the cut

For a measured read, run `python3 scripts/clock_script.py plan.json NEW_DIRECTORY` with FFprobe available. Use a fresh destination. The helper accepts a JSON object like this one.

```json
{
  "title": "Working title", "fps": 24, "frames": 120,
  "shots": [
    {"at": 0, "id": "desk", "action": "INT. OFFICE — NIGHT. The clerk hides a stamp."},
    {"at": 72, "id": "ink", "action": "Her forehead reads DENIED."}
  ],
  "lines": [
    {"at": 8, "who": "Clerk", "text": "We never got it.", "file": "takes/01.wav"}
  ]
}
```

Use ascending integer frames from zero. The end is exclusive. Take paths are relative to the plan. Use local files. A line can bridge a cut. The helper expects one spoken line at a time. For deliberate crosstalk supply a premix as one cue and keep individual speaker tracks for lip timing. An empty lines array supports a silent sketch. Without recorded takes label timing as estimated and skip the measured check.

### Protect a late word

By default the whole line appears at its start. To reveal a phrase later, add optional `captionParts` to that line. A cut can fall inside either part. Use measured offsets from the start of the trimmed take in integer frames. For a take of at least 19 frames, the following fragment would change the caption at frame 108 if the line starts at 90.

```json
{
  "text": "I need a witness. For the pen.",
  "captionParts": [
    {"offset": 0, "text": "I need a witness."},
    {"offset": 18, "text": "For the pen."}
  ]
}
```

Start at zero. Increase offsets strictly before the end of the take. Preserve all spoken text and punctuation. With any marked line, the helper emits `cues.json` for the entire dialogue as `[absoluteStart, exclusiveEnd, text]` rows and splits the SRT. The spoken line, audio, shot clock and screenplay stay intact. Keep separate sound descriptions when adapting a release caption track. Check the actual take again after a trim. Keep a phrase together if a late split would force the viewer to speed-read.

Inspect the generated screenplay, captions and timeline. A gap is time without dialogue, which can contain sound effects. A passing check measures duration only. Check that a caption cannot reveal the next joke early. If animation is requested, hand the shot starts, actions and measured lines to svg-agent-direct. Plan a separate mouth for a voice coming from a prop. Check the listener during every offscreen line. Keep master-clock cues and shot-local frames distinct. Verify the final film against the plan after any edit.
