# Rig instructions and motion probes

The rig helper accepts `<source> <rig.json> <outDir>`. `--motion <motion.json>` supplies the probe animation. Other options: `--frames 12`, `--duration 6`, `--size 512`. A source may be SVG, MoonXML, an existing studio project, or a Scopper version-1 rig bundle.

```json
{
  "selectedParts": ["tail"],
  "density": 12,
  "parts": [{
    "target": "tail",
    "bones": [
      {"id":"tail-base","pivot":[0,0],"tip":[0.3,0.1]},
      {"id":"tail-tip","parent":"tail-base","pivot":[0.3,0.1],"tip":[0.6,0.2]}
    ],
    "paints": [{"bone":"tail-base","point":[0,0],"radius":0.2,"strength":0.3}]
  }]
}
```

These coordinates are illustrative; measure the source rather than reusing them.

- A selected part that is (or contains exactly one) SVG-Agent `<Limb>` gets its bone chain from the limb's joints automatically (`<id>:bone:0`, `:bone:1`, …, each child pivoting on its parent's tip). Other parts get one default vertical bone. Supplying `bones` in `parts` still replaces either.
- `selectedParts` is required for SVG/MoonXML conversion and uses physical source IDs. It is unnecessary for an existing mesh project/bundle.
- `density` is cells per axis, 1–64; default 12. All scene layers are retained, with textures at twice source dimensions. Selected parts receive meshes; the remainder stay static until explicitly animated.
- Layers authored at opacity 0 (alternate eyes, mouths, hands) are kept: they are rasterized visible and marked `hidden`, and stay invisible until a `visible` track reveals them. Other partial opacity is baked into the texture.
- `parts` edits named mesh parts. Supplying `bones` replaces that part's entire rest skeleton and recomputes its weights; omitted `bones` preserves imported ones. `paints` applies afterward in order. Unknown IDs fail rather than silently choosing another target.
- Existing-motion target IDs must still match the new bones. The helper does not silently rewrite animation bindings when you rename bones.
- Edited parts discard the old Scopper oracle because it belongs to the original rig. Unedited imported parts retain their oracle validation.

For width W and height H, let `ax=max(W/H,1)` and `ay=max(H/W,1)`. Convert source pixel-center `(px,py)` to Scopper coordinates:

```text
x = ((px + 0.5) / W * 2 - 1) * ax
y = (1 - (py + 0.5) / H * 2) * ay
```

An SVG point must first be mapped through its authored transforms and viewBox into source-image pixels. These are rest-pose coordinates. Player translation amounts are a different quantity: screen pixels.

Minimal bone probe:

```json
{"version":1,"seed":1,"previewDuration":2,"presets":[],"sequences":[],"tracks":[
 {"id":"tip-bend","target":"tail-tip","property":"angle","repeat":true,
  "keys":[{"time":0,"value":0,"ease":"sine.inOut"},{"time":0.5,"value":12,"ease":"sine.inOut"},{"time":1,"value":0,"ease":"sine.inOut"},{"time":1.5,"value":-12,"ease":"sine.inOut"},{"time":2,"value":0}]}
]}
```

Reports and images are local smoke evidence. `ok:true` requires deterministic sampled landmarks, no runtime diagnostics, and less than one pixel of excess joint gap. It does not certify visual quality, held-out generalization, or an already-disconnected rest skeleton. Read the images before delivering.

The helper uses a loopback Vite server and headless Playwright Chromium. Set `MOTION_BROWSER_CHANNEL=chrome` for installed Chrome. Dependencies/browser installation is separate from rigging; the helper does not install software or use model APIs.
