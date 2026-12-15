import { repairSwitchArm } from '../performance/cuff.mts'
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parseFilm } from '../../src/film/core'
import { reachRig } from '../../src/motion/reach-path'
import { control, switchTakes, fixtures } from '../performance/switch.mts'
import { mount, sampleFrame } from './trace-cli.mts'
import { buildTake, tracePlan, verifyTake } from './reach-session'
const read = (f: URL | string) => JSON.parse(readFileSync(f, 'utf8'))
export async function reachDemo(folder?: string) {
  const source = folder
    ? (await import('../performance/takes.mts'))
        .lockedSource('skip', folder)
        .extract('Switch')
    : control()
  const { rest } = switchTakes(source)
  repairSwitchArm(rest)
  source.projects.bridge = rest
  return {
    source,
    rig: reachRig.parse(read(new URL('switch/rig.json', fixtures))),
    edits: read(new URL('switch/arcs.json', fixtures)),
  }
}
export async function reachCommand(mode: string, args: string[]) {
  const demo = mode === 'reach-demo'
  if (demo ? args.length < 1 || args.length > 2 : args.length !== 4)
    throw Error(
      'reach-demo out [archive-folder] | reach-path rest-film.json out rig.json edits.json',
    )
  const out = args[demo ? 0 : 1]!
  const { source, rig, edits } = demo
    ? await reachDemo(args[1])
    : {
        source: parseFilm(read(args[0]!)),
        rig: reachRig.parse(read(args[2]!)),
        edits: read(args[3]!),
      }
  const baseline = buildTake(source, rig, { version: 1, segments: [] })
  const revised = buildTake(source, rig, edits)
  const browser = await chromium.launch()
  const proofs = []
  try {
    for (const take of [baseline, revised]) {
      const page = await browser.newPage()
      await page.route('**/*', (route) => route.abort())
      await mount(page, take.film, tracePlan(take.film, rig))
      const frames = []
      for (let f = 0; f < take.rows.length; f++)
        frames.push(await sampleFrame(page, f))
      for (const f of [
        0,
        take.rows.length - 1,
        Math.floor(take.rows.length / 2),
      ])
        if (
          JSON.stringify(frames[f]) !==
          JSON.stringify(await sampleFrame(page, f))
        )
          throw Error('Non-repeatable seek ' + f)
      proofs.push(verifyTake(take, rig, frames))
      await page.close()
    }
  } finally {
    await browser.close()
  }
  const bundle = (
    await build({
      entryPoints: [fileURLToPath(new URL('./reach-view.ts', import.meta.url))],
      platform: 'browser',
      format: 'iife',
      bundle: true,
      minify: true,
      write: false,
    })
  ).outputFiles[0]!.text
  const payload = JSON.stringify({
    source,
    rig,
    edits: revised.edits,
    proofs,
  }).replaceAll('<', '\\u003c')
  const html = readFileSync(
    new URL('./reach-view.html', import.meta.url),
    'utf8',
  )
    .replace('__DATA__', () => payload)
    .replace('__SCRIPT__', () => bundle.replace(/<\/script/gi, '<\\/script'))
  mkdirSync(dirname(out), { recursive: true })
  mkdirSync(out)
  for (const [name, data] of Object.entries({
    rest: source,
    rig,
    edits: revised.edits,
    original: baseline.film,
    revised: revised.film,
    proofs,
    trace: tracePlan(revised.film, rig),
  }))
    writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2))
  writeFileSync(join(out, 'index.html'), html)
  console.log(
    JSON.stringify(
      proofs.map(({ lows, checked, peak }) => ({ lows, checked, peak })),
    ),
  )
}
