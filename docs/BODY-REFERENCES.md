# Which projects does SVG-Agent use?

The [Phase 4 roadmap](PHASE-4.md) covers both design research and tools that run during production. The distinction matters when you rebuild a scene offline.

| Milestone | Evidence in this checkout |
| --- | --- |
| M46 · Model sheets | The [model compiler](../src/characters/model-sheet.ts) binds separate SVG views to named joints and sockets. The [cutout research](animation-research/cutout-research.md) discusses comparable workflows in Harmony and OpenToonz. SVG-Agent compiles the turn itself. |
| M47 · Facial acting | The [face compiler](../src/characters/face.ts) selects existing mouth and eyelid drawings. The earlier research covers drawing substitution. M46 and M47 need no installation of either animation application. |
| M48 · Dialogue | The [audition](DIALOGUE-AUDITIONS.md) ran Kokoro, Rhubarb and Qwen3-TTS. The [importer](../src/film/voice.ts) reads timings and recordings. The [example](../examples/dialogue/voices) stores the results so playback can run without the generators or recognizer. |
| M49 · Full-body acting | The [body compiler](../src/characters/body.ts) uses SVG-Agent’s [two-bone solver](../src/motion/ik.ts). The checks below draw on the OpenToonz and Frite sources. Neither application runs inside the player. |
| M49.1 · Perspective | The [calibration test](PROJECTION.md#optional-blender-reference) compared the SVG-Agent camera against Blender 3.4.1 for 360 projected points. The [stage](SPATIAL.md) solves the actual handoff and bakes editable SVG motion locally. Playback works without Blender. |
| M50 · Turns and overlap | The [turn compiler](../src/characters/turn.ts) separates angle selection, exposure timing and layer order. The OpenToonz and Frite designs below inform these controls. Both remain design references. The [demo](TURNS.md) reuses the two local Kokoro recordings from M48. |
| M51 · Expressive inbetweens | The [acting compiler](../src/characters/expressive.ts) uses native pose intervals, drawing exposures and spatial constraints. The [catch](EXPRESSIVE.md) uses an original synthesized score. The pin and breakdown concepts below remain design references. |
| M52 · Blender integration | [First Light](BLENDER.md) uses Blender during authoring. The [exporter](../scripts/blender/export.py) uses evaluated object transforms, `world_to_camera_view` and mesh ray casts. The [saved projection](../examples/blender/cafe.json) supports offline playback and repeatable tests without Blender. |

## Applying the references to a handoff

**Pin the support foot.** OpenToonz distinguishes a pin active over a frame range from a temporary pin used to edit one pose. Its [skeleton code](https://github.com/opentoonz/opentoonz/blob/017bafd0d859a20a08a66de329881c54287a6586/toonz/sources/toonzlib/skeleton.cpp#L80-L88) checks the current frame. Its [cutout guide](https://opentoonz.readthedocs.io/en/latest/creating_cutout_animation.html#pinned-center) illustrates changing the supporting ankle during a walk. In SVG-Agent, measure the foot socket on every planted frame. For a moving platform, compare the socket with the transformed target on that frame.

**Separate motion from visibility.** OpenToonz [Plastic](https://opentoonz.readthedocs.io/en/latest/create_animations_using_plastic_tool.html#animating-plastic-elements) lets the artist change overlap order. Frite separates [group order and occlusion](https://github.com/MoStyle/frite/blob/4e12a5e496ccf2fa23a18cea972237c313e3974b/src/managers/layoutmanager.h#L32-L40) from [appearance and disappearance](https://github.com/MoStyle/frite/blob/4e12a5e496ccf2fa23a18cea972237c313e3974b/src/managers/visibilitymanager.h#L26-L37). Its [research demonstration](https://mostyle.github.io/blog/rr9559/) shows how those controls interact during a turn. M49 uses authored SVG layers and timed hand drawings. Inspect the fingers and handle at full size immediately before, during and after each switch. A small grip error alone cannot establish correct overlap.

**Test ownership separately.** This is an SVG-Agent check. Both actors may hold the parcel while only one owns it. Move the ownership change within the shared grip. The visible drawings and parcel path should remain identical. Move it before the receiver touches the parcel and check that the compiler reports the invalid handoff. The [body tests](../test/body.test.ts) cover both cases.
