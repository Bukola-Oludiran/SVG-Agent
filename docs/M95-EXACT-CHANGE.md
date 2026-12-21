# M95 · Exact Change

An original 60-second SVG-Agent short. A conductor in a rainy Lagos danfo
gets an unusual request. One small coin comes back in a very heavy parcel.

## Watch and edit

Play `Exact-Change.mp4` with optional English captions. The silent picture
uses the same frames. In the studio archive, open `offline/film.html` and
press **Play** to enable audio. Keep `player.js` beside the HTML file.
The player can open `sound-film.json` or either silent Film v1 file.
Each shot has its own Motion Studio JSON and SVG. Use the JSON for motion
and visibility. The SVG holds the drawing bank, including alternate poses.

The [shot board](../examples/performance/phase-7/exact-change/board.json)
uses local camera keys in 960 × 540 drawing units. The builder converts
centers to 1920 × 1080 film pixels. Times below are half-open frame ranges
at 24 fps. Cuts carry attention from the eyes to the prop and back.

| Global frames | Shot | What to inspect |
| --- | --- | --- |
| 0–143 | Stop | Headlights, rain, the Yaba sign and the arriving yellow bus |
| 144–335 | Visitor | A vertical slit unfolds into the passenger. Four arms follow at different times. |
| 336–503 | Handoff | Both grips meet the notched star coin on frame 420. The near thumb covers its edge. |
| 504–695 | Fare | The machine descends, the coin turns edge-on and the finger presses the switch. |
| 696–793 | Catch | The parcel drops through the chute. Two palms take the load at 782. Sleeves fold and the face tightens. |
| 794–859 | Shock | The bus pitches on its suspension. |
| 860–935 | Recover | The conductor strains and raises the parcel. |
| 936–1127 | Unpack | The lid comes off. Two sheets of packing paper reveal the same coin. |
| 1128–1319 | Question | The conductor looks up and asks for a smaller coin. Wait for the blink. |
| 1320–1439 | Sting | The suspension settles and kicks once more under the title. |

## Performance review

A fresh Codex reviewer saw anonymous sheets from the silent board. The
reviewer recognized the returned coin before the title appeared. The first
grip looked like a wristwatch. The character seemed pleased to receive the
box. The bus movement seemed unrelated. The coin appeared to stand on the
rim after the overhead view.

The revision adds an overlapping thumb, an entrance for the fare machine,
a clenched mouth, a sweat drop and impact accents. The cut to the suspension
comes 18 frames earlier. The coin now lies flat on the paper. The same
reviewer read the weight, the conductor’s exasperation and the deadpan
blink in the second set of sheets. The machine's origin and whose fare the
man pays still admit different readings. A single model reviewer reading
frames cannot establish how a human audience will respond at full speed.

This is stylized cutout animation. The passenger uses a pulsing throat
jewel for speech. The conductor uses mouth drawings selected from the
speech timing. The sleeves use two moving links with drawn crease marks.
The grip probes do not establish finger pressure or the weight of an
object. The timed board and shot proofs were reviewed as still sequences.
The soundtrack was checked separately. The visual review did not include
a supervised real-time screening of the full film.

## Revision and cost

The M93 [receipt](../examples/performance/phase-7/exact-change/receipt.json)
moves two visibility keys from 1277 to 1283. The reopening stays at 1286.
The comparison blink lasts three frames instead of nine. The near sleeve
band changes from yellow to coral in the question shot only. The source
now supplies production names for the inherited attachment, prop and
weather. Earlier journals retain their original approval digests.

The main cut retains the longer deadpan pause and the yellow costume
stripe. This is the production choice. No independent vote selected a cut.
The side-by-side file shows the main cut on the left and the alternative on
the right at half speed. It is silent to make the timing easy to compare.

The alternate required one 192-frame encode and 192 reverse checks.
Nine shots, or 1,248 frames, reused their encodes. The comparison saved
86.7% of a second full picture render by frame count. Before compression
59 frames differ, from 1261 through 1319. The stripe is outside the
opening close-up. Both cuts use the same AAC packets. Undo restored the
original Film JSON exactly. No measured labor or audience score follows
from the frame savings.

## Checks and limits

- [Delivery report](../examples/performance/phase-7/exact-change/delivery.json).
  Both videos have 1,440 presentation times at 24 fps. All 1,632 original
  and alternate captures matched their reverse seeks. This is PNG parity
  in the local Chromium build. The half-size preview exposed raster cache
  differences. The master follows the existing `--fresh-svg` capture method.
- [Paint checks](../examples/performance/phase-7/exact-change/contacts.json).
  The offline player completed 345 paired observations. Both named layers
  had paint under every probe. Maximum screen gap was below 0.00007 px.
  Both thumbs count on frame 420. These checks cover the pass, catch
  and recovery. Inspect the switch and the edges of the wrapping separately.
- The offline package played with networking disabled. The rain uses the
  global frame at each cut. The two cuts share camera timing and sound.
  The stereo mix has 2,880,000 samples per channel at 48 kHz with no clipped
  samples. The clean music, rain and effects stems contain no dialogue.

## Source and use notes

All characters, signs, props, dialogue and vector artwork were authored for
this short. The score, percussion, rain, engine, coin and impact sounds are
locally synthesized. The three recordings use the stock Kokoro v1.0 voices
`am_onyx` and `af_heart`. No personal voice samples were supplied. The
voices are synthetic performances. A Lagos dialect performance has not
been validated. Use the separate dialogue stem to replace the recordings.

The [voice directory](../examples/performance/phase-7/exact-change/voice/)
contains mono 48 kHz recordings and token timing estimates. See the
[existing Kokoro source and setup notes](../examples/dialogue/voices/notes.md).
The optional `scripts/change/record.py` takes the same pinned model, voice
bank and a fresh destination. No model or bank is included. The recordings
are enough to regenerate the mix. Keep project and dependency notices with
redistributed builds.

## Rebuild in SVG-Agent

Use the checkout with npm dependencies, Playwright Chromium, FFmpeg,
ffprobe and Python 3.11 or later with NumPy and SciPy. Use a new output
directory. Run the commands in order from the repository root.

```sh
D=out/exact-change
python3 scripts/change/sound.py "$D"
node --import tsx scripts/change/build.mts "$D"
node --import tsx scripts/change/render.mts "$D" board
node --import tsx scripts/film-agent.mts package "$D/sound-film.json" "$D/offline"
node scripts/change/inspect.mjs "$D"
node --import tsx scripts/change/poster.mts "$D"
node --import tsx scripts/change/render.mts "$D" master
python3 scripts/change/deliver.py "$D"
node_modules/.bin/vitest run test/exact-change.test.ts test/retake.test.ts
```

Use `source.json` and `journal.json` with the M93 retake tools. The two
Film JSON files separate the locked picture from the trial. The release
folder contains the MP4s, captions and poster. Keep the renders outside
version control. Rebuild the full output in a new directory after source
edits so old shot encodes cannot enter a new delivery.
