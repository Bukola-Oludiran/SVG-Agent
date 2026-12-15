import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runBenchmark } from '../illustration/benchmark'

export function benchmarkCommand(args: string[], flags: Record<string, string>) {
  const [, a, b] = args
  if (!a || !b || args.length !== 3 || !flags.plan || !flags.out)
    throw Error(
      'Use illustration benchmark reference.svg candidate.svg --plan plan.json --out directory [--review review.json]',
    )
  const read = (file: string) => readFileSync(file, 'utf8')
  const directory = resolve(flags.out)
  for (const file of ['index.html', 'benchmark.json', 'review.json'])
    if (existsSync(join(directory, file)))
      throw Error('Choose a fresh output directory. Existing benchmark files are preserved.')
  const data = runBenchmark(
    read(a),
    read(b),
    JSON.parse(read(flags.plan)),
    flags.review ? JSON.parse(read(flags.review)) : undefined,
  )
  const { report } = data
  // Never embed input SVG or interpret reviewer text as HTML.
  const template = readFileSync(new URL('./illustration-benchmark.html', import.meta.url), 'utf8')
  const payload = JSON.stringify(data).replaceAll('<', '\\u003c')
  const html = template.replace('/*BENCHMARK_DATA*/', () => payload)
  mkdirSync(directory, { recursive: true })
  const save = (name: string, body: string) => writeFileSync(join(directory, name), body, { flag: 'wx' })
  save('index.html', html)
  save('benchmark.json', JSON.stringify(report, null, 2) + '\n')
  save('review.json', JSON.stringify(report.review, null, 2) + '\n')
  console.log(
    JSON.stringify({ directory, status: report.status, pending: report.pending, revise: report.revise }),
  )
}
