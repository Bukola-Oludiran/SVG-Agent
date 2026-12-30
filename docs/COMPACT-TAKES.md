# Compact film takes

Keep the action, renderer source, camera records, edited artwork and final movies. Draw the working layers when an artist needs them. This trades render time for storage. Compact mode uses the same detailed color drawing functions as the full render.

Use the SVG Agent root for these commands. This workflow was tested with Node 26.3.0, the checkout's locked packages, Python 3, FFmpeg and ffprobe. Node must provide `node:sqlite`. The equivalent skill command is `skills/svg-agent-animate/scripts/animate.sh storage`.

## Retime one answer

[The Bird Below](../examples/life/below/README.md) uses the `glass` camera. The `--answer-delay` value is the number of frames after the original cue. It can range from 0 to 12. Inspect the plan first. The edit keeps the original revision. It can reprint only the affected frames in the recorded range. Both cuts stay in place.

~~~sh
node --import tsx cli.ts construct below film --frame 790 --out Key
node --import tsx cli.ts storage produce --scene below --take Key/Take.json \
  --first 721 --last 900 --width 1920 --cels 1280 --effects --out Window
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6 --plan
node --import tsx cli.ts storage retake Window/Take.sqlite --base main --name late --answer-delay 6
node --expose-gc --import tsx examples/life/below/preview.mts Window/Take.sqlite late Look 773 867 1920
node --import tsx cli.ts storage shot Window/Take.sqlite --name late --frames 721-900 --out Edit --plan
~~~

Use a new revision name for every edit. The saved source must match the local renderer. A verified source export with its locked packages installed can use `node --import tsx scripts/storage.mts` in place of `node --import tsx cli.ts storage`. Preview a new take with the same frame numbers. The clip is independent of the catalog. Picture changes use fresh draws, including the frames where the original motion leaves. An artist’s PNG stays at its saved depth. If the edit would replace it, the command reports the frame and level and stops.

## Follow the shadow

[The Shadow Line](../examples/life/umbra/README.md) uses the `shadow` camera. The first print creates a valid take file. Request a layer or a range to limit the size of the edit. The `--effects` option adds a stereo mix and English captions. It needs NumPy and SciPy.

~~~sh
node --import tsx cli.ts construct umbra film --frame 623 --out Visor
node --import tsx cli.ts storage produce --scene umbra --take Visor/Take.json \
  --first 529 --last 738 --width 1920 --cels 1920 --effects --out Swing
node --import tsx cli.ts storage verify Swing/Take.sqlite --name main --frames 623 --levels Front,Crystal
node --import tsx cli.ts storage shot Swing/Take.sqlite --name main \
  --frames 612-643 --out Brim --plan
~~~

Check the estimate. Replace `--plan` with `--agent /path/to/OpenToonz/agent` to create the editable scene. For a moving shadow comparison, print the same exposure with `--pass lines`, `--pass flat` and `--pass color`. The compact film stores full color. The drawing source can reconstruct all three finishes for a character exposure. The film has no dialogue tracks.

## Direct the offer

[Two Lights for Goodbye](../examples/life/farewell/README.md) uses a 60-second film clock. The camera name is `signal`. Use a new folder for each output. The range below contains Oru’s complete selected line. Check the B in “back” and the release into the next vowel. `--effects` includes the synthetic dialogue, original train and lantern sounds, and English WebVTT captions. Install NumPy and SciPy for this option.

~~~sh
node --import tsx cli.ts construct farewell film --frame 612 --out Offer
node --import tsx cli.ts storage produce --scene farewell --take Offer/Take.json \
  --first 580 --last 639 --effects --width 1920 --cels 1920 --jobs 1 --out Reading
node --import tsx cli.ts storage verify Reading/Take.sqlite --name main --frames 612,616
node --import tsx cli.ts storage source Reading/Take.sqlite --name main --out Edit
node --import tsx cli.ts storage shot Reading/Take.sqlite --name main \
  --frames 580-639 --agent "$OT_AGENT" --out Spoken
~~~

The new `Edit/examples/life/farewell` folder contains `timing.json` and the three WAVs in `voices`. This export rebuilds zero picture levels. Compare the files with the originals. A full `restore` puts the isolated masters in `Voices`. It also rebuilds all 12 picture levels for every saved frame. Use `restore --plan` to see how much space this requires. For an OpenToonz excerpt, `shot` rebuilds only the selected drawings and cuts the stereo mix at the matching samples.

