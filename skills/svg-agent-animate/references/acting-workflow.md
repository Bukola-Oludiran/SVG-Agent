# Blocking and refining an acting beat

Use this reference for a purposeful action, a change of intention, or a physical interaction. Simple idle presets do not need this process. Apply the principles that clarify the requested action; there is no required pose count or obligation to demonstrate every animation principle.

## Decide what the poses say

Describe the visible intention and its cause before adjusting curves. Establish **keys** that communicate the main story changes. Add **extremes** that establish the furthest meaningful movement, including anticipation or follow-through when appropriate. Then author **breakdowns** that choose how those poses connect: the path, leading joint, balance shift and changing overlap. Terminology varies between animation workflows; here these labels describe a useful authoring order, not different schema objects.

A breakdown is not automatically the arithmetic midpoint between two poses. It can establish a bent elbow, a passing limb, a hand clearing a silhouette, or a torso moving over its support. Choose the pose needed for that action. Add inbetweens after the path and construction work.

For contact, show the approach, establishment of contact, load or action, and release or recovery as needed. Keep the supporting surface and relevant hand/foot visible. A fixed foot and a nearby prop landmark do not establish weight: inspect how hips, torso and joints transmit the action. Preserve limb lengths and joint volumes. If a rigid group cannot form the pose, regroup, rig, or use a matching drawing rather than shrinking a segment until its endpoints meet. Repair surfaces that were omitted behind the original resting pose before exposing them in motion.

## Test timing with held poses

Save a separate blocking motion/project so it remains reviewable. Use the existing motion schema; do not invent a second playback mechanism. At each chosen pose time, key the required channels together, preserving their pivots and the single-owner rule. Give outgoing keys `ease:"hold"` so the pose remains until the next key:

```json
{
  "id": "arm-block",
  "target": "arm",
  "property": "rotation",
  "keys": [
    {"time": 0, "value": 0, "ease": "hold"},
    {"time": 0.45, "value": -12, "ease": "hold"},
    {"time": 0.9, "value": 25, "ease": "hold"},
    {"time": 1.3, "value": 8, "ease": "hold"}
  ]
}
```

These values only demonstrate the format; use real targets, authored pivots and task-specific poses. `hold` belongs to the departing key. It does not require duplicate timestamps, and it does not add a document frame rate. For a frame-planned action, convert frame positions to seconds using the intended delivery fps. Preserve constant channels where needed so every blocked pose has an unambiguous state.

**Timing** determines when an event occurs and what it means: the same move with fewer inbetweens reads as a blow, with more as a stretch. `"steps": 12` shows the drawn-on-twos look of hand-drawn work, and suits ink artwork.

Timing also sets how long an action or pause lasts. Play the stepped animatic at its intended speed to judge whether the audience can notice, anticipate and understand the change. Move pose times or adjust the pose itself when the beat is unclear. A long pause is useful only if it lets a thought, effort or result read; do not use repeated holds to conceal an unfinished action.

## Time contact and recognition

For a physical effect, honor the actual constraint. A striking finger and button must meet on the contact frame. A delayed mechanism needs its own cause. Keep the contact stable through the press. A character may anticipate a sound, notice it, conceal their response or deliberately let someone else react first. Choose each action from the evidence available to that character.

For example, on frame 40 a bell plunger bottoms out. The clerk keeps stamping. On 47 the stamp stops in the air. On 56 the clerk quietly turns the bell upside down. Compare a version where the hand stops on 40. The first suggests a choice to ignore the customer. The second suggests the clerk was waiting. These example frames are alternatives to test, not defaults.

For a restrained listener, try the smallest readable change. Let the eyes find the new subject, a hand abandon a task or an expression stay deliberately fixed while the other actor tries harder. Suppress an idle blink or secondary gesture that anticipates the reveal. For a deadpan hold, check what changed immediately before and after it. Treat `principles.holds` as a list to inspect. A useful held drawing can stay still. If the shot feels empty, test a shorter hold before adding motion.

For a disputed beat, keep the contact and voice fixed. Shift one recognition key or change who is visible. Compare at speed and inspect the frames around the cue. If a reaction now looks disconnected, restore the cause in view or add a motivated cue. A planned delay does not excuse drift in contacts, gaze or mouth timing.

## Test the comic performance

