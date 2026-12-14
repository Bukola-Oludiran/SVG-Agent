import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { ProjectStore } from '../../src/project/store'
import { mixSound } from '../../src/film/audio'
import { toWav } from '../film-audio.mjs'
import { openRenderer } from './renderer.mts'

type Result = Awaited<ReturnType<ProjectStore['previewDirection']>>
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const png = (b: Buffer) => 'data:image/png;base64,' + b.toString('base64')
export function renderReview(
  result: Result,
  store: ProjectStore,
  archive = false,
) {
  let packet
  if (result.status === 'clarify') {
    const { images, ...report } = result
    packet = { report, images: images.map(png) }
  } else if (result.status === 'ready') {
    const { before, after, approval, ...report } = result
    const sound = result.plan.actions.some((a) => a.kind === 'sound')
      ? [result.metrics.request.revision, result.preview].map((id) => {
          const film = store.export(id)
          if (!('shots' in film) || !film.audio) throw Error('Missing audio')
          return (
            'data:audio/wav;base64,' +
            toWav(mixSound(film, film.audio)).toString('base64')
          )
        })
      : undefined
    packet = {
      report,
      images: before.map((b, i) => [png(b), png(after[i]!)]),
      receipt: archive ? undefined : { preview: result.preview, approval },
      sound,
    }
  } else return { report: result }
  const html = readFileSync(
    new URL('./view.html', import.meta.url),
    'utf8',
  ).replace('__PACKET__', () =>
    JSON.stringify(packet).replaceAll('<', '\\u003c'),
  )
  return { report: packet.report, html }
}

export async function command(
  mode: string,
  path?: string,
  input?: string,
  extra: string[] = [],
) {
  if (!path || !input) throw Error('Expected store and file or revision')
  const store = new ProjectStore(path)
  if (mode === 'direction-init')
    return console.log(store.init(readFileSync(input, 'utf8')).revision)
  if (mode === 'direction-scene')
    return console.log(
      JSON.stringify(store.directionScene(read(input)), null, 2),
    )
  if (mode === 'direction-apply')
    return console.log(store.approveDirection(read(input)))
  if (mode === 'direction-undo')
    return console.log(store.move(input, 'undo').revision)
  if (mode === 'direction-export') {
    if (!extra[0]) throw Error('Expected destination')
    writeFileSync(extra[0], JSON.stringify(store.export(input)), { flag: 'wx' })
    return
  }
  const [params, destination] = extra
  if (mode !== 'direction-preview' || !params || !destination)
    throw Error('Expected direction-preview STORE PROFILE REQUEST OUTPUT')
  const renderer = await openRenderer()
  try {
    const result = await store.previewDirection(
      read(input),
      read(params),
      renderer.capture,
    )
    const { report, html } = renderReview(result, store)
    mkdirSync(destination)
    writeFileSync(
      join(destination, 'report.json'),
      JSON.stringify(report, null, 2),
    )
    if (html) writeFileSync(join(destination, 'index.html'), html)
    console.log(result.status, destination)
  } finally {
    await renderer.close()
  }
}
