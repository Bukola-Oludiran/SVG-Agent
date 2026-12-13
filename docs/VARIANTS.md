# Export interactive SVG cards

The example reuses one fox rig and two actions for 20 offline cards. The export needs the checkout, npm dependencies, Playwright Chromium and an installed font. The example uses Arial. If Arial is missing, set `text.font` in a copy of `tea.json` to a local family such as DejaVu Sans. Keep the copy beside the source files.

## Make the cards

From the checkout, run the following command with a new output directory.

```sh
npm run variants -- examples/repertoire/tea.json examples/repertoire/greetings.json tea-cards
```

1. Open `tea-cards/index.html` in a browser with JavaScript enabled.
2. Choose a greeting. Check the caption, cuff, cup color and emblem.
3. Select **Wave**. The paw should rise, move from side to side and settle.
4. Select **Cancel** during a new wave. The arm should ease back to idle.
5. Enable reduced motion in the operating system. The card should show the first idle pose with both buttons disabled.

Each card also works on its own. For example, `tea-cards/ada/index.html` contains the artwork, timing and player. It needs no server. Fonts are local to the viewing device. Recheck text layout if you change devices. Use `wave.project.json` in Motion Studio to inspect the wave. The companion `idle.motion.json` uses the same art.

## Prepare a batch

Keep the trusted template separate from the rows. The template names a static SVG, character profile, two recipes and the frame where the wave starts its return. These files must be beside the template. [The performance guide](REPERTOIRE.md) explains the joint and hand roles.

- Set `palettes` to named maps of SVG IDs and six-digit fill colors. Only solid fills on supported shapes can change.
- Set `product.target` to an existing path. Supply approved path data in `product.paths`. The example swaps cup emblems. It cannot replace arbitrary groups or change a grip.
- Set `text` to a new caption ID, center x, baseline y, width and height limits, font family, size and fill. Use SVG document units. The exporter adds a single text node after solving the poses. Apply VectorCraft edits to the source before adding the caption. The project exchange format excludes text.
- Use baked rotation tracks on the same SVG targets with matching pivots and track order. Both clips must start and finish at the same pose. The exporter solves each recipe once.

Use a separate JSON file for 1 to 1,000 rows. For example, this batch exports one greeting.

```json
{
  "version": 1,
  "items": [
    {"id":"ada","text":"Tea for Ada","palette":"tide","product":"moon"}
  ]
}
```

Use unique folder IDs of up to 48 lowercase ASCII letters, digits and hyphens. Start each ID with a letter. Use printable ASCII for the caption, up to 160 characters. The exporter measures its actual bounds in Chromium. It rejects text that exceeds the slot or viewport.

## Inspect failures

Read `report.json`. The row index starts at zero. Each accepted row includes its relative path, measured caption size and SHA-256 hashes for its page, SVG, shared timing and protected source. The protected hash covers the serialized source with the approved values restored. The unit test independently removes the caption and restores each declared slot in all 20 exports before comparing layer content.

An invalid template stops the run. A bad row produces an error and the next row still runs. A run with failed rows exits with status 1. Check the report before distributing the gallery. Submit corrected rows to a fresh output directory. Existing output directories are never reused.

## Embed a player

Import `createMascot` from `svg-agent/motion/interactive`. Mount a trusted SVG and pass its SVG asset, `{idle, wave, returnAt}` and an optional state callback. Both clips are MotionSpec documents. `returnAt` is in seconds. Call `wave()` to start and `cancel()` to return early. A rejected trigger returns false. Call `destroy()` before removing the surface.

The controller ignores repeated triggers during a wave or return. A cancellation blends from the current joint pose to rest over 360 ms. The clock stops offscreen and in hidden tabs. Reduced motion clears the active gesture. Disabling it starts idle again.

## Reproduce the checks

```sh
npm test -- test/variants.test.ts
npm run e2e -- e2e/variants.spec.ts
```

The browser tests cover local files, hidden artwork, reduced motion, resize, cancellation, duplicate IDs, invalid paths, overflow and unavailable fonts. They do not assess whether the gesture reads clearly to an audience.
