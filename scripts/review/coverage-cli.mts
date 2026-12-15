import { chromium, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parseFilm, type FilmProject } from '../../src/film/core'
import {
  parseCoverage,
  positions,
  coverageTrace,
  classify,
  summarize,
  type CoverageCheck,
  type Hit,
} from '../../src/film/coverage'
import { mount, sampleFrame } from './trace-cli.mts'
import { coverageDemo } from './coverage-demo.mts'

declare global {
  interface Window {
    coverageProbe: typeof import('./coverage-probe')
  }
}
const hash = (data: unknown) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')
const bundle = async (file: string, name: string) =>
  (
    await build({
      entryPoints: [fileURLToPath(new URL(file, import.meta.url))],
      bundle: true,
      platform: 'browser',
      format: 'iife',
      globalName: name,
      minify: true,
      write: false,
    })
  ).outputFiles[0]!.text

async function measure(
  page: Page,
  film: FilmProject,
  c: CoverageCheck,
  f: number,
) {
  const row = await sampleFrame(page, f)
  const pair = row.measurements[0]!
  const points = positions(c, row, film.width, film.height)
  const center = points[Math.floor(points.length / 2)] ??
    pair.subject.screen ??
    pair.support.screen ?? [film.width / 2, film.height / 2]
  const width = Math.min(film.width, c.cropWidth),
    height = Math.min(film.height, Math.ceil(width * 0.64))
  const x = Math.max(
    0,
    Math.min(film.width - width, Math.floor(center[0] - width / 2)),
  )
  const y = Math.max(
    0,
    Math.min(film.height - height, Math.floor(center[1] - height / 2)),
  )
  const clip = { x, y, width, height }
  const capture = async () =>
    (await page.screenshot({ clip, type: 'png', scale: 'css' })).toString(
      'base64',
    )
  const image = await capture()
  let hidden: string | undefined
  let issue: string | undefined
  let hits: Hit[] = []
  if (!pair.subject.matrix || !pair.support.matrix)
    issue =
      (!pair.subject.matrix ? pair.subject : pair.support).reason ||
      'Missing projection'
  else if (!points.length) issue = 'Strip outside camera, too short or too long'
  else if (
    points.some(([u, v]) => u < x || v < y || u >= x + width || v >= y + height)
  )
    issue = 'Increase crop width to contain the strip'
  else {
    try {
      const result = await page.evaluate(
        ({ c, points }) => {
          const target = window.traceSession.target
          try {
            return {
              hits: window.coverageProbe.inspect(
                target(c.front.target)!,
                target(c.under.target)!,
                points,
              ),
            }
          } catch (e) {
            return { issue: (e as Error).message }
          }
        },
        { c, points },
      )
      if (result.hits) {
        hits = result.hits
        hidden = await capture()
        const delta = await page.evaluate(
          (args) => window.coverageProbe.compare(args),
          { a: image, b: hidden, points, x, y },
        )
        hits.forEach((h, i) => {
          h.delta = delta[i]!
        })
        // A third raster catches opaque overlays even when hit testing ignores them.
        // Mid-grey paint can be unchanged by inversion. In that case
        // repeat with a white silhouette before declaring it hidden.
        let visible = false
        for (const white of [false, true]) {
          await page.evaluate(
            ({ c, white }) =>
              window.coverageProbe.contrast(
                window.traceSession.target(c.front.target)!,
                window.traceSession.target(c.under.target)!,
                white,
              ),
            { c, white },
          )
          const exposed = await page.evaluate(
            (args) => window.coverageProbe.compare(args),
            { a: image, b: await capture(), points, x, y },
          )
          if (exposed.some((v) => v > 8)) {
            visible = true
            break
          }
        }
        if (hits.some((h) => h.front || h.under) && !visible)
          issue = 'No visible contribution from either part'
      } else issue = result.issue
    } finally {
      await page.evaluate(() => window.coverageProbe.reset())
    }
  }
  const reading = classify(c, row.shotFrame, pair.gap, hits, issue)
  return {
    frame: f,
    shotFrame: row.shotFrame,
    projectFrame: row.projectFrame,
    clip,
    points,
    hits,
    ...reading,
    image,
    hidden,
  }
}
export async function inspectCoverage(
  page: Page,
  film: FilmProject,
  request: unknown,
) {
  const plan = parseCoverage(request, film)
  const script = await bundle('./coverage-probe.ts', 'coverageProbe')
  const checks = []
  for (const c of plan.checks) {
    const trace = coverageTrace(c, film)
    await mount(page, film, trace)
    const frames = []
    try {
      await page.addScriptTag({ content: script })
      for (let f = trace.start; f < trace.end; f++)
        frames.push(await measure(page, film, c, f))
    } finally {
      await page.evaluate(() => window.traceSession.destroy())
    }
    checks.push({
      id: c.id,
      shot: c.shot,
      summary: summarize(frames, film.fps),
      frames,
    })
  }
  return {
    version: 1,
    sourceHash: hash(film),
    planHash: hash(plan),
    fps: film.fps,
    ok: checks.every((c) => c.summary.ok),
    checks,
  }
}
export type CoverageTake = Awaited<ReturnType<typeof inspectCoverage>>
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
export async function coverageCommand(mode: string, args: string[]) {
  const demo = mode === 'coverage-demo'
  if (demo ? args.length !== 2 : args.length !== 3 && args.length !== 4)
    throw Error(
      'coverage film.json out checks.json [alternate.json] | coverage-demo out archives',
    )
  const out = args[demo ? 0 : 1]!
  const { films, plan } = demo
    ? await coverageDemo(args[1]!)
    : {
        films: [args[0]!, ...args.slice(3)].map((f) => parseFilm(read(f))),
        plan: read(args[2]!),
      }
  const checks = parseCoverage(plan, films[0]!)
  for (const film of films) parseCoverage(plan, film)
  const browser = await chromium.launch()
  const takes: CoverageTake[] = []
  try {
    for (const film of films) {
      const page = await browser.newPage({ deviceScaleFactor: 1 })
      await page.route('**/*', (r) => r.abort())
      takes.push(await inspectCoverage(page, film, plan))
      await page.close()
    }
  } finally {
    await browser.close()
  }
  const data = JSON.stringify({ takes, plan: checks }).replaceAll(
    '<',
    '\\u003c',
  )
  const view = await bundle('./coverage-view.ts', 'coverageView')
  const html = readFileSync(
    new URL('coverage-view.html', import.meta.url),
    'utf8',
  )
    .replace('__DATA__', () => data)
    .replace('__SCRIPT__', () => view.replace(/<\/script/gi, '<\\/script'))
  mkdirSync(out)
  writeFileSync(join(out, 'index.html'), html)
  writeFileSync(join(out, 'checks.json'), JSON.stringify(checks, null, 2))
  for (const [i, take] of takes.entries()) {
    const dir = join(out, 'take-' + (i + 1))
    mkdirSync(dir)
    if (demo) writeFileSync(join(dir, 'film.json'), JSON.stringify(films[i]))
    const report = {
      ...take,
      checks: take.checks.map((c, k) => ({
        ...c,
        frames: c.frames.map(({ image, hidden, ...row }) => {
          const save = (name: string, png: string) => {
            writeFileSync(join(dir, name), Buffer.from(png, 'base64'))
            return name
          }
          return {
            ...row,
            image: save(k + '-' + row.frame + '.png', image),
            hidden: hidden
              ? save(k + '-' + row.frame + '-hidden.png', hidden)
              : undefined,
          }
        }),
      })),
    }
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report))
    console.log(
      JSON.stringify({
        take: i + 1,
        ok: take.ok,
        checks: take.checks.map((c) => ({ id: c.id, ...c.summary })),
      }),
    )
  }
}
