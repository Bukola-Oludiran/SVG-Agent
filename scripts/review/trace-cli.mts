import { chromium, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFilm, type FilmProject } from '../../src/film/core'
import {
  parseTrace,
  analyzeTrace,
  type TraceTake,
  type TraceFrame,
} from '../../src/film/trace'
import type { mountTrace } from '../../src/film/trace-browser'

declare global {
  interface Window {
    traceAPI: { mountTrace: typeof mountTrace }
    traceSession: Awaited<ReturnType<typeof mountTrace>>
  }
}
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const bundle = async (file: string, name: string) =>
  (
    await build({
      entryPoints: [fileURLToPath(new URL(file, import.meta.url))],
      platform: 'browser',
      format: 'iife',
      globalName: name,
      minify: true,
      bundle: true,
      write: false,
    })
  ).outputFiles[0]!.text
const hash = (data: unknown) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')

export async function mount(page: Page, film: FilmProject, plan: unknown) {
  await page.setViewportSize({ width: film.width, height: film.height })
  await page.setContent(
    '<style>*{margin:0}main{width:100vw;height:100vh}</style><main></main>',
  )
  await page.addScriptTag({
    content: await bundle('../../src/film/trace-browser.ts', 'traceAPI'),
  })
  await page.evaluate(
    async ({ film, plan }) => {
      window.traceSession = await window.traceAPI.mountTrace(
        document.querySelector('main')!,
        film,
        plan,
      )
    },
    { film, plan },
  )
}
export async function sampleFrame(page: Page, frame: number) {
  return page.evaluate((f) => window.traceSession.seek(f), frame)
}
type Input = { label: string; film: FilmProject; request: unknown }
async function collect(page: Page, { label, film, request }: Input) {
  const plan = parseTrace(request, film)
  if (plan.end - plan.start > 360)
    throw Error('Select at most 360 frames per offline review')
  const frames: TraceFrame[] = [],
    pictures: string[] = []
  await mount(page, film, plan)
  try {
    for (let f = plan.start; f < plan.end; f++) {
      frames.push(await sampleFrame(page, f))
      pictures.push(
        (await page.screenshot({ type: 'jpeg', quality: 87 })).toString(
          'base64',
        ),
      )
    }
    for (const i of new Set([
      frames.length - 1,
      0,
      Math.floor(frames.length / 2),
    ])) {
      const row = frames[i]!
      if (hash(await sampleFrame(page, row.frame)) !== hash(row))
        throw Error('Non-repeatable trace at frame ' + row.frame)
    }
    const take: TraceTake = { label, sourceHash: hash(film), frames, plan }
    return {
      take,
      pictures,
      metrics: plan.pairs.map((_, i) => analyzeTrace(take, i)),
    }
  } finally {
    await page.evaluate(() => window.traceSession.destroy())
  }
}
export async function writeViewer(out: string, retake = false) {
  const report = read(join(out, 'trace.json'))
  const pictures = read(join(out, 'pictures.json'))
  const code = await bundle('./trace-view.ts', 'traceView')
  const template = readFileSync(
    new URL('trace-view.html', import.meta.url),
    'utf8',
  )
  const html = template
    .replace('<!--RETAKE-->', retake ? '<a id="retake" style="color:#65e0c4" href="../index.html">Edit this sample</a>' : '')
    .replace('<!--DATA-->', () =>
      JSON.stringify({ ...report, pictures }).replaceAll('<', '\\u003c'),
    )
    .replace('/*CODE*/', () => code.replace(/<\/script/gi, '<\\/script'))
  writeFileSync(join(out, 'index.html'), html)
}
async function run(out: string, inputs: Input[]) {
  const { film } = inputs[0]!
  const plans = inputs.map((i) => parseTrace(i.request, i.film))
  const key = (p: (typeof plans)[number]) =>
    JSON.stringify([
      p.start,
      p.end,
      p.pairs.map((q) => [q.id, q.contacts, q.tolerance]),
    ])
  if (
    inputs.some(
      (v, i) =>
        v.film.fps !== film.fps ||
        v.film.width !== film.width ||
        v.film.height !== film.height ||
        key(plans[i]!) !== key(plans[0]!),
    )
  )
    throw Error(
      'Match composition, fps, frame range, pair names, windows and tolerances',
    )
  mkdirSync(dirname(out), { recursive: true })
  mkdirSync(out)
  const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    await page.route('**/*', (route) => route.abort())
    const results = []
    for (const input of inputs) results.push(await collect(page, input))
    const report = {
      version: 1,
      scope: 'SVG point geometry and hit testing, hard cuts only',
      width: film.width,
      height: film.height,
      fps: film.fps,
      browser: browser.version(),
      takes: results.map((r) => r.take),
      metrics: results.map((r) => r.metrics),
    }
    writeFileSync(join(out, 'trace.json'), JSON.stringify(report, null, 2))
    writeFileSync(
      join(out, 'pictures.json'),
      JSON.stringify(results.map((r) => r.pictures)),
    )
    await writeViewer(out)
    console.log(
      JSON.stringify({
        out,
        takes: report.metrics.map((set) =>
          set.map(({ id, ok, checked, peak, longest }) => ({
            id,
            ok,
            checked,
            peak,
            longest,
          })),
        ),
      }),
    )
  } finally {
    await browser.close()
  }
}
export async function traceCommand(mode: string, args: string[]) {
  if (mode === 'trace-demo') {
    const [out, archives] = args
    if (!out || args.length > 2)
      throw Error('trace-demo <new-directory> [Skip-Ad archive directory]')
    const { control, switchTakes } = await import('../performance/switch.mts')
    const source = archives
      ? (await import('../performance/takes.mts'))
          .lockedSource('skip', archives)
          .extract('Switch')
      : control()
    const { a, c } = switchTakes(source)
    const request = read(
      fileURLToPath(
        new URL(
          '../../examples/performance/phase-7/switch/trace.json',
          import.meta.url,
        ),
      ),
    )
    const fixed = structuredClone(request)
    fixed.pairs[0].subject.target = 'finger'
    fixed.pairs[1].subject.target = 'sleeve'
    await run(out, [
      { label: 'Original', film: a, request },
      { label: 'Solved', film: c, request: fixed },
    ])
    return
  }
  const [film, out, plan, second, otherPlan] = args
  if (!film || !out || !plan || ![3, 5].includes(args.length))
    throw Error(
      'trace <film.json> <new-directory> <plan.json> [alternate.json alternate-plan.json]',
    )
  const inputs = [
    { label: 'Original', film: parseFilm(read(film)), request: read(plan) },
  ]
  if (second && otherPlan)
    inputs.push({
      label: 'Revision',
      film: parseFilm(read(second)),
      request: read(otherPlan),
    })
  await run(out, inputs)
}