Identify the action or sound the writer and director expect to get a laugh. If none is specified, pick a concrete behavior. At blocking, play the scene at speed. Can you spot it without the notes? Does the performance add anything you could not get from reading the line?

For Spin Cycle or an Adult Swim-inspired short that feels too polite, try a more committed version of the same intent. Keep the audio and framing fixed. Push one contrast. An actor can continue folding a towel with absurd care through a crisis, or go from idle to a full-body rescue in one decisive move. Try an unexpected silhouette or an authored close-up drawing if permitted. An extreme face on every syllable quickly becomes the ordinary face.

Keep the strongest drawing long enough to read. Suppress a blink, head bob or camera move that takes focus from it. Check the pose before, the accent and the first pose after at delivery size. Preserve weight, grip and the path of the limb. Redraw a changed view when the rig cannot express it. Play the polished version against the block. Restore the sharp change or held exposure if easing has made the acting generic. If both versions communicate the action clearly and the gag still feels thin, flag the choice for the director instead of piling on motion.

## Design spacing and movement

**Spacing** is how positions change between successive frames within that timing. After blocking works, retain the meaningful keys and breakdowns, then replace selected holds with suitable easing or additional property keys. Inspect intermediate poses, not just the curve names. Impact may accelerate into contact and stop abruptly; a deliberate reach may slow before contact. A universal smooth ease can erase the difference.

Track important points through successive frames or an onion view to inspect **arcs**. A wrist, head or swinging tool should follow its intended path without unintended straight shortcuts, disappearing joints or changing length. Contacts may constrain the path, and designed mechanical motion can be straight; an arc is not mandatory decoration.

Distinguish **secondary acting** from **overlap**. A glance, hesitation or free-hand gesture supports the character's intention. Drag, follow-through and settling describe how connected parts respond to movement. Add either when it helps the main beat, after that beat is readable. Offset parts for a physical or expressive reason rather than staggering every channel uniformly.

Animate the body pose to pose first; add appendages afterwards. Tails, ears, hair, scarves and hanging props are the classic straight-ahead layer: drive them with `follow` from the body channel they inherit, instead of giving them their own clock. A tip that moves on a separate sine loop reads as a mechanism. Irregular phenomena such as fire, smoke and flames suit `jitter`; do not pose-to-pose them.

Use slow in and slow out selectively. Moving into an impact accelerates (`power2.in` or `power3.in`) and stops abruptly; do not ease into the contact. The rebound, a lifted tool and a settling body do ease out. For a thrown or bouncing path, key `x` linear and `y` with `sine.out` up and `sine.in` down; the two channels together form the arc.

Let material govern deformation. Soft tissue or fabric can compress, stretch and recover while retaining convincing volume. Rigid shells, tools and bones usually articulate at joints; scaling them to fake a bend changes their construction. Exaggerate the idea through pose, timing and expression where that communicates better than deformation. For soft forms use `squash` or `preserveVolume`, so a stretched part also narrows. Stretch most just before contact rather than for the whole fall, then squash on contact before settling.

Anticipation can have more than one level (a counter-move before the wind-up) and can be a look: turn the eyes and head toward where the action will happen before it happens. Avoid twinning: paired limbs rarely do the same thing at the same moment; offset their timing, amount or pose. Push exaggeration past the point of too much and pull back: capture the same motion with `--exaggerate 1.5` and `--exaggerate 2` into separate directories and compare. A quick action needs a bigger extreme, or a longer hold on it, to register.

## Review the result at the right scale

Ask what visibly changed without reading the timing notes. Is the cause apparent? Does the gaze lead attention to the action? Can the audience distinguish preparation, contact, response and recovery? Is the pose still on-model, and does the body appear supported throughout the path? Does a secondary gesture obscure the important hand, prop or expression?

Use exact event captures and adjacent frames to inspect contacts, support, shape continuity and release. Then review normal-speed playback to assess rhythm, force and whether a brief expression registers. Scrubbing and contact sheets answer different questions from playback. Report precisely which evidence was inspected: if only still samples were viewed, leave normal-speed timing unverified. A deterministic report or zero landmark drift is not artistic acceptance.

This workflow is provisional manual guidance informed by the supplied animation-principles transcript and observed action-authoring failures. The principle primitives (`squash`, `follow`, `jitter`, `steps`, `--exaggerate`) and report checks were added afterwards from the same source. Neither has been validated as a SkillOpt improvement.
