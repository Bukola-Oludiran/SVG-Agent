# Reuse artwork, materials and motion

A catalog holds approved local versions. A project places each version by its exact ID, version number and SHA-256 hash. The editor saves a copy of every linked source. Publishing another version does not modify a shot.

## Run the two-shot example

Run this command from the repository root with a new output directory.

```sh
node --import tsx scripts/catalog.mts out/temples
```

Compare `before.png`, `after.png` and `other.png`. In the east shot, the banner changes to turquoise and the lantern keeps its local blue paint. The west shot keeps the original flag and amber lamps. Both bells use the same rotation recipe. The script checks the incompatible anchor change, undo, redo and an independent offline reopen. See `report.json` for hashes, affected IDs and pins.

The example extracts the temple, bell, crane and whale from the original artwork for *The Wandering Bell*. The SVG files keep the gradients and groups needed by each crop. The bell track uses the original keys and a portable box pivot. The scenery comes from the Afterglow MoonXML example. The amber material sets two lamp fills. Catalog records include provenance and reuse notes.

## Search and register

```sh
node --import tsx cli.ts project search out/temples/edit --role architecture --style lacquer --tags wandering-bell --controls lantern,swing
node --import tsx cli.ts project search out/temples/edit --kind motion
```

Search uses exact matches. An entry must have all requested tags and controls. Each result includes a `pin` and preview metadata. The default catalog is the project's `catalog/` directory. Use `--catalog DIR` on register, search or instance to share a separate local catalog across projects. Initialize the project before registering its first entry.

To approve a new version, run `node --import tsx cli.ts project register DIR entry.json`. Use the raw `entry` object from an existing catalog record as a template. Give it a new version. The same ID and version cannot hold different content.

| Kind | Source and bindings |
| --- | --- |
| svg | Supply static SVG with bounds equal to its viewBox. Specify box anchors from 0 to 1, required rig IDs and palette slots mapped to explicit solid fills. The catalog renders a PNG. |
| material | Supply an array of slot and six-digit hex fill pairs. The preview shows swatches. |
| motion | Supply a MotionSpec with baked tracks. List targets and box pivot references in the rig. The preview lists channels and key counts. Presets, sequences and absolute pivots need conversion before registration. |

## Stage and inspect changes

1. Get the current revision with `node --import tsx cli.ts project inspect DIR`.
2. Save a request as JSON. Use a unique request ID and copy each complete pin from search. The following values in angle brackets are placeholders.

```json
{
  "action": "place",
  "revision": "<current revision>",
  "requestId": "place-gate-1",
  "instance": "gate",
  "shot": "west",
  "art": {"id":"temple","version":1,"hash":"<art hash>"},
  "material": {"id":"amber","version":1,"hash":"<material hash>"},
  "motion": {"id":"ring","version":1,"hash":"<recipe hash>"},
  "x": 108, "y": 30, "scale": 1
}
```

3. Run `node --import tsx cli.ts project instance DIR request.json`.
4. Read the returned comparison. Use its asset key and the staged revision to render `node --import tsx cli.ts project preview DIR --asset KEY --revision STAGED --out review.png`.
5. Publish with `node --import tsx cli.ts project commit DIR --revision STAGED` only after review.

For Studio, omit the shot. For a film, specify a shot ID. When shots share a project, placement copies that project for the selected shot. The position sets the upper-left corner of the source viewBox in document units. Imported IDs, paint references, anchors, tracks and pivots use an instance prefix such as `gate--bonsho`.

Use `project paint` on a named part to record a local fill. Material fills apply before local edits. To upgrade, send `action` set to `upgrade`, the revision, request ID, instance and a newer art pin. The operation preserves local fills and the motion recipe. Missing anchors, required rig IDs, palette slots or edited parts block the change. To detach, send `detach` with the revision, request ID and instance. This keeps the current shapes and motion and removes the catalog link. Use project undo or redo to move between published revisions.

MCP clients use `catalog.search` and `catalog.stage` on the bound project. Pass the request under `request`. Use `scene.preview` and `revision.commit` for review and publication. Catalog tools do not accept filesystem paths over MCP.

## Work offline

```sh
node --import tsx cli.ts project pack out/temples/edit --out out/travel
node --import tsx cli.ts project inspect out/travel
node --import tsx scripts/film-agent.mts package out/travel/project.json out/player
```

Open `out/player/film.html` for playback. Keep the full travel directory to preserve links, materials, motion and any VectorCraft master files. The package starts a fresh history at the selected revision. Standalone `project.json` carries the expanded art and animation. Upgrading to a new version requires access to that version. Mesh placement and replacement of artwork inside linked VectorCraft masters are outside this version.
