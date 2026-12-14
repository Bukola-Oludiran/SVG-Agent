// This process receives only the input directory. It has no scoring key.
import {
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import { inspectSequence } from '../../src/film/continuity/inspect'
import { ProjectStore } from '../../src/project/store'
import { digest } from '../../src/project/exchange'
import { fingerprint } from '../../src/film/continuity/schema'
const [dir, out] = process.argv.slice(2)
if (!dir || !out) throw Error('Expected input directory and output file')
const results = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((file) => {
    const text = readFileSync(join(dir, file), 'utf8')
    const info = { id: file.slice(0, -5), hash: digest(text) }
    try {
      const input = JSON.parse(text)
      const film = parseFilm(input.film)
      const { findings, cuts } = inspectSequence(film, input.sequence)
      let repaired = false,
        failure: string | undefined
      const rule = findings.find((f) => f.proposal)?.rule
      if (rule) {
        const root = mkdtempSync(join(tmpdir(), 'continuity-'))
        try {
          const store = new ProjectStore(join(root, 'data'))
          const { revision } = store.init(JSON.stringify(film))
          const p = store.stageContinuity({
            revision,
            sequence: input.sequence,
            edit: { operation: 'repair', rule },
            requestId: info.id,
          })
          const candidate = store.export(p.revision)
          if (
            !('shots' in candidate) ||
            inspectSequence(candidate, input.sequence).findings.length ||
            fingerprint([
              candidate.projects,
              candidate.audio,
              candidate.shots[0],
            ]) !== fingerprint([film.projects, film.audio, film.shots[0]])
          )
            throw Error('Changed protected state')
          store.applyContinuity(p.revision)
          repaired =
            store.move(p.revision, 'undo').revision === revision &&
            fingerprint(store.export()) === fingerprint(film)
        } catch (e) {
          failure = String(e)
        } finally {
          rmSync(root, { recursive: true, force: true })
        }
      }
      return {
        ...info,
        findings,
        repaired,
        failure,
        unknown: cuts.some((c) => c.status === 'unassessed'),
      }
    } catch (e) {
      return {
        ...info,
        findings: [],
        unknown: true,
        repaired: false,
        failure: String(e),
      }
    }
  })
writeFileSync(out, JSON.stringify(results, null, 2), { flag: 'wx' })
