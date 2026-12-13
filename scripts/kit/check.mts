import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import type { measureContacts } from '../../src/motion/contact-evidence'
import { digest } from '../../src/project/exchange'

const [folder, output] = process.argv.slice(2)
if (!folder || !output)
  throw Error('Use npm run kit:check -- LIBRARY NEW_REPORT.json')
const index = z
  .array(
    z.object({
      id: z.string(),
      frames: z.number().int().positive(),
      kind: z.enum(['drink', 'wipe']),
    }),
  )
  .min(1)
  .parse(JSON.parse(readFileSync(join(folder, 'index.json'), 'utf8')))
type Result = {
  id: string
  actor: string
  frames: number
  maxError: number
  contact?: ReturnType<typeof measureContacts>[number]
  ok: boolean
}
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const source = join(folder, 'index.html')
  await page.goto(pathToFileURL(source).href + '#verify')
  if (errors.length) throw Error(errors.join('\n'))
  await page.waitForFunction(() => Boolean((window as any).verifyKit))
  const results: Result[] = []
  for (const item of index) {
    for (const actor of ['robot', 'fox']) {
      const result: Result = await page.evaluate(
        ({ id, actor }) => (window as any).verifyKit(id, actor),
        { id: item.id, actor },
      )
      if (
        result.frames !== item.frames ||
        result.id !== item.id ||
        result.actor !== actor ||
        Boolean(result.contact) !== (item.kind === 'drink')
      )
        throw Error('Unexpected result for ' + item.id)
      results.push(result)
    }
  }
  const summary = {
    librarySha256: digest(readFileSync(source)),
    chromium: browser.version(),
    clips: index.length,
    transfers: results.length,
    frames: results.reduce((n, r) => n + r.frames, 0),
    gripSamples: results.reduce((n, r) => n + (r.contact?.checked ?? 0), 0),
    maxWristErrorPx: Math.max(...results.map((r) => r.maxError)),
    maxGripGapPx: Math.max(
      ...results.map((r) => r.contact?.maxGapDocumentPx ?? 0),
    ),
    failed: results.filter((r) => !r.ok).length,
    errors,
  }
  writeFileSync(output, JSON.stringify({ summary, results }, null, 2), {
    flag: 'wx',
  })
  console.log(JSON.stringify(summary))
  if (summary.failed || errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
