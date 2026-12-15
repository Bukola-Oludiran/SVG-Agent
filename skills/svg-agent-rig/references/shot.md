# Rig choices and extreme poses

Use `docs/SHOT-HANDOFF.md` in the selected SVG-Agent checkout for the common file names and the signal lamp example. Read `brief.md` and inspect `source/art.svg`. Record local points in `source/events.json` and protection decisions in `review.md`.

| Behavior | Representation | Test |
| --- | --- | --- |
| Stable shape and grip | Rigid SVG group with a shared pivot | Rotate to both extremes and compare the handle and palm |
| Changing outline with the same anchors | Compatible cubic contour | Check winding, handle correspondence, holes and silhouette width |
| Surface bends across joints | Weighted mesh or M78 bound marks | Check stripe registration and edge reversal on both sides of a fold |
| View hides a feature or exposes new anatomy | Authored replacement drawing | Step through the last old drawing and first new one |

Choose one owner for each transform. A child already follows its parent. For a fixed grip, put the rear hand, prop, near fingers and material details under one moving parent in paint order. Keep the wrist attached to the forearm. A long translation of a disconnected glove will fail even if the prop follows it perfectly. Solve the reach or draw the changing sleeve contour. For independent hand and prop motion, inspect both sockets and use the contact workflow in `docs/CONTACTS.md`.

Identify protected shapes and landmarks. Check the jaw, palm width, shoulder outline, wrist seam and anything that must stay planted. Record the origin, tip, surface anchors and expected occlusion interval. Name a marker on each side of a contact. Measure each in its own local coordinates. A pivot in Motion's `point/document` space uses the root drawing coordinates at rest. A probe uses each target's local coordinates before its own transform.

Use a temporary `source/motion.json` with held extremes. Inspect the rest pose, most compressed pose and return at delivery size before painting detail. For a surface, compare the front and back edges while it folds. Read M78 in `docs/ILLUSTRATION.md` for visibility diagnostics. Reject a silhouette that loses volume or a seam that opens. Pass the accepted art and event points to animation. Keep mesh or path-rig data separately if the native SVG study builder cannot represent it.
