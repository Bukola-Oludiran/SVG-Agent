import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import {
  compilePerformance,
  MissingArt,
} from '../../src/characters/performance'
import { ProjectStore } from '../../src/project/store'
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
export function command(
  mode: string,
  input: string | undefined,
  out: string | undefined,
  args: string[],
) {
  if (!input || !out)
    throw Error('Expected a source and destination or preview revision')
  const store = new ProjectStore(input)
  if (mode === 'acting-apply') {
    if (args.length) throw Error('Unexpected apply arguments')
    console.log(JSON.stringify(store.applyActing(out)))
    return
  }
  if (args.length !== 1 || !['acting', 'acting-preview'].includes(mode))
    throw Error('Expected an acting sheet or preview request')
  const raw = read(args[0]!)
  mkdirSync(out)
  const write = (name: string, value: unknown) =>
    writeFileSync(join(out!, name + '.json'), JSON.stringify(value), {
      flag: 'wx',
    })
  try {
    if (mode === 'acting') {
      const { film, sheet, impact } = compilePerformance(
        parseFilm(read(input)),
        raw,
      )
      write('film.project', film)
      write('acting', sheet)
      write('impact', impact)
      console.log(
        JSON.stringify({
          out,
          frames: impact.verifiedFrames,
          bakeHash: impact.bakeHash,
        }),
      )
    } else {
      const result = store.stageActing(raw)
      if (!result.revision) throw new MissingArt(result.missingArt!)
      write('impact', result)
      write('acting', store.inspectActing(result.revision).sheet)
      write('film.project', store.export(result.revision))
      console.log(
        JSON.stringify({ out, revision: result.revision, undo: result.undo }),
      )
    }
  } catch (e) {
    if (e instanceof MissingArt) write('missing-art', e.requests)
    throw e
  }
}