For the complete film, omit `--first` and `--last`. Use `--width 3840 --cels 1920 --batch 6 --crf 14`. To make a virtual Xsheet with the whole film, set `--agent "$OT_AGENT"`. The agent is the trusted local directory that contains `acting.py`. The exported sources include the rendering and storage scripts. Use the same Node version and locked dependencies. Treat any unfamiliar archive as data and review the source before you run it.

For a silent comparison, use `construct farewell silent` and select `--direction doubt` or `--direction concern`. Render frames 1–150 without `--effects` or `--agent`. Both performances start at film frame 421. Use the same setting with `construct farewell film` for the spoken turn. Keep each rendered performance in its own output folder.

## Render the lantern

[The Weight of a Star](../examples/life/lantern/README.md) uses the `lamp` camera folder, 1,440 exposures at 30 fps and twelve working levels. Choose the performance in `Take.json`. For a full film, set `OT_AGENT` to the trusted OpenToonz agent directory that contains `acting.py`. Omit `--agent` to defer the native project. The optional stereo effects need NumPy and SciPy.

~~~sh
node --import tsx cli.ts construct lantern film --frame 548 --out Deck
node --import tsx cli.ts storage produce --scene lantern --take Deck/Take.json \
  --width 3840 --cels 1920 --jobs 2 --batch 6 --crf 14 \
  --effects --agent "$OT_AGENT" --out Lantern
node --import tsx cli.ts storage verify Lantern/Take.sqlite --name main --frames 528,548,1074
node --import tsx cli.ts storage shot Lantern/Take.sqlite --name main \
  --frames 519-548 --agent "$OT_AGENT" --out Catch
~~~

Use `--jobs 1` on a smaller machine. The movie streams into checked segments. The catalog keeps the renderer, settings, records, hashes and requested project data. To check every generated layer, add `--verify-all` when you produce the movie. To estimate the space for a shot, add `--plan` to `storage shot`. Keep complete movies outside the catalog.

For a silent study use `aisle` or `wing`, frames 1–180. To match a film frame between 477 and 656, subtract 476. Use a revision for each alternate take.

~~~sh
node --import tsx cli.ts construct lantern aisle --frame 72 --load light --out Pose
node --import tsx cli.ts storage produce --scene lantern --take Pose/Take.json \
  --width 1920 --cels 1920 --name aisle-light --out Study
node --import tsx cli.ts storage retake Study/Take.sqlite --base aisle-light \
  --name aisle-heavy --load heavy
node --import tsx cli.ts storage retake Study/Take.sqlite --base aisle-heavy \
  --name wing-heavy --angle wing
node --import tsx cli.ts storage restore Study/Take.sqlite --name wing-heavy \
  --camera lamp --frames 52-72 --levels Front,Crystal --out Hands
~~~

A load edit updates the action record and reuses the drawings before contact. A lens change redraws the selected range and checks that each action is unchanged. The catalog shares levels that have the same bytes. A retake creates editable layers. The base movie stays with the original performance. Apply a painted overlay to the appropriate revision after these edits. Use the film performance for the full story and sound.

## Render the station

[The Last Passenger](../examples/life/station/README.md) uses the `main` camera, 1,110 frames at 30 fps and twelve editable levels. Start with a film drawing to get `Take.json`. Keep each output in a new directory. Use one worker and batches of six frames for this 4K performance. Set `OT_AGENT` to the local OpenToonz agent folder that contains `acting.py`.

```sh
node --import tsx cli.ts construct station film --frame 244 --out Handoff
node --import tsx cli.ts storage produce --scene station --take Handoff/Take.json \
  --first 239 --last 249 --width 640 --cels 640 --out Short --effects --verify-all
node --import tsx cli.ts storage shot Short/Take.sqlite --name main \
  --frames 239-249 --out Editable --plan
node --import tsx cli.ts storage shot Short/Take.sqlite --name main \
  --frames 239-249 --agent "$OT_AGENT" --jobs 1 --out Editable
```

The test above draws 132 layers. `--effects` adds mechanical sounds and keeps the full 48 kHz WAV in the catalog. `storage shot` uses the exact sound samples in the requested range. It renumbers the selected exposures locally in the Xsheet and keeps the film numbers on the PNG files. The camera defaults to `main`. For a Return Trip shot, give `--camera river`, `--camera tower` or `--camera close`.

```sh
node --import tsx cli.ts storage produce --scene station --take Handoff/Take.json \
  --width 3840 --cels 1920 --effects --agent "$OT_AGENT" --out Station
node --import tsx cli.ts storage retake Station/Take.sqlite --name release \
  --base main --release-delay 4 --jobs 1
node --import tsx cli.ts storage verify Station/Take.sqlite --name release \
  --frames 249-253 --levels Front,Rear --jobs 1
```

