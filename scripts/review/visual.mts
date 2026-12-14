import { chromium, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { inspectSequence } from '../../src/film/continuity/inspect'
import { previewSequence } from '../../src/film/continuity/compile'
import { schedule } from '../../src/film/audio'
import { compileTransitions } from '../../src/film/transitions/plan'
import { revise } from '../../src/film/repair'
import {
  visualReviewSchema,
  scheduleReview,
  classify,
  regressionReasons,
  type VisualReview,
  type Change,
} from '../../src/film/review'
import { limits, inside, type Reading } from '../../src/film/visual-review'
import type * as Tools from '../../src/film/visual-browser'
import { openReview } from './run.mjs'
declare global {
  interface Window {
    visual: typeof Tools
  }
}
export const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
export const save = (file: string, data: unknown) =>
  writeFileSync(file, JSON.stringify(data, null, 2), { flag: 'wx' })
type Undo = {
  version: 1
  original: string
  revision: string
  changes: Change[]
  weather: { shot: string; before: FilmProject['shots'][number]['particles'] }[]
}
export function undoVisual(source: FilmProject, undo: Undo) {
  if (undo.version !== 1 || fingerprint(source) !== undo.revision)
    throw Error('Stale revision')
  const copy = revise(source, undo.changes, true)
  for (const change of undo.weather) {
    const s = copy.shots.find((s) => s.id === change.shot)!
    if (change.before) s.particles = change.before
    else delete s.particles
  }
  const film = parseFilm(copy)
  if (fingerprint(film) !== undo.original)
    throw Error('Undo does not match source')
  return film
}
async function session(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', {
    color: { r: 0, g: 0, b: 0, a: 0 },
  })
  async function capture() {
    const png = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      optimizeForSpeed: true,
    })
    return Buffer.from(png.data, 'base64')
  }
  return {
    async load(film: FilmProject, p: VisualReview) {
      await page.setViewportSize({ width: film.width, height: film.height })
      await page.evaluate(({ film, t }) => window.visual.mount(film, t), {
        film,
        t: p.transitions,
      })
    },
    async frame(f: number) {
      await page.evaluate((frame) => window.visual.seek(frame), f)
      return capture()
    },
    async layer(c: VisualReview['checks'][number], mode: 'only' | 'without') {
      await page.evaluate(
        ({ c, mode }) =>
          window.visual.isolate(c.target, c.shot, mode, c.kind === 'weather'),
        { c, mode },
      )
      return capture()
    },
    page,
  }
}
type Session = Awaited<ReturnType<typeof session>>
async function collect(
  s: Session,
  film: FilmProject,
  p: VisualReview,
  out: string,
  tag: string,
  extra: number[] = [],
) {
  await s.load(film, p)
  const plan = scheduleReview(film, p)
  const frames = [...new Set([...plan.frames, ...extra])].sort((a, b) => a - b)
  const images: Record<number, string> = {},
    readings: Reading[] = []
  mkdirSync(join(out, tag))
  const store = (name: string, data: Buffer) => {
    const path = tag + '/' + name + '.png'
    writeFileSync(join(out, path), data, { flag: 'wx' })
    return path
  }
  let previous: Buffer | undefined
  for (const f of frames) {
    const picture = await s.frame(f)
    const image = (images[f] = store(String(f), picture))
    const layers = new Map<
      string,
      { a: Buffer; b: Buffer; isolated: string; without: string }
    >()
    for (const [index, c] of p.checks.entries()) {
      if (!inside(f, c.range)) continue
      let a: Buffer | undefined,
        b: Buffer | undefined,
        isolated: string | undefined,
        without: string | undefined
      if (c.kind === 'jump') {
        b = previous
        without = images[f - 1]
      } else if (c.kind !== 'exposure') {
        const key = JSON.stringify([c.shot, c.target, c.kind === 'weather'])
        if (!layers.has(key)) {
          const a = await s.layer(c, 'only'),
            b = await s.layer(c, 'without')
          layers.set(key, {
            a,
            b,
            isolated: store(f + '-' + index + '-layer', a),
            without: store(f + '-' + index + '-minus', b),
          })
        }
        ;({ a, b, isolated, without } = layers.get(key)!)
      }
      const values = await s.page.evaluate(
        ({ kind, full, minus, mask }) =>
          window.visual.measure(kind, full, minus, mask),
        {
          kind: c.kind,
          full: picture.toString('base64'),
          minus: b?.toString('base64'),
          mask: a?.toString('base64'),
        },
      )
      readings.push({
        frame: f,
        rule: c.id,
        image,
        isolated,
        without,
        ...values,
      })
    }
    previous = picture
  }
  return { images, readings, ...classify(p, readings, images), ...plan, frames }
}
function sound(film: FilmProject, p: VisualReview) {
  const timing = p.transitions
    ? compileTransitions(film, p.transitions).timing
    : undefined
  return fingerprint([
    film.audio,
    film.audio && schedule(film, film.audio, timing),
    timing,
  ])
}
async function verifyPixels(
  a: Session,
  b: Session,
  source: FilmProject,
  film: FilmProject,
  p: VisualReview,
  out: string,
  before: Awaited<ReturnType<typeof collect>>,
  after: Awaited<ReturnType<typeof collect>>,
) {
  const frames = new Set([...before.frames, ...after.frames])
  const locks = new Set([
    ...p.lockedFrames,
    ...(p.sequence?.lockedFrames ?? []),
  ])
  const boxes = [...p.regions, ...(p.mechanical?.regions ?? [])].map(
    ([x, y, width, height]) => ({ x, y, width, height }),
  )
  const program = p.transitions
    ? compileTransitions(film, p.transitions)
    : undefined
  const changed = new Set(
    Object.keys(source.projects).filter(
      (k) => fingerprint(source.projects[k]) !== fingerprint(film.projects[k]),
    ),
  )
  for (const [i, shot] of source.shots.entries()) {
    const start = before.starts[i]!
    if (shot.id === p.mechanical?.shot)
      for (const f of p.mechanical.lockedFrames) locks.add(start + f)
    if (
      !changed.has(shot.project) &&
      fingerprint(shot) === fingerprint(film.shots[i])
    )
      continue
    const head = program?.windows.find((w) => w.index === i)?.handles.head ?? 0,
      tail = program?.windows.find((w) => w.index === i + 1)?.handles.tail ?? 0
    for (
      let f = Math.max(0, start - head - 1);
      f < Math.min(before.length, start + shot.durationFrames + tail + 1);
      f++
    )
      frames.add(f)
  }
  // A continuing layer can affect a later shot even if its drawing is unchanged.
  if (program)
    for (let i = 0; i < program.weather.length; i++) {
      const origin = program.weather[i]!
      if (
        fingerprint(source.shots[origin]!.particles) ===
        fingerprint(film.shots[origin]!.particles)
      )
        continue
      for (
        let f = before.starts[i]!;
        f < before.starts[i]! + film.shots[i]!.durationFrames;
        f++
      )
        frames.add(f)
    }
  if (frames.size > 7200) throw Error('Too many verification frames')
  const rows = []
  for (const f of [...frames].sort((x, y) => x - y)) {
    const get = (s: Session, path?: string) =>
      path ? readFileSync(join(out, path)) : s.frame(f)
    const [first, last] = await Promise.all([
      get(a, before.images[f]),
      get(b, after.images[f]),
    ])
    const lock = locks.has(f)
    const counts = first.equals(last)
      ? { changedPixels: 0, protectedChanges: 0 }
      : await a.page.evaluate(
          ({ x, y, boxes, lock }) => window.visual.compare(x, y, boxes, lock),
          {
            x: first.toString('base64'),
            y: last.toString('base64'),
            boxes,
            lock,
          },
        )
    rows.push({ frame: f, lock, ...counts })
  }
  return {
    rows,
    protectedChanges: rows.reduce((n, r) => n + r.protectedChanges, 0),
    changedPixels: rows.reduce((n, r) => n + r.changedPixels, 0),
  }
}
export async function openVisual() {
  const code = (
    await build({
      entryPoints: [
        fileURLToPath(
          new URL('../../src/film/visual-browser.ts', import.meta.url),
        ),
      ],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'visual',
      minify: true,
    })
  ).outputFiles[0]!.text
  const browser = await chromium.launch({
    args: ['--disable-partial-raster', '--force-color-profile=srgb'],
  })
  let tools: Awaited<ReturnType<typeof openReview>> | undefined
  const create = async () => {
    const page = await browser.newPage({ offline: true, deviceScaleFactor: 1 })
    await page.setContent(
      '<!doctype html><body style="margin:0;width:100vw;height:100vh;overflow:hidden"></body>',
    )
    await page.addScriptTag({ content: code })
    return session(page)
  }
  try {
    const [a, b] = await Promise.all([create(), create()])
    return {
      close: async () => {
        await tools?.close()
        await browser.close()
      },
      async run(input: unknown, raw: unknown, out: string) {
        const source = parseFilm(input),
          p = visualReviewSchema.parse(raw)
        const config = p.repair
        if (
          config?.route === 'mechanical' &&
          (!p.mechanical?.checks.some((c) => c.id === config.check) ||
            p.checks.some((c) => c.id === config.check))
        )
          throw Error('Select a unique mechanical check')
        if (
          config?.route === 'weather' &&
          (!p.sequence?.rules.some(
            (r) =>
              r.id === config.rule &&
              r.domain === 'particles' &&
              r.policy === 'continue',
          ) ||
            !p.checks.some(
              (c) => c.id === config.check && c.kind === 'weather',
            ))
        )
          throw Error('Select a declared weather check and continuation')
        const layout = scheduleReview(source, p)
        mkdirSync(out)
        const mechanical = async (
          film: FilmProject,
          tag: string,
          select?: string,
        ) => {
          if (!p.mechanical) return
          tools ??= await openReview()
          return tools.run(film, p.mechanical, join(out, tag), select, true)
        }
        const geometry = await mechanical(source, 'geometry')
        const offset = p.mechanical
          ? layout.starts[
              source.shots.findIndex((s) => s.id === p.mechanical!.shot)
            ]!
          : 0
        const extra = geometry?.findings.map((f) => f.worstFrame + offset) ?? []
        const before = await collect(a, source, p, out, 'before', extra)
        function include(rows: typeof before, g: typeof geometry) {
          for (const f of g?.findings ?? []) {
            const frame = f.worstFrame + offset
            rows.findings.push({
              rule: f.check,
              frame,
              image: rows.images[frame]!,
              range: [f.range[0] + offset, f.range[1] + offset],
              category: 'measured',
              confidence: f.confidence === 'high' ? 'high' : 'medium',
              target: f.targets.join(', '),
              severity: 'major',
              suggestion: f.proposal.reason,
              value: f.measured,
              threshold: f.threshold,
            })
          }
        }
        include(before, geometry)
        const continuity = p.sequence
          ? inspectSequence(source, p.sequence)
          : undefined
        const reasons: string[] = []
        let attempts = 0,
          accepted = false,
          undoVerified = false,
          audioVerified = false
        let comparison: Awaited<ReturnType<typeof verifyPixels>> | undefined,
          after: typeof before | undefined
        const original = fingerprint(source)
        const problem = before.findings.find(
          (f) =>
            f.rule === config?.check &&
            f.category === 'measured' &&
            f.confidence === 'high',
        )
        if (config && problem) {
          try {
            let candidate: FilmProject,
              changes: Change[] = []
            const weather: Undo['weather'] = []
            if (config.route === 'weather') {
              if (
                !continuity?.findings.some(
                  (f) =>
                    f.rule === config.rule && inside(problem.frame, f.range),
                )
              )
                throw Error('No corresponding mechanical weather violation')
              attempts++
              const fix = previewSequence(source, p.sequence!, {
                operation: 'repair',
                rule: config.rule,
              })
              candidate = fix.film
              for (const { shot } of fix.impact.changed)
                weather.push({
                  shot,
                  before: source.shots.find((s) => s.id === shot)!.particles,
                })
            } else {
              const issue = geometry?.findings.find(
                (f) =>
                  f.check === config.check &&
                  f.confidence === 'high' &&
                  f.proposal.edits.length,
              )
              if (!issue) throw Error('No safe motion proposal')
              const result = (await mechanical(
                source,
                'motion-trial',
                issue.id,
              ))!
              attempts = result.repair.attempts.length
              if (!result.repair.accepted)
                throw Error('M34 rejected the motion change')
              changes = result.repair.attempts.flatMap((x) => x.edits)
              candidate = revise(source, changes)
            }
            const undo: Undo = {
              version: 1,
              original,
              revision: fingerprint(candidate),
              weather,
              changes,
            }
            undoVerified =
              fingerprint(
                undoVisual(candidate, JSON.parse(JSON.stringify(undo))),
              ) === original
            audioVerified = sound(source, p) === sound(candidate, p)
            if (!undoVerified) reasons.push('undo-mismatch')
            if (!audioVerified) reasons.push('audio-mismatch')
            if (
              p.sequence &&
              inspectSequence(candidate, p.sequence).findings.length
            )
              reasons.push('downstream-continuity')
            const recheck = await mechanical(candidate, 'recheck')
            after = await collect(b, candidate, p, out, 'after', [
              ...before.frames,
              ...(recheck?.findings.map((f) => f.worstFrame + offset) ?? []),
            ])
            include(after, recheck)
            reasons.push(
              ...regressionReasons(
                before.findings,
                after.findings,
                config.check,
              ),
            )
            comparison = await verifyPixels(
              a,
              b,
              source,
              candidate,
              p,
              out,
              before,
              after,
            )
            if (comparison.protectedChanges) reasons.push('protected-pixels')
            if (!comparison.changedPixels) reasons.push('no-visible-change')
            if (!reasons.length) {
              save(join(out, 'undo.json'), undo)
              writeFileSync(
                join(out, 'candidate.film.json'),
                JSON.stringify(candidate),
                { flag: 'wx' },
              )
              accepted = true
            }
          } catch (e) {
            reasons.push(String(e))
          }
        }
        const report = {
          version: 1,
          compiler: p.compiler,
          renderer: browser.version(),
          original,
          plan: fingerprint(p),
          limits,
          before,
          after,
          continuity,
          mechanicalFindings: geometry?.findings.length,
          repair: {
            accepted,
            attempts,
            reasons,
            undoVerified,
            audioVerified,
            comparison,
          },
        }
        save(join(out, 'review.json'), report)
        save(join(out, 'plan.json'), p)
        return report
      },
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}
