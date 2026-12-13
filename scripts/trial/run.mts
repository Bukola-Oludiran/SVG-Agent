import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cpus, platform, arch } from 'node:os'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { ProjectStore } from '../../src/project/store'
import { digest } from '../../src/project/exchange'
import { holdAction } from '../../src/film/revisions'
import { exportShot, parseFilm, type FilmProject } from '../../src/film/core'
import { fixtures, type Brief } from './fixtures'
import {
  checkTiming,
  checkArtwork,
  substitute,
  svgOf,
  withArtwork,
  summarize,
  type Result,
} from './checks'
import { probe, compareProbe, checkGrip } from './browser'
import { mascotPackage } from '../mascot-package'

const [dest] = process.argv.slice(2)
if (!dest) throw Error('Usage: npm run trial -- <new-directory>')
const out = resolve(dest)
mkdirSync(out)
const write = (path: string, data: unknown) =>
  writeFileSync(
    join(out, path),
    typeof data === 'string' || Buffer.isBuffer(data)
      ? data
      : JSON.stringify(data, null, 2),
    { flag: 'wx' },
  )
const command = (file: string, args: string[]) =>
  execFileSync(file, args, {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, VECTORCRAFT_CLI: '' },
  })
const filmCommand = (mode: string, input: string, folder: string) =>
  command(process.execPath, [
    '--import',
    'tsx',
    'scripts/film-agent.mts',
    mode,
    join(out, input),
    join(out, folder),
  ])
