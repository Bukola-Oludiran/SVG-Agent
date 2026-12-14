import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { openReview } from './run.mts'
type Report = Awaited<ReturnType<Awaited<ReturnType<typeof openReview>>['run']>>

export async function writeViewer(out: string, trial = false) {
  const read = async (path: string) => JSON.parse(await readFile(path, 'utf8'))
  const score = trial ? await read(join(out, 'score.json')) : undefined
  const cases: string[] = score
    ? score.cases.map((c: { id: string }) => c.id)
    : ['']
  const cards = []
  let count = 0,
    approved = 0
  for (const id of cases) {
    if (id && !/^[a-f0-9]{16}$/.test(id)) throw Error('Invalid trial ID')
    const folder = join(out, id)
    const report: Report = await read(join(folder, 'report.json'))
    const image = async (path: string) => {
      if (!/^evidence\/[a-z0-9-]+\.png$/.test(path))
        throw Error('Invalid evidence path')
      return (
        'data:image/png;base64,' +
        (await readFile(join(folder, path))).toString('base64')
      )
    }
    count += report.checkedFrames
    approved += Number(report.repair.accepted)
    for (const issue of report.findings) {
      const attempt =
        report.repair.selected === issue.id
          ? report.repair.attempts.at(-1)
          : undefined
      cards.push({
        ...issue,
        caseId: id,
        shot: report.shot,
        offset: report.firstFilmFrame,
        before: await image(issue.image),
        after: attempt ? await image(attempt.image) : null,
        result: attempt
          ? {
              accepted: attempt.accepted,
              measured: attempt.measured,
              protected: attempt.protectedChanges,
              undo: attempt.undo,
              reasons: attempt.reasons,
              frames: attempt.comparisons.map((c) => c.frame),
              locks: attempt.comparisons
                .filter((c) => c.locked)
                .map((c) => c.frame),
            }
          : null,
      })
    }
  }
  const data = JSON.stringify({
    cards,
    count,
    approved,
    score: score?.all,
  }).replaceAll('<', '\\u003c')
  const template = await readFile(
    new URL('./viewer.html', import.meta.url),
    'utf8',
  )
  await writeFile(
    join(out, 'review.html'),
    template.replace('<!--data-->', () => data),
    { flag: 'wx' },
  )
}
