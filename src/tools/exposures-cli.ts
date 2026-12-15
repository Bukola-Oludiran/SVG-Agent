import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { compileExposures, exposureBook, editExposures, startExposures } from '../characters/exposures'
import { layerInput } from '../illustration/layers'

export function exposuresCommand([action, file]: string[], flags: Record<string, string>) {
  if (!file || !flags.out) throw Error('illustration exposures init|edit|compile FILE --out NEW_DIRECTORY')
  const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
  const raw = readFileSync(file, 'utf8')
  let input: unknown
  if (action === 'init') {
    const project = layerInput(raw)
    if (flags.sheet) input = exposureBook(project, json(flags.sheet))
    else if (flags.layers)
      input = startExposures(
        project,
        flags.layers.split(','),
        Number(flags.fps ?? 24),
        flags.frames ? Number(flags.frames) : undefined,
      )
    else throw Error('Supply --sheet FILE or --layers ID,ID')
  } else if (action === 'edit' && flags.operation)
    input = editExposures(JSON.parse(raw), json(flags.operation))
  else if (action === 'compile') input = JSON.parse(raw)
  else throw Error('Choose init, edit --operation FILE or compile')
  const { book, project, revision, resolved } = compileExposures(input)
  const dir = flags.out
  mkdirSync(dir)
  for (const [name, data] of Object.entries({
    'source.exposures': book,
    'playback.project': project,
    report: { revision, fps: book.sheet.fps, frames: book.sheet.frames, resolved },
  }))
    writeFileSync(join(dir, name + '.json'), JSON.stringify(data, null, 2), { flag: 'wx' })
  console.log(
    JSON.stringify({ directory: dir, revision, frames: book.sheet.frames, layers: resolved.length }),
  )
}