The full film can include a virtual Xsheet with `--agent`. Use `storage shot` to open a continuous range, or plan a complete restore before writing all the PNG files. Use `--release-delay 0..6` for the outgoing fingers and `--arrival-delay 0..4` for the landing. These settings change the action on the existing timeline. A retake can refresh an original effects track. It refuses a modified soundtrack or painted overlay. Start a new timing branch from the unpainted parent. The handoff study accepts release changes only. The turn has no timing edits.

## Make a new two-camera film

1. Create a new `Take.json` with the following settings. Keep any existing file for its own take.

```json
{"carrier":"oru","delay":0}
```

2. Run a short pickup in a new folder.

```sh
node --import tsx cli.ts storage produce --scene return --take Take.json \
  --first 36 --last 37 --angles river,tower --width 640 --cels 640 \
  --out Check --verify-all
```

3. Check both movies and the `checks` section of `Check/Production.json`. This test has four camera records and 32 layer drawings.
4. Run the full take.

```sh
node --import tsx cli.ts storage produce --scene return --take Take.json --out Film
```

`Film` contains the two checked MP4s, `Take.json`, `Production.json` and `Take.sqlite`. The movies stay outside the catalog. The default is 240 frames at 30 fps per view, 3840 × 2160 for the movie and 1920 × 1080 for the editable layers. The one-step command uses temporary sections, reads the completed encodes, checks the stored data and redraws the first and last frames from every camera before publishing. `--verify-all` redraws the complete take. Include time for this second pass.

Use `--jobs 1` for a lower memory load. The default is two workers. Allow space for temporary sections, a second copy of the current movie during assembly and a 1 GiB reserve. A few test frames can cost less as ordinary files because the first procedural revision includes the renderer.

## Restore only the needed work

```sh
node --import tsx cli.ts storage info Film/Take.sqlite
node --import tsx cli.ts storage restore Film/Take.sqlite --name main \
  --camera river --frames 36,52-60 --levels Rear,Front --out Pickup --plan
```

Check `fits`, `allocatedEstimate` and `available`. All sizes use bytes. The plan rounds each file to 4 KiB and adds a directory estimate. Space can change during the render. The default reserve is 1024 MiB. Use `--reserve-mib` to adjust it on save, retake, source export or restore. The output must be a new folder under an existing parent.

```sh
node --import tsx cli.ts storage restore Film/Take.sqlite --name main \
  --camera river --frames 36,52-60 --levels Rear,Front --out Pickup
```

Frames start at one. Both ends of a range are included. The eight Return Trip levels are `Sky`, `Spires`, `Bridge`, `Gate`, `Shadows`, `Rear`, `Front` and `Light`. Rear and Front refer to depth. The person in each level can change. A frame or level filter extracts drawings only. A camera filter alone also includes that camera's records and project files.

For both complete Return Trip scenes, restore the full take. Set `OT_AGENT` to the OpenToonz AI Studio agent directory containing `acting.py`. Run the last command only for a complete 240-frame pair of river and tower cameras.

```sh
node --import tsx cli.ts storage restore Film/Take.sqlite --name main --out Edit --plan
node --import tsx cli.ts storage restore Film/Take.sqlite --name main --out Edit
python3 examples/life/return/xsheet.py Edit "$OT_AGENT"
```

An imported OpenToonz project already contains its original scenes and Xsheets. A new compact movie carries the layer recipes and camera records. The Xsheet command builds the native projects from those records. Keep each `scenes` folder with its matching `inputs` folder. A partial pickup has no full Xsheet.

## Change a take

```sh
node --import tsx cli.ts storage retake Film/Take.sqlite --base main --name late --delay 6
node --import tsx cli.ts storage info Film/Take.sqlite --name late
node --import tsx cli.ts storage verify Film/Take.sqlite --name late --frames 41-78
```

For *The Return Trip*, set `--delay 0` through `--delay 6` to change the release. Set `--carrier ama` or `--carrier oru` to recast. It checks pose identity outside the handoff interval before reusing those drawings. It stores references only for changed layers, plus updated metadata. An old encode stays with its old take. A retake does not render a new movie. Render that movie separately with its new `Take.json`.

To save a paint correction, place just the edited PNGs in a new folder. Preserve relative names such as `Fix/river/inputs/Front.0055.png`.

```sh
node --import tsx cli.ts storage save Film/Take.sqlite --name ink --base late --overlay --from Fix
node --import tsx cli.ts storage restore Film/Take.sqlite --name ink \
  --camera river --frames 55 --levels Front --out Review
```

