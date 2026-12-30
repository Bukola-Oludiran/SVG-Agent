# SVG Agent • Local film production

This record covers the working film tools. An animator directs a performance, plays the film and opens selected frames in OpenToonz. The project does not host a render service, distribute the film or train a voice model.

**Approved decision, 29 December 2026.** Give a compact film its own copy of the short voice recordings and their timing. The existing dialogue tools own the meaning of a take. The compact catalog owns a frozen copy for that film. Keep the mixed soundtrack for playback. One edit to a recording outside the project must never change an earlier film.

The alternative is to keep just the mix in the film and link back to a separate dialogue session for the parts. That saves the space of the short lines. It loses the original readings if the session moves. Prefer a separate library only if many films share long sessions or a recording may not be bundled. Use original lines and permitted stock voices. Keep model weights outside the project.

## System context

~~~mermaid
---
title: SVG Agent • System context • Make a local film
---
flowchart LR
  owner([Animator]) -->|Directs a take| system[SVG Agent • Film system]
  system -->|Local scene and sound| ot[OpenToonz • External editor]
  system -->|Local MP4| view[External video player]
  view -.->|Shows the film| owner
  ot -.->|Shows editable frames| owner
  key[Key • Solid arrows carry work. Dotted arrows show results. All links are local.]
~~~

## Containers

~~~mermaid
---
title: SVG Agent • Containers • Keep an editable film
---
flowchart TD
  person([Animator]) -->|Chooses local material| cli
  subgraph film[SVG Agent • Local production]
    cli[Node and TypeScript • Direction and drawing]
    proc[Python • Assembly and sound]
    cat[(SQLite • Compact take)]
    voices[Approved addition • Dialogue originals in the compact take]
    cli -->|Local process and files| proc
    proc -->|Local process • Draw frames| work[Node workers • SVG layers]
    work -.->|Pixels and records| proc
    proc -.->|Checked movie and records| cli
    cli -->|Writes records, sound and source| cat
    cat -.->|Reads selected exposures| cli
    cli -->|Saves one copy per recording| voices
    voices -->|Local data| cat
  end
  proc -->|Local video stream| encode[FFmpeg • External encoder]
  encode -.->|Encoded movie| proc
  cli -->|Local scene and assets| editor[OpenToonz • External editor]
  key[Key • Dashed box is the approved addition. Dotted arrows show results. All tools run locally.]
  style voices stroke-dasharray: 6 4
~~~

## Existing boundaries

- **Partitioning.** Construction owns anatomy, performance and paint. Film owns dialogue, timing and storage. Scene files under `examples/life` own the story and the camera. Change a character in construction and change a cut in its scene. This protects shared rules. Grouping all the code by shot would make independent short experiments easier and would duplicate those rules.
- **Deployment.** Release the CLI, workers and local scripts together. FFmpeg and OpenToonz are separate applications. A remote farm could share work across machines. It would require file transfer and version control across hosts. Reconsider if local rendering stops meeting the production schedule.
- **Style.** The engine uses local modules and a sequence of render, assembly and verification steps. A failed step can stop publication. The alternative is a single pass to a movie. It is simpler but makes recovery and reopening a shot harder.
- **Ownership.** `src/film/voice.ts` validates recordings and mouth cues. `src/film/storage` keeps source, digests, files and redraw requests. `examples/life/return/compact.mts` runs production. OpenToonz edits local copies. Previous revisions remain available.

## Follow one take

1. The animator selects a take with `storage produce`.
2. The CLI validates the take and checks free space. The local workers draw each exposure.
3. Python and FFmpeg assemble the movie. The CLI stores the records in SQLite.
4. The CLI redraws selected frames. A failed check stops delivery. Keep the previous film and resume from a verified source.
5. The animator watches the movie or restores a range with `storage shot`.

## Priorities

1. **Faithful playback and redraw.** Reopen a sample after moving the project. Check the picture hashes and audio samples against the originals. The main risk is a mouth that drifts from the recording.
2. **Bounded disk use.** Keep only short working sections and requested layers. Compare the catalog size with the full layer tree. Leave the engine reserve intact. Rebuilding layers takes time.
3. **Compatibility.** Read earlier takes without changing them. Check previous scene tests and an earlier archived shot.

Source evidence includes [compact production](COMPACT-TAKES.md), [dialogue sessions](DIALOGUE.md), `test/film-compact.test.ts` and `test/dialogue.test.ts`. No network link is required to draw, play or restore the film.

## Decision log

The previous chapters already use this local architecture. Dialogue sessions keep editable voice takes. Chapters VIII and IX keep an effects mix. On 29 December the owner chose “Approve the compact project with editable voice takes”. This covers keeping the local engine and saving each short voice recording and timing once in the compact project. The feature design and test cases have a separate review.
