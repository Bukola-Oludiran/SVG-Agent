import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { mount, sampleFrame } from './trace-cli.mts'
import { parseTrace } from '../../src/film/trace'
import { makeTake, type Variant } from './beat-cases'
import { inventory } from '../performance/takes.mts'
import { digest, save } from '../performance/capture.mts'

const read = (p: string | URL) => JSON.parse(readFileSync(p, 'utf8'))
export function demo(folder: string) {
  const spec = inventory.sources.skip
  const path = join(
    folder,
    basename(folder) === 'Skip-Ad'
      ? 'studio/film.project.json'
      : spec.withAudio,
  )
  const bytes = existsSync(path)
    ? readFileSync(path)
    : execFileSync(
        'unzip',
        ['-p', join(folder, spec.archive), spec.withAudio],
        { maxBuffer: 32 * 1024 * 1024 },
      )
  if (digest(bytes) !== spec.audioProjectSha256)
    throw Error('Unexpected Skip Ad project digest')
  const sheet = (file: string) =>
    read(
      new URL(
        '../../examples/performance/phase-7/beats/' + file + '.json',
        import.meta.url,
      ),
    )
  const listen = sheet('listen')
  const variants: Variant[] = [
    { label: 'Listen', sheet: listen },
    { label: 'Anticipate', sheet: sheet('anticipate') },
    { label: 'Missing release', sheet: listen, fault: 'missing' },
    { label: 'Late release', sheet: listen, fault: 'late' },
    { label: 'Wrong actor', sheet: listen, fault: 'wrong' },
  ]
  return { source: parseFilm(JSON.parse(bytes.toString())), variants }
}

// Optional second opinion on a painted landmark. Measure in document space
// to separate camera travel from the release. The channel check stays mandatory.
export async function probeTake(
  film: FilmProject,
  report: ReturnType<typeof makeTake>['report'],
) {
  const results = []
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.route('**/*', (route) => route.abort())
    for (const finding of report.findings) {
      const h = report.holds.find((h) => h.id === finding.hold)!
      const point = h.channels.find((c) => c.track === finding.track)!.point
      if (!point || !finding.target || finding.status === 'wrong-actor')
        continue
      const plan = parseTrace(
        {
          version: 1,
          start: h.first,
          end: h.deadline + 1,
          pairs: [
            {
              id: h.id,
              subject: { target: finding.target, point },
              support: {
                target: '$document',
                point: [film.width / 2, film.height / 2],
              },
              contacts: [[h.first, h.end]],
              tolerance: 0,
            },
          ],
        },
        film,
      )
      await mount(page, { ...film, audio: undefined }, plan)
      const frames = []
      for (let f = h.first; f <= h.deadline; f++) {
        const m = (await sampleFrame(page, f)).measurements[0]!.subject
        frames.push({
          frame: f,
          at: m.document,
          screen: m.screen,
          visibility: m.visibility,
          reason: m.reason,
        })
      }
      await page.evaluate(() => window.traceSession.destroy())
      const lost = frames
        .filter((f) => f.visibility !== 'visible' || !f.at)
        .map((f) => f.frame)
      const a = frames.find((f) => f.frame === h.end - 1)?.at
      const b = frames.find((f) => f.frame === finding.observed)?.at
      const distance = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : null
      results.push({
        hold: h.id,
        track: finding.track,
        frames,
        lost,
        distance,
        ok:
          finding.status === 'explained' &&
          !lost.length &&
          distance !== null &&
          distance > 1e-4,
      })
    }
  } finally {
    await browser.close()
  }
  return results
}

export async function beatCommand(mode: string, args: string[]) {
  const example = mode === 'beats-demo'
  if (example ? args.length !== 2 : args.length < 3 || args.length > 4)
    throw Error(
      'beats <film.json> <new-dir> <sheet.json> [alternative.json] | beats-demo <new-dir> <archives>',
    )
  const out = args[example ? 0 : 1]!
  const { source, variants }: { source: FilmProject; variants: Variant[] } =
    example
      ? demo(args[1]!)
      : {
          source: parseFilm(read(args[0]!)),
          variants: args
            .slice(2)
            .map((path, i) => ({
              label: i ? 'Alternative' : 'Directed',
              sheet: read(path),
            })),
        }
  const entries = variants.map((v) => makeTake(source, v))
  mkdirSync(out, { recursive: false })
  const checks = []
  for (const [i, { film, report, sheet }] of entries.entries()) {
    const visual = report.holds.some((h) => h.channels.some((c) => c.point))
      ? await probeTake(film, report)
      : []
    const ok = report.ok && visual.every((v) => v.ok)
    const key = 'take-' + (i + 1)
    const receipt = {
      label: variants[i]!.label,
      ok,
      sourceHash: digest(JSON.stringify(source)),
      sheetHash: digest(JSON.stringify(sheet)),
      filmHash: digest(JSON.stringify(film)),
      report,
      visual,
    }
    save(out, key + '-report', receipt)
    if (!variants[i]!.fault) {
      save(out, key + '-sheet', sheet)
      writeFileSync(join(out, key + '-film.json'), JSON.stringify(film))
    }
    checks.push(receipt)
    console.log(
      key,
      receipt.label,
      ok ? 'PASS' : 'REVIEW',
      report.findings.map((f) => f.status).join(', '),
    )
  }
  const bundle = (
    await build({
      entryPoints: [fileURLToPath(new URL('./beat-view.ts', import.meta.url))],
      format: 'iife',
      platform: 'browser',
      bundle: true,
      minify: true,
      write: false,
    })
  ).outputFiles[0]!.text
  const payload = JSON.stringify({
    source,
    variants,
    checks: checks.map((c) => c.visual),
  }).replaceAll('<', '\\u003c')
  const html = readFileSync(
    new URL('./beat-view.html', import.meta.url),
    'utf8',
  )
    .replace('__BEATS__', () => payload)
    .replace('__JS__', () => bundle.replace(/<\/script/gi, '<\\/script'))
  writeFileSync(join(out, 'index.html'), html)
  if (example) {
    const actual = checks.map(
      (c) => c.report.findings.find((f) => f.hold === 'silence')?.status,
    )
    if (
      actual.join() !==
        'explained,explained,missing-release,late-release,wrong-actor' ||
      !checks[0]!.ok ||
      !checks[1]!.ok
    )
      throw Error('Unexpected demo result')
  } else if (checks.some((c) => !c.ok)) process.exitCode = 1
}