function version(program: string, flag = '-version') {
  try {
    return command(program, [flag]).split('\n')[0]!.trim()
  } catch {
    return null
  }
}
const start = performance.now()
command(process.execPath, [
  '--import',
  'tsx',
  'scripts/repertoire.mts',
  join(out, 'source'),
])
const cases = fixtures(join(out, 'source'))
const sample = cases.find((b) => b.id === 'fox-pickup')!
const renderCard = await mascotPackage()
const vc = process.env.VECTORCRAFT_CLI
const tools = {
  node: process.version,
  platform: platform(),
  arch: arch(),
  cpu: cpus()[0]?.model,
  ffmpeg: version('ffmpeg'),
  ffprobe: version('ffprobe'),
  vectorcraft: vc ? version(vc, '--version') : null,
  lock: digest(readFileSync('package-lock.json')),
}
const budgetMs = { revision: 30000, delivery: 150000 }
const rows: Result[] = []
const tasks = ['direct', 'native', 'vectorcraft', 'timing', 'product']
const setupMs = performance.now() - start
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
try {
  const freeze = {
    version: 1,
    tools: { ...tools, chromium: browser.version() },
    budgetMs,
    setupMs,
    tasks,
    rules: {
      holdFrames: 6,
      maxGapPx: 1,
      maxDrift: 1e-5,
      maskedScreenshot: 'exact',
      dimensions: [1280, 720],
      fps: 24,
    },
    briefs: cases.map((brief) => {
      mkdirSync(join(out, brief.id))
      const bytes = JSON.stringify(brief, null, 2)
      write(brief.id + '/input.json', bytes)
      return { id: brief.id, kind: brief.kind, sha256: digest(bytes) }
    }),
  }
  write('inputs.json', freeze)
  filmCommand('package', 'source/fox.original.film.json', 'player')
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(out, 'player/film.html')).href)
  await page.waitForFunction(() => !!(window as any).filmCapture?.player)
  await page.addStyleTag({
    content:
      'body{margin:0}main{padding:0;margin:0;max-width:none}main>*:not(#stage){display:none!important}#stage{width:1280px;height:720px;aspect-ratio:auto;border:0;box-shadow:none}',
  })
  async function run(brief: string, task: string, fn: () => Promise<unknown>) {
    const t = performance.now()
    try {
      const evidence = await fn()
      if (errors.length) throw Error(errors.splice(0).join(', '))
      const ms = performance.now() - t
      if (ms > (task === 'delivery' ? budgetMs.delivery : budgetMs.revision))
        throw Error('Time budget exceeded')
      rows.push({ brief, task, ok: true, ms, evidence })
    } catch (e) {
      const error = String(e).slice(0, 650)
      console.error(brief, task, error)
      rows.push({ brief, task, ok: false, ms: performance.now() - t, error })
    }
  }
  async function card(brief: Brief, film: FilmProject, task: string) {
    if (!brief.idle) return
    const html = renderCard(
      {
        idle: brief.idle,
        wave: exportShot(film, 0).motion,
        returnAt: (task === 'timing' ? 57 : 51) / 24,
      },
      [{ id: brief.id, text: brief.id, source: svgOf(film) }],
    )
    write(brief.id + '/' + task + '.html', html)
    const windowPage = await browser.newPage({ offline: true })
    try {
      await windowPage.setContent(html)
      await windowPage.locator('#wave').click({ timeout: 3000 })
      await windowPage.waitForSelector('[data-state="wave"]', { timeout: 1500 })
      await windowPage.locator('#cancel').click({ timeout: 1500 })
      await windowPage.waitForSelector('[data-state="idle"]', { timeout: 2000 })
    } finally {
      await windowPage.close()
    }
    return 'wave and cancel'
  }
  for (const item of freeze.briefs) {
    const id = item.id
    const bytes = readFileSync(join(out, id, 'input.json'), 'utf8')
    assert.equal(digest(bytes), item.sha256)
    const brief: Brief = JSON.parse(bytes)
    const { base, paint, fill, slot, still } = brief
    write(id + '/original.film.json', base)
    const reference = await probe(page, base, still, paint)
    write(id + '/before.png', reference.image)
    const slotReference =
      slot === paint ? reference : await probe(page, base, still, slot)
    for (const task of tasks) {
      if (task === 'vectorcraft' && !vc) continue
      await run(id, task, async () => {
        let result: FilmProject
        let transaction
        const t = performance.now()
        if (task === 'direct') {
          const source = await page.evaluate(
            ({ svg, paint, fill }) => {
              const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
              doc.getElementById(paint)!.setAttribute('fill', fill)
              return new XMLSerializer().serializeToString(doc.documentElement)
            },
            { svg: svgOf(base), paint, fill },
          )
          result = withArtwork(base, source)
        } else if (task === 'timing')
          result = holdAction(base, brief.shot, brief.anchor, 6)
        else if (task === 'product') result = substitute(brief)
        else {
          const store = new ProjectStore(join(out, id, task))
          const initial = store.init(JSON.stringify(base))
          const next = await store.stage({
            revision: initial.revision,
            requestId: id,
            backend: task,
            target: paint,
            fill,
          })
          assert.equal(
            next.engine,
            task === 'native' ? 'native' : tools.vectorcraft,
          )
          assert.equal(store.inspect().revision, initial.revision)
          store.commit(next.revision)
          result = parseFilm(store.export())
          const master =
            task === 'vectorcraft' ? digest(store.master()) : undefined
          store.move(next.revision, 'undo')
          assert.ok(
            JSON.stringify(store.export()) === JSON.stringify(base),
            'Rollback changed the original',
          )
          store.move(initial.revision, 'redo')
          assert.ok(
            JSON.stringify(store.export()) === JSON.stringify(result),
            'Redo changed the edit',
          )
          if (master) assert.equal(digest(store.master()), master)
          transaction = {
            engine: next.engine,
            original: initial.revision,
            edited: next.revision,
            master,
            rollback: true,
          }
        }
        const editMs = performance.now() - t
        write(id + '/' + task + '.film.json', result)
        const grip = await checkGrip(page, brief, result, task === 'timing')
        const interactive = await card(brief, result, task)
        if (task === 'timing') {
          const timing = checkTiming(brief, result)
          return { editMs, timing, grip, interactive }
        }
        const swap = task === 'product'
        const bindings = checkArtwork(brief, result, swap ? 'product' : 'paint')
        const after = await probe(page, result, still, swap ? slot : paint)
        write(id + '/' + task + '.png', after.image)
        const pixels = compareProbe(swap ? slotReference : reference, after)
        return { editMs, bindings, pixels, transaction, grip, interactive }
      })
    }
    console.log(
      id,
      rows
        .filter((r) => r.brief === id && r.ok)
        .map((r) => r.task)
        .join(' '),
    )
  }
  // Reopen the same linked master for every edit. A new import per edit
  // cannot expose drift in saved VectorCraft documents.
  for (const backend of ['native', ...(vc ? ['vectorcraft'] : [])]) {
    await run(sample.id, 'sequence-' + backend, async () => {
      const store = new ProjectStore(join(out, 'sequence-' + backend))
      const original = store.init(JSON.stringify(sample.base))
      let head = original
      const history = [head.revision]
      for (const fill of [
        '#f66c47',
        '#7ecacd',
        '#9759a7',
        '#c98f51',
        '#fab414',
        '#af5267',
        '#385589',
        '#43b098',
        '#ea675d',
        '#e79735',
      ]) {
        const edit = await store.stage({
          revision: head.revision,
          requestId: 'edit-' + history.length,
          backend,
          target: sample.paint,
          fill,
        })
        head = store.commit(edit.revision)
        checkArtwork({ ...sample, fill }, parseFilm(store.export()), 'paint')
        if (backend === 'vectorcraft') store.master()
        history.push(head.revision)
      }
      await assert.rejects(
        store.stage({
          revision: head.revision,
          requestId: 'bad',
          backend,
          target: 'missing',
          fill: '#ffffff',
        }),
        /explicit solid fill/,
      )
      assert.equal(store.inspect().revision, head.revision)
      for (let i = 10; i >= 1; i--)
        assert.equal(store.move(history[i]!, 'undo').revision, history[i - 1])
      assert.ok(JSON.stringify(store.export()) === JSON.stringify(sample.base))
      return { history, restored: true, missingTargetRejected: true }
    })
  }
  const chosen = vc ? 'vectorcraft' : 'native'
  if (
    tools.ffmpeg &&
    tools.ffprobe &&
    rows.some((r) => r.brief === sample.id && r.task === chosen && r.ok)
  ) {
    await run(sample.id, 'delivery', async () => {
      const file = sample.id + '/' + chosen + '.film.json'
      const film = parseFilm(JSON.parse(readFileSync(join(out, file), 'utf8')))
      film.shots.forEach((shot, index) =>
        write('shot-' + shot.id + '.project.json', exportShot(film, index)),
      )
      filmCommand('package', file, 'delivery')
      await page.goto(pathToFileURL(join(out, 'delivery/film.html')).href)
      await page.waitForFunction(() => !!(window as any).filmCapture?.player)
      await page.locator('#play').click()
      await page.waitForFunction(
        () => (window as any).filmCapture.player.time >= 6,
        null,
        { timeout: 12000 },
      )
      const playback = await page.evaluate(() => {
        const player = (window as any).filmCapture.player
        return {
          time: player.time,
          diagnostics: player.diagnostics,
          clock: document.getElementById('clock')!.textContent,
        }
      })
      assert.deepEqual(playback.diagnostics, [])
      assert.ok(playback.clock?.includes('toast'))
      const started = performance.now()
      filmCommand('render', file, 'render')
      const manifest = JSON.parse(
        readFileSync(join(out, 'render/manifest.json'), 'utf8'),
      )
      assert.ok(
        manifest.deterministic &&
          manifest.mp4Complete &&
          manifest.lossyComparison.ok,
      )
      const video = manifest.video.streams[0]
      return {
        playback,
        renderMs: performance.now() - started,
        shots: film.shots.map((s) => s.id),
        frames: video.nb_read_frames,
        fps: video.avg_frame_rate,
        width: video.width,
        height: video.height,
        psnrDb: manifest.lossyComparison.averageDb,
        mp4Sha256: digest(readFileSync(join(out, 'render/fox.mp4'))),
      }
    })
  }
  const summary = summarize(
    rows,
    freeze.briefs.map((b) => b.id),
    tasks,
  )
  const paintParity = freeze.briefs.map(({ id }) => {
    const probes = rows.filter(
      (r) =>
        r.brief === id &&
        ['direct', 'native', 'vectorcraft'].includes(r.task) &&
        r.ok,
    )
    const hashes = probes.map(
      (r) => (r.evidence as { pixels: { frameHash: string } }).pixels.frameHash,
    )
    return {
      id,
      compared: probes.map((r) => r.task),
      match: hashes.length < 2 ? null : new Set(hashes).size === 1,
    }
  })
  const missing = [
    'independent approvals and unseen briefs',
    'human labor and costs',
    'standalone VectorCraft and video workflows',
  ]
  if (!vc) missing.push('VectorCraft integration')
  if (!rows.some((r) => r.task === 'delivery' && r.ok))
    missing.push('video delivery')
  const failed = rows.filter((r) => !r.ok).length
  write('results.json', {
    inputs: digest(readFileSync(join(out, 'inputs.json'))),
    scope: 'scripted local trial',
    releaseApproved: false,
    missing,
    summary,
    paintParity,
    rows,
    failed,
  })
  console.log(JSON.stringify({ summary, failed, missing }))
  if (failed || paintParity.some((p) => p.match === false)) process.exitCode = 1
} finally {
  await browser.close()
}
