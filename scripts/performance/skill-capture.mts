// Only the author field named by the frozen task can change. Never execute
// agent-supplied scripts or interpolate arbitrary XML into the player.
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { analyzeTrace, type TraceFrame } from '../../src/film/trace'
import { study } from './skill-scene.mts'
import { mount, sampleFrame } from '../review/trace-cli.mts'

const hash = (b: Buffer | string) =>
  createHash('sha256').update(b).digest('hex')
const dir = process.argv[2]!
const read = (s: string) =>
  JSON.parse(readFileSync(join(dir, s + '.json'), 'utf8'))
const save = (s: string, v: unknown) =>
  writeFileSync(join(dir, s + '.json'), JSON.stringify(v), { flag: 'wx' })
const request = read('request')
const { film, plan } = study(
  request.task,
  read('response').edit,
  !!request.skills,
)
save('film', film)
const browser = await chromium.launch({
  args: ['--disable-partial-raster', '--disable-gpu'],
})
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  await page.route('**/*', (route) => route.abort())
  await mount(page, film, plan)
  const frames: TraceFrame[] = [],
    hashes: string[] = [],
    mismatch: number[] = []
  const count = plan.end
  for (let i = 0; i < 2 * count; i++) {
    const f = i < count ? i : 2 * count - 1 - i
    const row = await sampleFrame(page, f)
    const pixels = await page.screenshot({ type: 'png' })
    if (i < count) {
      frames.push(row)
      hashes.push(hash(pixels))
      writeFileSync(join(dir, f + '.png'), pixels, { flag: 'wx' })
    } else if (
      hash(pixels) !== hashes[f] ||
      JSON.stringify(row) !== JSON.stringify(frames[f])
    )
      mismatch.push(f)
  }
  const take = {
    label: 'take',
    sourceHash: hash(JSON.stringify(film)),
    plan,
    frames,
  }
  const metrics = analyzeTrace(take, 0)
  save('trace', {
    take,
    metrics,
    hashes,
    mismatch,
    chromium: browser.version(),
    node: process.version,
  })
} finally {
  await browser.close()
}
