# Motion Studio — Plan

Give SVG-Agent drawings **ongoing, character-level motion** (breathing, blinking, swinging limbs, a
wagging tail, a chained action like a mallet swing), authored as data instead of hand-written GSAP.
Three consumers share one format: a **player** library, a browser **studio** for people, and a
**Claude skill** for agents.

Status: **superseded by the implementation.** The built system lives in `src/motion/` and `src/film/`;
see `src/motion/README.md` for the actual contract. The `motion.json` example below is the original
proposal, not the implemented format (presets live in `presets` and use `amount`). Kept for the
design rationale and the M1–M7 invariants.

---

## Why

SVG-Agent already animates, but only **entrances**: `<Animate kind="drawOn|fadeIn|slideIn|kineticText">`
(`src/ir/types.ts` `Anim`, emitted as SMIL in `src/compile/resolve.ts` ~L2173–2300). Those run once
and stop. A character that stays alive needs looping, pivoted, relative motion on named parts.

That motion was built by hand for the portfolio's four Homesteader panels
(`MyNewPortfolio/portfolio-react/src/story/homesteaderMotion.js`). It works. The problem is that every
new drawing needs another hand-written motion file. Most of that file is the same six helpers with
different part names and numbers. That is a data format waiting to be extracted.

## What the Homesteader taught us (the invariants)

These cost real debugging time. The player must enforce them so nobody hits them again.

