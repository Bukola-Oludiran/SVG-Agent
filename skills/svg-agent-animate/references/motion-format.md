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
- Properties: `x`, `y`, `rotation`, `scaleX`, `scaleY`, `opacity`; mesh bones use `angle`. Scale and opacity are factors, not offsets. Keys use strictly increasing, nonnegative seconds. Easing belongs to the outgoing key:

```json
{"id":"bend","target":"tail:bone:1","property":"angle","repeat":true,
 "keys":[{"time":0,"value":-8,"ease":"sine.inOut"},{"time":1,"value":8,"ease":"sine.inOut"},{"time":2,"value":-8}]}
```

Easing names include `linear`, `hold`, `sine.in`, `sine.out`, `sine.inOut`, `power1.in`, `power1.out`, `power2.in`, `power2.out`, `power2.inOut`, `power3.in`, `power3.out`, and `back.out(2)`. Check the schema before introducing a new name.

Sequences have `id`, optional `repeat`, `repeatDelay`, `delay`, and `steps`. Each step has `targets`, `values`, and `duration`, plus optional `pivot`, `ease`, `at`, and `label`. Labels name the **end** of a step. `at:"impact+=0.15"` references an earlier label; numerical `at` is sequence-local seconds. A sequence channel keeps one pivot and may not overlap itself. Multiple properties can run together, but a preset and sequence cannot both own the same target/property.
