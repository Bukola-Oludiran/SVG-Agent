# Depth through a turn

A drawing can look solid straight on. Ask what the audience must see when the camera or the part turns. Keep the cheapest method that can show it for the entire shot. Make that decision independently for the parts of a prop, a character and the setting.

| Observation | Drawing method | Check in the picture |
| --- | --- | --- |
| One visible surface, a deliberate shadow or a graphic | Flat | Paint follows its surface. A mark narrows as it reaches the edge and disappears behind it. |
| Distinct depths move at different rates. No new side appears. | Layers | The nearest layer moves against the distant layer. Each outline and overlap still works. |
| A rim exposes a wall, a wing covers a breast, a second eye appears or a contact depends on thickness | Solid | Turn the construction. Resolve which surfaces are visible. Draw the visible ink again. |

## Plan the move

1. Register each part in `src/construction/camera-depth.ts` through `planDepth`. Give it a stable ID, parent where useful, available drawing methods and a sample function. Include a real point and its proposed flat position for each landmark. Supply alternative layered positions if the part has layers. Use the same space as the camera.
2. Place samples on both sides of the thickest section and at the points that could change the drawing. Give a one-sided mark an outward normal. Name pairs whose order matters when they overlap. Mark physical contact points. Check the actual gap separately. A projection can hide a gap.
3. Pass every exposure from the cut to the next cut, including both endpoints of this shot. Use the largest shared delivery size. The camera must return screen coordinates in the 1920 by 1080 drawing space. The planner converts error to delivery pixels. A shift or roll alone can leave a mark flat.
4. Check the returned method, worst flat error and first decisive frame. Loss of a required side, contact or overlap fails even below one output pixel. A screen error above one pixel also fails. The same method applies to a frame requested on its own. Replan when the pose, camera, output size or cut changes.
5. Render with the selected method. A plan only measures the supplied samples. Draw the most exposed views without lighting. Compare the actual part masks and silhouette with the camera projection. Review the full move at speed and check both sides of each cut. Stop an unsupported drawing and report its shot, part, frame and cause.

## Learn from The Bird Below

- The lock face and glass used to share one plane with the gears. At the side the ring narrowed until it almost vanished. Keep the glass at the impact plane. Build the lip, bore, case, rim and back plate. Trim each gear where the housing passes in front of it. Check the stop under the perch. Keep the key and the hand fixed during this comparison.
- Pip used to turn inside a fixed local view during the dive. Project the posed solids through the shot lens once. A bill can disappear behind its head. At the front both eyes can appear. Shutters travel over a lens. Feather roots tuck under the brass cover. The tail has one attachment. At the rear, the opposite wing can cover part of the body.
- A feather can cover the middle of a visible hinge. Select an unobstructed test point using the depth pass before tracing. Test the finished material at that point with nearer surfaces still in place. A highlight or a label cannot certify a solid.
- Keep the shadow on the glass graphic. Preserve both taps. In the last shot, use the visible bird outline on the receiving surface. Keep clouds, spires and hills on their own scrolling layers. Wrap painted windows and inlays around the constructed station turrets.

## Repeat the check

Run these from the SVG Agent checkout. Use a new output directory each time.

~~~sh
skills/svg-agent-draw/draw.sh construct below depth --azimuth -32 --elevation 9 --out ThreeQuarter
skills/svg-agent-draw/draw.sh construct below depth --azimuth 90 --elevation 0 --out Edge
skills/svg-agent-draw/draw.sh construct below depth --azimuth 143 --elevation 9 --pass color --out Reverse
skills/svg-agent-draw/draw.sh construct below film --frame 777 --answer-delay 6 --out Glass
skills/svg-agent-draw/draw.sh construct below film --frame 1301 --answer-delay 6 --out Dive
~~~

`Depth.json` records the angle studies and the decisions for registered parts of the film. It lists a point check only if that part could be checked at that angle. Look at the SVG and PNG together. Use `--azimuth -90` to see both bills from the front. Compare the housing at 777, the foot marks at 1081 and 1128, and the bank at 1301 and 1367. The drawings and samples live in `examples/life/below`. The reusable construction lives in `src/construction/clockwork`.

The planner needs a described shape and drawing options. It cannot reconstruct a hidden surface from an arbitrary finished picture. A new shot must supply the camera, the part geometry and a renderer for its selected method.
