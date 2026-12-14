import { movie } from './movie.mts'
import { join } from 'node:path'
import {
  atomic,
  readJson,
  openPackage,
  repack,
  restoreStem,
} from '../../src/film/delivery/package'
import { reviseDelivery } from '../../src/film/delivery/plan'
import { openRenderer } from './render.mts'
import { resume } from './resume.mts'
import { rehearsal } from './rehearsal.mts'
import { library, pack, verify } from './offline.mts'
import { sheets } from './sheets.mts'
import { mkdirSync } from 'node:fs'

export async function command(
  mode: string,
  root?: string,
  out?: string,
  args: string[] = [],
) {
  if (!root) throw Error('Expected package directory')
  if (mode === 'delivery-init') return console.log(rehearsal(root).revision)
  if (mode === 'delivery-verify') return console.log(verify(root))
  if (mode === 'delivery-inspect') {
    const {
      revision,
      library,
      chunks,
      manifest: { stems },
    } = openPackage(root)
    return console.log(
      JSON.stringify({ revision, library, chunks, stems }, null, 2),
    )
  }
  if (!out) throw Error('Expected a destination or recovery WAV')
  if (mode === 'delivery-restore') return console.log(restoreStem(root, out))
  if (mode === 'delivery-pack') return console.log(await pack(root, out))
  const d = openPackage(root)
  if (mode === 'delivery-library') {
    mkdirSync(out)
    atomic(join(out, 'library.html'), library(d))
    return console.log(d.revision)
  }
  if (mode === 'delivery-edit' && args[0]) {
    const { result, affected, rebuild } = reviseDelivery(d, readJson(args[0]))
    const next = repack(root, out, result)
    return console.log(
      JSON.stringify({ revision: next.revision, affected, rebuild }),
    )
  }
  if (mode === 'delivery-sheets' && args[0])
    return console.log(sheets(d, out, args[0], Number(args[1] ?? 62)))
  if (mode === 'delivery-resume' || mode === 'delivery-movie') {
    const renderer = await openRenderer(d)
    try {
      const result = await resume(d, out, renderer)
      if (mode === 'delivery-movie') {
        if (!args[0] || !result.complete)
          throw Error('Expected complete render and new video directory')
        await movie(root, d, out, result.index.frames, args[0])
      }
      console.log(
        JSON.stringify({
          revision: d.revision,
          complete: result.complete,
          metrics: result.metrics,
        }),
      )
    } finally {
      await renderer.close()
    }
    return
  }
  throw Error('Check arguments in docs/DELIVERY.md')
}
