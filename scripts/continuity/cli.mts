import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm, totalFrames, type FilmProject } from '../../src/film/core'
import { inspectSequence } from '../../src/film/continuity/inspect'
import { sequenceSchema, fingerprint } from '../../src/film/continuity/schema'
import { ProjectStore } from '../../src/project/store'
import { continuityReport } from '../../src/film/revisions'
import { previewFrames } from '../../src/film/preview'
import { digest } from '../../src/project/exchange'

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
export async function command(
  mode: string,
  input: string | undefined,
  out: string | undefined,
  args: string[],
) {
  if (!input || !out)
    throw Error('Expected input and destination or preview revision')
  if (mode === 'continuity-apply') {
    if (args.length) throw Error('Unexpected apply arguments')
    console.log(JSON.stringify(new ProjectStore(input).applyContinuity(out)))
    return
  }
  const preview = mode === 'continuity-preview'
  if (!preview && mode !== 'continuity-check')
    throw Error('Unknown continuity operation')
  const images = args.at(-1) === '--images'
  if (images) args.pop()
  if (args.length > 1 || (preview && !args.length))
    throw Error('Expected one JSON file, optionally followed by --images')
  const spec = args[0] ? read(args[0]) : undefined
  mkdirSync(out)
  const write = (file: string, value: unknown) =>
    writeFileSync(join(out!, file), JSON.stringify(value), { flag: 'wx' })
  const store = new ProjectStore(input)
  const staged = preview ? store.stageContinuity(spec) : undefined
  const film = staged ? store.export(staged.revision) : parseFilm(read(input))
  if (!('shots' in film)) throw Error('Expected a film')
  const sequence = sequenceSchema.parse(
    staged
      ? store.sequence(staged.revision)
      : (spec ?? { version: 1, filmId: film.id, rules: [] }),
  )
  const report = inspectSequence(film, sequence)
  write('sequence.json', sequence)
  write('report.json', {
    ...report,
    filmHash: fingerprint(film),
    legacy: continuityReport({ ...film, audio: undefined }),
  })
  if (staged) {
    write('preview.film.json', film)
    write('impact.json', staged)
  }
  const evidence: { frame: number; file: string; sha256: string }[] = []
  if (images) {
    const base = staged?.undo ? store.export(staged.undo) : undefined
    const frames = new Set<number>()
    function include(f: FilmProject, all: boolean) {
      const cuts = inspectSequence(f, sequence).cuts
      for (const c of cuts)
        if (all || c.rules.length)
          for (
            let frame = Math.max(0, c.frame - 6);
            frame < Math.min(totalFrames(f), c.frame + 6);
            frame++
          )
            frames.add(frame)
    }
    include(film, !sequence.rules.length)
    if (base && 'shots' in base) include(base, !sequence.rules.length)
    async function render(f: FilmProject, label: string) {
      const list = [...frames].sort((a, b) => a - b)
      while (list.length) {
        const requests = list
          .splice(0, 100)
          .map((frame) => ({ frame, mode: 'final' }))
        let i = 0
        for await (const { bytes } of previewFrames(
          { ...f, audio: undefined },
          { width: 640, requests },
        )) {
          const frame = requests[i++]!.frame
          const file = label + '-' + frame + '.png'
          writeFileSync(join(out!, file), bytes, { flag: 'wx' })
          evidence.push({ frame, file, sha256: digest(bytes) })
        }
      }
    }
    if (base && 'shots' in base) await render(base, 'before')
    await render(film, staged ? 'after' : 'actual')
    write('images.json', evidence)
  }
  console.log(
    JSON.stringify({
      out,
      revision: staged?.revision,
      undo: staged?.undo,
      findings: report.findings.length,
      unassessed: report.cuts.filter((c) => c.status === 'unassessed').length,
      images: evidence.length,
    }),
  )
}
