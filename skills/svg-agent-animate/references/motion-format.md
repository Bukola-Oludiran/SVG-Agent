# Version 1 motion contract

The maintained implementation is `$SVG_AGENT_DIR/src/motion/types.ts`, `schema.ts`, and `core.ts`. The old proposal's `tracks:[{verb,px,deg}]` example is **not** the implemented format: presets belong in `presets` and use `amount`.

```json
{
  "version": 1,
  "seed": 17,
  "previewDuration": 6,
  "presets": [
    {"id":"breath","target":"torso","verb":"breathe","amount":0.02,"period":3},
    {"id":"tail","target":"tail","verb":"wag","amount":5,"period":1.4},
    {"id":"eyes","target":"eyes","verb":"blink","period":3,"closed":0.1,"gap":[2.2,4.8]}
  ],
  "tracks": [],
  "sequences": []
}
```

Replace example targets with inspected IDs. A motion-only file needs matching artwork. The helper also emits `project.json`, containing source and asset data as well as motion.

- `bob`: `amount` in screen pixels. `breathe`: fractional scale swell (`0.02` = 2%). `swing`, `limb`, `wag`: degrees. `fade`: `from`/`to` opacity factors. `float`: upward travel/fade preset. `blink`: `closed` scale factor and `gap` seconds; the document seed and preset ID determine its schedule.
- `period` is a complete cycle. `delay` may be negative to advance phase. Do not use `period` to set blink gaps; use `gap`.
- Pivots: `{kind:"box",x:0.5,y:1}` (bottom center on screen), `{kind:"joint",target:"torso"}`, `{kind:"root"}`, or `{kind:"point",space:"document",x:200,y:180}`. `space:"normalized"` is center-origin y-up; Scopper's aspect-aware normalized mesh coordinates differ from a generic SVG's root normalization.
- To share a shoulder across an arm and mallet, use `{kind:"box",target:"arm",x:0.5,y:1}` on both channels.
- Rotation is applied in the part's parent coordinates. In an ordinary SVG (y-down), positive `rotation` turns clockwise on screen. In SVG-Agent drawings (MoonXML, whose root flips to y-up), positive turns **counter-clockwise**. Capture one pose to confirm the direction before keying a reach.
- Properties: `x`, `y`, `rotation`, `scaleX`, `scaleY`, `opacity`, `visible`; mesh bones use `angle`. Scale and opacity are factors, not offsets, so opacity keys can never reveal a part authored at opacity 0. Use `visible` for that: an absolute on/off switch (≥0.5 shows) that never interpolates, the latest key wins. Swap alternates such as closed eyes or an open mouth by keying the normal part to 0 and the alternate to 1 at the same time. `visible` is track-only (not presets or sequences); `opacity` still multiplies a visible part. Keys use strictly increasing, nonnegative seconds. Easing belongs to the outgoing key:

```json
{"id":"bend","target":"tail:bone:1","property":"angle","repeat":true,
 "keys":[{"time":0,"value":-8,"ease":"sine.inOut"},{"time":1,"value":8,"ease":"sine.inOut"},{"time":2,"value":-8}]}
```

Easing names include `linear`, `hold`, `sine.in`, `sine.out`, `sine.inOut`, `power1.in`, `power1.out`, `power2.in`, `power2.out`, `power2.inOut`, `power3.in`, `power3.out`, and `back.out(2)`. Check the schema before introducing a new name.

Sequences have `id`, optional `repeat`, `repeatDelay`, `delay`, and `steps`. Each step has `targets`, `values`, and `duration`, plus optional `pivot`, `ease`, `at`, and `label`. Labels name the **end** of a step. `at:"impact+=0.15"` references an earlier label; numerical `at` is sequence-local seconds. A sequence channel keeps one pivot and may not overlap itself. Multiple properties can run together, but a preset and sequence cannot both own the same target/property.

## Principle primitives

These compile to ordinary keyed tracks, so every player, Studio and film path plays them unchanged. Prefer them over hand-keying the same idea.

**Squash & stretch that keeps volume.** `squash` stretches by `amount` (negative squashes) and drives `scaleX` as `1/scaleY`, so the area stays constant. Its default pivot is the bottom centre (ground contact). For keyed or sequenced squash, set `"preserveVolume": true` on the `scaleY` track or on the sequence; that also claims the partner axis. `breathe` remains single-axis on purpose (a chest does change volume).

```json
{"id":"land","target":"body","verb":"squash","amount":-0.15,"period":0.5}
```

**Follow-through and drag.** `follow` drives a part from the motion it inherits. A damped spring chases the summed `source` channels, and the part receives the lag: it trails while the parent moves and overshoots, then settles, when the parent stops. `frequency` (Hz, default 2.5) sets heaviness: lower lags more. `damping` (default 0.35) sets settle: lower overshoots more. `gain` converts units: degrees per degree, or degrees per pixel when a `y` bob drives a rotation. `mode:"drag"` (default) is for a part nested inside the moving parent; `mode:"lag"` outputs the lagging copy itself. A looping source gives a seamless loop; a one-shot source settles after it ends.

```json
{"id":"tail","target":"fox-tail","verb":"follow","period":1,
 "source":[{"target":"fox","property":"y"}],"gain":3,"frequency":2.2,"damping":0.25}
```

For a chain (elbow → forearm → hand), give each link the channels it inherits: the hand's `source` lists both the arm and forearm rotations. Give links further down the chain a lower `frequency` or `damping`, so the tip catches up last and overshoots furthest. Sources may be presets, keyed tracks, sequences or earlier follows; blinks cannot drive a follow.

**Straight-ahead irregularity.** `jitter` produces seeded, looping, non-periodic-looking motion for fire, smoke, candle flames or loose strands. `property` defaults to `rotation`; `rate` is new targets per second (default 6). Opacity jitter only dims. The same seed always gives the same flicker.

```json
{"id":"flame","target":"fire","verb":"jitter","property":"scaleY","amount":0.08,"period":2,"rate":8}
```

**Timing on twos.** A document-level `"steps": 12` holds each pose for 1/12 s, the "on twos" look of hand-drawn animation at 24 fps. All channels change on the same frames. A track's own `steps` overrides it; `"steps": 0` keeps that track smooth (smoke drifting under an on-twos character).
