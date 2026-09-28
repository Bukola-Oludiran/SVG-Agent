# Cutout character workflow research

Research date: 2026-09-27. Five primary documentation sources. Recommendations below are production inferences, not claims that these applications or SVG-Agent automatically enforce drawing quality. No engine code, live skillopt runs, or skill files were inspected.

## Findings from professional tools

1. **Build the rig from an approved drawing.** Harmony begins with a character model, traces its separate filled parts, then introduces transform controls and parent relationships. It explicitly separates animation controls (“pegs”) from drawing layers. Implication: approve the character's proportions and contours before creating its skeleton; a joint chain cannot supply missing anatomy or costume volume. [Harmony: How to Rig a Cut-out Character](https://docs.toonboom.com/help/harmony-24/essentials/getting-started/character-building.html)

2. **Protect extremities from limb deformation.** Harmony recommends separate head, hands, feet, and facial features so stretching limbs does not distort them and drawings can be substituted. For this film, treat gloves, boots, face, and hat as distinct authored shapes. Attach them at their designed connection points instead of stretching them along with a sleeve or trouser leg. [Harmony: Character Preparation for a Multi-pose Deformation Rig](https://docs.toonboom.com/help/harmony-22/premium/deformation/about-character-prep-multi-pose-deformation-rig.html)

3. **Replacement artwork is part of normal cutout animation.** Harmony uses drawing pools and timed exposures, especially for mouth shapes and hand poses or orientations. Prepare relaxed, gripping, and open hands plus the expressions required by the shot; replace the drawing at the intended frame while preserving the attachment. Do not attempt to obtain every gesture by deforming one neutral hand. [Harmony: About Swapping Drawings](https://docs.toonboom.com/help/harmony-20/advanced/cut-out-animation/about-swap-drawing.html)

4. **Turns can use separately drawn views.** Harmony supports either independent view rigs with switched exposure or multiple deformation chains within one rig. For a short film, a small set of front, three-quarter, profile, and rear views can be simpler to author than a universal turning puppet. Choose only the views required by the storyboard. [Harmony: About Multi-pose Deformation Rigs](https://docs.toonboom.com/help/harmony-20/premium/deformation/about-multi-pose-deformation-rig.html)

5. **Mesh controls deform existing artwork.** OpenToonz derives a mesh from the drawing and applies skeleton motion to it; it also provides rigidity painting, overlap order, and different skeletons for changed shapes. These are distinct controls, so having a mesh alone does not establish volume preservation or correct overlap. Test the resulting image at extreme poses. [OpenToonz: Create Animations Using Plastic Tool](https://opentoonz.readthedocs.io/en/latest/create_animations_using_plastic_tool.html)

## Practical response to thin, stick-like limbs

These are proposed art and review rules, derived from the workflows above:

- Draw sleeves and trousers as filled silhouettes with designed shoulder/thigh mass, taper, cuffs, knees, and boots. A line connecting joints is a control guide, not finished limb artwork.
- Preserve the approved model's limb width and overall mass in neutral poses. Include hidden overlap at shoulders, elbows, hips, and knees so rotation does not expose gaps. Keep visible seams intentional.
- Test standing, deep elbow bend, deep knee bend, reach, and crouch as still images before animating. Compare silhouette and costume landmarks at final display size. Repair pinching or disappearing width in the art, weights, or pose.
- Use separate rigid pieces where they preserve shape; use mesh bending for continuous cloth contours when it actually improves the silhouette. Neither technique should force an inferior drawing.
- Author a bent or foreshortened replacement when one flat drawing cannot express the pose convincingly. Avoid simulating a turn solely by collapsing the width of a frontal limb.
- Review drawing and motion separately: first the static model and key poses, then attachments and overlaps, then timing and arcs. Correct motion does not compensate for a weak silhouette.

## What SVG-Agent can express, and what needs verification

This mapping uses only the provided capability descriptions: MoonXML drawing, SVG assets, mesh rigs with bones/weights, and native SVG motion. It is not an implementation audit.

| Need | Status and practical consequence |
| --- | --- |
| Full-volume character artwork and alternate views | Available authoring ingredients: draw the actual filled parts and variants in MoonXML/SVG. Artistic specificity is required even with a competent compiler. |
| Flexible limb bending | Mesh/bone/weight capability is stated. Suitability of particular weights and bend limits still requires rendered pose inspection. |
| Rigid artwork movement | Native SVG motion is stated. Preserve the authored silhouettes; verify the supported attachment and hierarchy mechanism before choosing a rig layout. |
| Replacement hands, faces, and view drawings | Artwork can be authored now. A named substitution library and discrete exposure track are **unverified**, not proven absent. If unavailable, assemble separate shot/view assets using verified visibility or scene-switching facilities. |
| Volume constraints, corrective shapes, per-region rigidity, animated overlap order | **Unverified.** Do not promise automatic preservation. Use reviewed poses, separate parts, and authored replacements until the engine contract establishes these features. |

The immediate production gap can therefore be asset completeness and visual review, without assuming a missing renderer feature. Add engine capabilities only after a concrete pose demonstrates that the existing drawing, transform, or mesh route cannot meet the shot's requirement.
