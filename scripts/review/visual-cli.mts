import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm } from '../../src/film/core'
import { openVisual, read, undoVisual } from './visual.mjs'
export function viewer(out: string) {
  const template = readFileSync(
    new URL('./visual-view.html', import.meta.url),
    'utf8',
  )
  const data = JSON.stringify({
    report: read(join(out, 'review.json')),
    plan: read(join(out, 'plan.json')),
  }).replaceAll('<', '\\u003c')
  writeFileSync(
    join(out, 'index.html'),
    template.replace('REVIEW_DATA', () => data),
    { flag: 'wx' },
  )
}
export async function visualCommand(
  mode: string,
  input?: string,
  out?: string,
  settings?: string,
) {
  if (!input || !out || !settings)
    throw Error('Supply film, new output path and a review plan or undo file')
  if (mode === 'visual-undo') {
    const film = undoVisual(parseFilm(read(input)), read(settings))
    writeFileSync(out, JSON.stringify(film), { flag: 'wx' })
    return
  }
  const studio = await openVisual()
  try {
    const report = await studio.run(read(input), read(settings), out)
    viewer(out)
    console.log(
      JSON.stringify({
        out,
        frames: report.before.frames.length,
        findings: report.before.findings,
        accepted: report.repair.accepted,
        reasons: report.repair.reasons,
      }),
    )
  } finally {
    await studio.close()
  }
}
