import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { fingerprint } from '../../src/film/continuity/schema'
const ratings = ['clear', 'minor', 'major', 'critical'] as const
const ballot = z
  .object({
    run: z.string().uuid(),
    reviewer: z.string().trim().min(1).max(80),
    ratings: z.record(z.enum(ratings)),
  })
  .strict()
const load = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const [mode, root, out, ...files] = process.argv.slice(2)
if (!root || !out || !['packet', 'compare'].includes(mode ?? ''))
  throw Error(
    'Supply packet <trial> <new folder> or compare <trial> <output.json> <ballots...>',
  )
const completed = load(join(root, 'complete.json'))
const ids: string[] = completed.reports.map((x: { id: string }) => x.id)
if (
  ids.length !== 120 ||
  new Set(ids).size !== 120 ||
  ids.some((id) => !/^[a-f0-9]{20}$/.test(id))
)
  throw Error('Invalid trial')
if (mode === 'packet') {
  mkdirSync(out)
  const clips: { id: string; paths: string[]; shutter: boolean }[] = []
  for (const { id, hash } of completed.reports) {
    const review = load(join(root, id, 'review.json'))
    if (fingerprint(review) !== hash) throw Error('Changed report')
    const frames = review.before.frames as number[]
    if (frames.length !== 12 || frames.some((f, i) => f !== i))
      throw Error('Incomplete clip')
    const paths = frames.map((f) => {
      const file = id + '-' + f + '.png'
      copyFileSync(join(root, id, 'before', f + '.png'), join(out, file))
      return file
    })
    const plan = load(join(root, id, 'plan.json'))
    if (fingerprint(plan) !== review.plan) throw Error('Changed brief')
    clips.push({
      id,
      paths,
      shutter: plan.intent.some((i: { kind: string }) => i.kind === 'blackout'),
    })
  }
  const html = readFileSync(new URL('./severity.html', import.meta.url), 'utf8')
  writeFileSync(
    join(out, 'index.html'),
    html.replace('PACKET_DATA', () =>
      JSON.stringify({ run: completed.run, clips }).replaceAll('<', '\\u003c'),
    ),
  )
} else {
  const score = load(join(root, 'score.json'))
  if (score.run !== completed.run) throw Error('Stale scores')
  const ballots = files.map((f) => ballot.parse(load(f)))
  if (
    ballots.length < 2 ||
    new Set(ballots.map((b) => b.reviewer)).size !== ballots.length
  )
    throw Error('Need at least two distinct independent reviewer codes')
  for (const b of ballots)
    if (
      b.run !== completed.run ||
      Object.keys(b.ratings).length !== ids.length ||
      ids.some((id) => !Object.hasOwn(b.ratings, id))
    )
      throw Error('Incomplete or unrelated ballot')
  const automatic = new Map<string, number>(
    score.results.map(
      (x: { id: string; severity: (typeof ratings)[number] }) => [
        x.id,
        ratings.indexOf(x.severity),
      ],
    ),
  )
  const comparisons = ballots.map((b) => {
    const counts = ratings.map(() => ratings.map(() => 0))
    let exact = 0,
      distance = 0
    for (const id of ids) {
      const predicted = automatic.get(id),
        actual = ratings.indexOf(b.ratings[id]!)
      if (predicted === undefined || predicted < 0)
        throw Error('Missing severity')
      const row = counts[predicted]!
      row[actual] = row[actual]! + 1
      exact += Number(actual === predicted)
      distance += Math.abs(actual - predicted)
    }
    return {
      reviewer: b.reviewer,
      clips: ids.length,
      exactAgreement: exact / ids.length,
      meanAbsoluteDifference: distance / ids.length,
      rowsAutomaticColumnsReviewer: counts,
    }
  })
  writeFileSync(
    out,
    JSON.stringify({ run: completed.run, ratings, comparisons }, null, 2),
    { flag: 'wx' },
  )
}
