import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from '@playwright/test'
import {
  batchSchema,
  itemSchema,
  prepareVariants,
  templateSchema,
} from '../src/characters/variants'
import { digest } from '../src/project/exchange'

const [config, input, directory] = process.argv.slice(2)
if (!config || !input || !directory)
  throw Error(
    'Usage: npm run variants -- <approved-template.json> <batch.json> <new-directory>',
  )
const read = (path: string) => readFileSync(path, 'utf8')
const template = templateSchema.parse(JSON.parse(read(config)))
const batch = batchSchema.parse(JSON.parse(read(input)))
const asset = (file: string) => read(resolve(dirname(config), file))
const json = (file: string) => JSON.parse(asset(file))
const { clips, make, timing, protectedLayers } = prepareVariants(
  template,
  asset(template.artwork),
  json(template.character),
  json(template.idle),
  json(template.wave),
)
const web = fileURLToPath(new URL('../web/', import.meta.url))
const bundle = await build({
  entryPoints: [join(web, 'mascot.ts')],
  platform: 'browser',
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2022',
  legalComments: 'eof',
})
const html = read(join(web, 'mascot.html')).replace(
  '<script type="module" src="./mascot.ts"></script>',
  () => '<script>' + bundle.outputFiles[0]!.text + '</script>',
)
type Card = { id: string; source: string; text: string }
function pageHtml(cards: Card[]) {
  return html.replace(
    '<script id="project" type="application/json">',
    (tag) => tag + JSON.stringify({ cards, clips }).replaceAll('<', '\\u003c'),
  )
}
const out = resolve(directory)
mkdirSync(out)
const write = (file: string, data: unknown) =>
  writeFileSync(
    file,
    typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n',
    { flag: 'wx' },
  )
const cards: Card[] = []
const results: object[] = []
const browser = await chromium.launch()
const started = performance.now()
try {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 960 },
  })
  const used = new Set<string>()
  const browserErrors: string[] = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text())
  })
  for (const [index, row] of batch.items.entries()) {
    let id: string | undefined, staging: string | undefined
    try {
      const item = itemSchema.parse(row)
      id = item.id
      if (used.has(id)) throw Error('Duplicate output ID ' + id)
      used.add(id)
      const card = { ...make(item), text: item.text }
      const content = pageHtml([card])
      // Load the actual package offline. A fresh document also resets any
      // observers or event handlers left by a previous item.
      await page.goto('about:blank')
      browserErrors.length = 0
      await page.setContent(content)
      const dimensions = await page.evaluate(async ({ text, product }) => {
        if (
          document.querySelector('#status')?.getAttribute('data-state') !==
          'still'
        )
          throw Error('Player failed to render the still')
        try {
          await new FontFace('Probe', 'local("' + text.font + '")').load()
        } catch {
          throw Error('Unavailable local font ' + text.font)
        }
        await document.fonts.ready
        const svg = document.querySelector('svg')!
        const label = svg.getElementById(text.id) as SVGTextElement
        const { x, y, width, height } = label.getBBox()
        const view = svg.viewBox.baseVal
        if (
          !width ||
          !height ||
          x < text.x - text.width / 2 ||
          x + width > text.x + text.width / 2 ||
          height > text.height ||
          x < view.x ||
          y < view.y ||
          x + width > view.x + view.width ||
          y + height > view.y + view.height
        )
          throw Error('Text overflow in ' + text.id)
        const mark = svg.getElementById(product.target) as SVGPathElement
        if (!(mark.getTotalLength() > 0)) throw Error('Empty product path')
        return { width, height }
      }, template)
      if (browserErrors.length) throw Error(browserErrors.join(', '))
      staging = mkdtempSync(join(out, '.item-'))
      write(join(staging, 'index.html'), content)
      write(join(staging, 'wave.project.json'), {
        version: 1,
        source: { kind: 'svg', text: card.source },
        asset: { kind: 'svg', source: card.source },
        motion: clips.wave,
      })
      write(join(staging, 'idle.motion.json'), clips.idle)
      renameSync(staging, join(out, id))
      staging = undefined
      cards.push(card)
      results.push({
        index,
        id,
        ok: true,
        path: id + '/index.html',
        dimensions,
        htmlSha256: digest(content),
        svgSha256: digest(card.source),
        timing,
        protectedLayers,
      })
    } catch (e) {
      if (staging) rmSync(staging, { recursive: true, force: true })
      results.push({
        index,
        id,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }
  if (cards.length) write(join(out, 'index.html'), pageHtml(cards))
  const counts = {
    accepted: cards.length,
    failed: results.length - cards.length,
  }
  const report = {
    version: 1,
    ...counts,
    chromium: browser.version(),
    durationMs: Math.round(performance.now() - started),
    font: template.text.font,
    timing,
    protectedLayers,
    results,
  }
  write(join(out, 'report.json'), report)
  console.log(JSON.stringify({ ...counts, report: join(out, 'report.json') }))
  if (counts.failed) process.exitCode = 1
} finally {
  await browser.close()
}