- **M1. Pivots live in the part's PARENT space.** SVG-Agent output sits under a flipped root
  (`matrix(256 0 0 -256 256 256)`, y-up) and scaled groups. GSAP reads `svgOrigin` in the parent's
  coordinate space (it only inverts the element's own matrix). Giving a root-space pivot sent heads
  flying off. Fix: measure the pivot on screen, then map it through
  `el.parentNode.getScreenCTM().inverse()`.
- **M2. All motion is relative to the authored pose.** Parts already carry transforms (the
  Homesteader is translated and scaled 0.8; the letter-bird is rotated −16°). GSAP's `x/y/rotation/
  scale` are absolute, so tweening to `y: 3` produced a 90px lurch. Every verb reads the base value with
  `gsap.getProperty` and moves around it.
- **M3. Amounts are in screen pixels and degrees**, not IR units, so "bob 3px" looks the same whatever
  nesting scale the part has (`unitsPerPx = 1 / |parent CTM.d|`).
- **M4. A limb pivots where it meets the body.** The joint is the point of the limb's box nearest the
  anchor's centre, not a guessed corner. This fixed panel I's "disconnected parts".
- **M5. A part authored with `translate` to its root pivots at that translate.** The fox tail is drawn
  around its own origin and translated to the haunch, so its own `(x, y)` IS the exact root.
- **M6. Nothing plays off-screen, and reduced motion means still.** Tweens are created paused; the host
  decides which scene plays. `prefers-reduced-motion: reduce` skips motion entirely.
- **M7. Ids must survive optimisation.** SVGO's `cleanupIds` and `removeViewBox` must be off, and
  `prefixIds` gives each panel a namespace (`p1__head`). The format addresses parts by their
  **unprefixed** id; the player takes the prefix as an option.

## 1. The motion format

One `motion.json` per drawing, next to its `design.xml`. It targets parts by the `id`s SVG-Agent
already emits. If a panel is redrawn and keeps its ids, its motion still attaches.

```json
{
  "version": 1,
  "tracks": [
    { "verb": "bob",     "target": "homesteader", "px": 3,  "period": 0.6 },
    { "verb": "limb",    "target": "leg-front",   "deg": 5, "period": 1.2, "anchor": "torso" },
    { "verb": "limb",    "target": "leg-back",    "deg": 5, "period": 1.2, "anchor": "torso", "delay": -0.6 },
    { "verb": "swing",   "target": "lantern",     "deg": 5, "period": 1.2, "pivot": "box 0.5 0" },
    { "verb": "blink",   "target": "eyes",        "closed": 0.1, "gap": [2.2, 4.8] },
    { "verb": "wag",     "target": "fox-tail",    "deg": 5, "period": 0.5 }
  ],
  "sequences": [
    {
      "name": "chop", "repeatDelay": 0.4,
      "steps": [
        { "targets": ["arm-raised", "mallet"], "rotate": 12,  "pivot": "box 0.5 1", "dur": 0.45, "ease": "power2.out" },
        { "targets": ["arm-raised", "mallet"], "rotate": -10, "pivot": "box 0.5 1", "dur": 0.12, "ease": "power3.in", "label": "impact" },
        { "targets": ["homesteader"], "dy": -2, "dur": 0.06, "yoyo": true, "at": "impact" },
        { "targets": ["arm-raised", "mallet"], "rotate": 0, "pivot": "box 0.5 1", "dur": 0.5, "at": "impact+=0.15" }
      ]
    }
  ]
}
```

### Verbs (lifted from `homesteaderMotion.js`)

| Verb | Moves | Params |
|---|---|---|
| `bob` | vertical drift, relative (M2, M3) | `px`, `period` |
| `swing` | rotation ±deg about a pivot | `deg`, `period`, `pivot` |
| `limb` | `swing` pivoted at the joint with `anchor` (M4) | `deg`, `period`, `anchor` |
| `breathe` | scaleY swell from the base | `amount`, `period`, `pivot` (default `box 0.5 1`) |
| `blink` | scaleY squash with random gaps | `closed`, `gap` |
| `wag` | `swing` pivoted at the part's own translate (M5) | `deg`, `period` |
| `fade` | opacity loop | `from`, `to`, `period` |
| `float` | rise + fade keyframes (the drifting z's) | `px`, `period` |

Common to all: `delay`, `ease` (default `sine.inOut`), `yoyo`/`repeat` (default loop).
Sequence steps are **relative too**: `rotate: 12` means "12° past the authored rotation", `rotate: 0`
means "back to rest".

### Pivot syntax

- `box fx fy`: a fraction of the part's on-screen box (`box 0.5 1` = bottom centre).
- `joint <id>`: the nearest point of the part's box to `<id>`'s centre (M4).
- `root`: the part's own translate (M5).
- `ir x y`: an explicit point in normalised IR coordinates (y-up, centre origin), converted by the player.

Pivots are always resolved to parent space at build time (M1), before anything moves.

## 2. The player

A small module, `src/motion/player.ts`, with GSAP as a peer dependency. It runs in the browser only.

```ts
import { gsap } from 'gsap'
import { createMotion } from 'svg-agent/motion'

const motion = createMotion(gsap, svgElement, spec, { idPrefix: 'p1__' })
motion.play(); motion.pause(); motion.seek(t); motion.revert()
```

- Validates the spec against a schema (reuse the existing `src/ir/schema.ts` style) and warns on unknown
  target ids instead of throwing, so a partly-matching drawing still animates.
- Creates every tween paused (M6). `seek(t)` is used by the studio scrubber and by frame capture.
- The portfolio's `homesteaderMotion.js` becomes four `motion.json` files plus a call to `createMotion`.

## 3. The studio (web page)

`web/studio.html` + `web/studio.ts`, alongside the existing `loupe` and `vectorize` pages. `web/loupe.ts`
is the precedent: it compiles MoonXML in the browser and finds parts again by their stable ids.

- **Open:** a MoonXML document (compiled in-browser with `compileToSvg`) or an already-built `.svg`.
  Optionally load an existing `motion.json`.
- **Parts panel (left):** the drawing's id tree. Hover highlights the part on the canvas; click selects it.
- **Stage (centre):** the live, playing SVG. The selected part shows its pivot as a handle you can drag;
  dragging writes an `ir x y` pivot (or snaps to `joint`/`root` when released near one).
- **Inspector (right):** add a verb to the selected part; sliders for amount, period, delay, ease.
- **Timeline (bottom):** one row per track, a play/pause button and a scrubber driven by `motion.seek(t)`.
  Sequences show their steps as blocks you can resize.
- **Save:** download `motion.json`. Under the dev server, also write it next to the source file via a
  small middleware, like `/api/generate` in `web/vite.config.ts`.
- **Port:** the web app is fixed at 5174 in `web/vite.config.ts`, which clashes with the portfolio.
  Make it overridable with `--port` and use 5175 for the studio while both run.

## 4. The Claude skill

`~/.claude/skills/svg-agent-animate`, the motion counterpart of `svg-agent-draw`. The draw skill
works because Claude looks at every render. Motion needs the same loop, over time.

1. Claude writes `motion.json` for a drawing.
2. `animate.sh design.xml motion.json <outDir>` compiles the drawing, loads it in headless Chrome
   (Playwright, channel `chrome`), calls `motion.seek(t)` at N evenly spaced times, and writes
   `frames.png`, a contact sheet of the frames, plus `onion.png`, every frame overlaid at low opacity.
3. Claude reads both images. The contact sheet shows the pose at each moment. The onion skin shows
   the arcs, where a detached part or a wrong pivot stands out as a smear in the wrong place.
4. Machine checks in the JSON result:
   - **Travel per part.** Too little reads as broken, too much as a lurch; the Homesteader's good
     range was 2–8px, 24px for the wave.
   - **Joint drift.** How far a limb's joint point moves from its anchor. Near zero means it stays attached.
   - **Unknown ids.**

Frame capture uses `seek`, not real time. Headless virtual time does not advance
`requestAnimationFrame` reliably, a lesson from the portfolio's lantern.

## 5. Export (later)

- **GIF / MP4:** the same `seek` frame capture, piped to ffmpeg. Alternatively, use HyperFrames
  (heygen-com/hyperframes), which renders HTML to MP4 and ships agent skills.
- **Dependency-free SVG:** bake the simple loops (`bob`, `swing`, `fade`) into SMIL
  `<animateTransform additive="sum">` through the existing emission path. SVG-Agent's `slideIn`
  already composes this way. Sequences and random blinks stay GSAP-only.

## Milestones

| # | Slice | Gate (falsifiable) |
|---|---|---|
| 1 | Format + schema + player | The four Homesteader scenes as `motion.json` reproduce the current portfolio motion: frame-diffed at 8 seek times per panel against `homesteaderMotion.js`, differing by under 1px of travel. |
| 2 | Portfolio switch-over | `homesteaderMotion.js` deleted; the portfolio looks the same; no console errors; off-screen panels stay frozen; reduced motion stays still. |
| 3 | Studio page | Open panel I, add `wag` to `fox-tail`, drag its pivot, save; the saved file replays identically in the player. Playwright e2e like `web/anim-e2e.ts`. |
| 4 | Claude skill | Given a new SVG-Agent drawing with no motion, the skill produces a `motion.json` whose frames show no detached parts (joint drift under 1px). |
| 5 | Export | 3s MP4 and GIF of panel IV; SMIL bake of `bob`/`swing` plays in a plain `<img>`. |

## Open questions

- **Scopper's rigs.** The vectorize lane says the ASA-V5 decomposition (Scopper) emits a
  `RiggedSubject` of named, alpha-masked parts (`src/vectorize/types.ts`). If that rig carries joint
  or parent data, the player could take pivots from it directly instead of inferring them with
  `joint`. Scopper's source is not in this checkout.
- **Where the verbs live.** Keep them in the player only, or also add an `<Motion>` block to MoonXML
  so one `design.xml` holds drawing and motion together? A separate `motion.json` keeps the
  compiler's byte-identical codec contract untouched and is the recommended start.
- **Is GSAP licensing fine for redistribution?** GSAP 3 is free for this use; confirm before
  publishing the player as a package.
