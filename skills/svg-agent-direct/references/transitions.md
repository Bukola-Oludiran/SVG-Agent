# Transition vocabulary

A transition connects shots or scenes and shapes how the viewer understands continuity, contrast, time or place. Choose it for that relationship. A cut is a transition too; an effect is optional.

| Term | Meaning and authoring decision |
|---|---|
| Cut | Immediate change to the next shot. Choose the exact outgoing and incoming poses and framing. |
| Match cut | A cut connecting a similar shape, composition, subject or idea across shots. Plan the visual correspondence. |
| Cut on action | Change shots during a continuing action. Match action phase, screen direction and prop ownership across the boundary. |
| Dissolve / crossfade | The outgoing image fades away while the incoming image appears. Plan the overlap duration and whether simultaneous silhouettes remain legible. |
| Fade out / fade in | Transition from an image to a solid color, or from a solid color to an image. Specify color, duration and any intervening hold. |
| Wipe / iris | A moving boundary or aperture replaces one image with another. Specify direction or center and what the reveal emphasizes. |
| Motivated reveal | Foreground occlusion or camera movement motivates a scene change. Preserve the visual logic of the covering and revealing action. |
| Morph | Shapes progressively change into other shapes. Requires planned correspondence and intermediate geometry; an opacity blend is a dissolve. |

Within a shot, a **pose transition** connects acting states through authored motion. A discrete replacement-drawing exposure is a **pose swap**. Neither automatically supplies a shot transition or the physical action between prop states. For a J-cut, begin the incoming sound before the picture changes. For an L-cut, let outgoing sound continue over the next image. Author these on the film audio clock while the picture shots still abut. Silent projects can use a look or movement to lead the cut.

## Planning and current support

Describe the outgoing shot, incoming shot, transition type, intended meaning and, for a timed effect, proposed duration in integer frames. Record this in shot/storyboard notes. These descriptions are authoring vocabulary, not new JSON fields.

Film v1 evaluates one active shot at a time; shots abut with an immediate cut. Match cuts and cuts on action use those existing boundaries plus carefully authored poses and composition. The player has no general transition compositor, overlapping-shot interval, wipe, iris or morph facility. Record unsupported effect requests explicitly; do not label an ordinary cut as a rendered dissolve or invent a `transition` schema field. Per-part opacity is not a whole-scene crossfade.

## Review

For cuts, inspect the final outgoing frame and first incoming frame plus the surrounding action. Check eyelines, screen direction, scale, silhouette and prop ownership; verify that any discontinuity is intentional. For a future implemented timed effect, also inspect its beginning, midpoint and end, watch playback when available, and compare direct/backward seeks at those frames. Do not claim an effect was reviewed when only a note or cut exists.
