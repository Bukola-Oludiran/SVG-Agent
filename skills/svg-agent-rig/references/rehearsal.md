# Rig · M55.1

Use `scripts/rig.sh`. See `docs/FULL-BODY.md` and `docs/SPATIAL.md` for production data.

1. Bind pelvis, shoulders, neck, elbows, wrists, knees and feet in each view. Measure in the local parent space before projection. Keep the same anatomical socket names when the visible side changes. Validate joint, tip and grip IDs in each view.
2. Prefer rigid cutouts for a case, glove or jacket panel. Use mesh weights for bending fabric or a continuous limb. Pin seams and compare the rest pose, full bend and return. Use replacement art for a silhouette or occlusion change.
3. Define the ownership interval and check the near fingers cover the rail while the palm stays behind. Keep the far arm behind the jacket and the hips below the jacket hem. Check adjacent frames on every shoulder switch.
4. The rehearsal binding is `{actor,socket,prop,handle,point:[x,y]}` in crate-local units. `rehearsal check` compares the local point with the unreflected inner rail in the approved crate. A world-space endpoint check alone can miss a bad local mark. Record the measured offset. `repair` writes the corrected point to a new file. Recheck before baking. Inspect the generated `rig.json` and a contact close-up. This locator is specific to that prop.