An overlay can replace existing numbered PNGs in camera inputs. It inherits all other drawings. Keep the procedural base for later timing changes. A retake stops if a required layer was painted. Restore a painted project with its existing scene. An original camera record describes the procedural drawing and will fail a fresh Xsheet hash check for an edited cell.

## Import an existing project

```sh
node --import tsx cli.ts storage save Archive.sqlite --name main --scene return \
  --from "The Return Trip/OpenToonz"
node --import tsx cli.ts storage verify Archive.sqlite --name main
```

| Scene | Input folder | Saving method |
| --- | --- | --- |
| `return` | `Take.json` and each camera's `records` and `inputs` | Rebuild and compare registered camera layers |
| `answer` | On the Sixth Stroke project | Rebuild registered layers and vector records |
| `passage` | Where the River Climbs project | Rebuild registered layers and vector records |
| `keeper` | The Last Minute of Night or a compatible collision study | Rebuild registered layers and vector records |
| `files`, the default | Any ordinary local file tree | Deduplicate exact blocks without drawing |

For the three earlier productions, use the parent of `Performance` and `OpenToonz`. The adapter also checks `Second Take/Changes` with `Second Take/OpenToonz`. Keep `Take.json` and `Settings.json` with each set of controls. Unknown files and drawings whose rebuilt bytes differ are stored as original bytes. `pinnedDifferences` lists the mismatches. This can make older projects larger. Check this list before estimating storage savings.

A full `save --base ID` describes a complete new tree. Paths missing from that input disappear in the child revision. Use `--overlay` for a partial paint edit. Keep the database outside every input tree. New revisions append inside a transaction. Existing revision names cannot be reused. Avoid symlinks and paths that differ only in case. File contents, directory names and the executable flag are preserved. The catalog does not preserve timestamps, extended attributes, ownership or links.

## Check and recover

- `verify --quick` checks the revision chain, source, and all selected stored files. It reports how many procedural drawings it skipped. A full `verify` redraws and checks the selected PNGs without keeping them on disk.
- A restore checks every length and SHA-256 digest, then reads the new files again before publishing. An error removes the private staging directory. A forced process stop can leave temporary files.
- Use `storage source` to export the archived renderer and package lock to an empty location. The checkouts use trusted local code. They never execute source read from a catalog. For a trusted export, use the reported Node version, platform and architecture, install the locked dependencies and rerun the command from that folder.

```sh
node --import tsx cli.ts storage source Archive.sqlite --name main --out SavedEngine
project_dir="$(pwd)"
cd SavedEngine
npm ci
node --import tsx scripts/storage.mts verify "$project_dir/Archive.sqlite" --name main
```

Source exports contain the standalone storage commands, movie renderer and Xsheet builder. Native programs and installed packages are separate. A renderer or platform change can alter PNG bytes. Keep original projects until a full restore and playback check succeeds. Back up the closed catalog separately. No storage command deletes earlier releases or compacts away revisions.

## Recover an interrupted save

If a stopped save left a rollback journal, a read-only check can report that the database needs a write. Keep the catalog and its matching `-journal` file together. Close other writers. Use the installed CLI on a trusted local catalog.

```sh
node --import tsx cli.ts storage recover Film/Take.sqlite --out Recovered
node --import tsx cli.ts storage verify Recovered/Take.sqlite --name main
```

Recovery copies both files into a new directory, lets SQLite roll back the unfinished transaction and checks database integrity, revision hashes and stored bytes. It leaves the interrupted files intact. It reports procedural drawings under `skipped`. Use a full `verify` for each revision you need. This command handles the engine’s rollback journal format. It cannot reconstruct missing files or an unfinished first revision.

## Low-level render options

`movie.py --compact` keeps the encoded movies, `Take.json` and camera records with layer sizes. Temporary sections go away when the job exits normally. Supply an explicit `--cache` path for resumable sections. Keep that path outside the take. With `storage save --scene return --virtual` the records stand in for the unmaterialized PNGs. Other files in the input, including any movies, become stored data. Use `storage produce` to keep one copy of each movie outside the database.

For a measured rebuild of an existing project, `render.mts` accepts `compact` after the two widths. This emits the same raw movie pipe and record layout as the original full render, without writing the PNGs. A trusted independent render of the exact same take and build may supply `--proof DIR` on import. The importer checks the full records and compares each existing cel against the independent digest. Without a proof it redraws the originals during save. Do not use a copy of the old records as proof.
