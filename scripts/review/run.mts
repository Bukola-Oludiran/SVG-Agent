import { chromium, type Page } from '@playwright/test'
import { z } from 'zod'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { digest } from '../../src/project/exchange'
import {
  BlindCompositionEvidenceSchema,
  BLIND_COMPOSITION_SCHEMA_VERSION,
} from '../../src/agent/blind-composition'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { continuityReport } from '../../src/film/revisions'
import {
  reviewSchema,
  context,
  metrics,
  findings,
  summarize,
  violations,
  waived,
  type Observation,
  type Plan,
  type Change,
} from '../../src/film/review'
import { judge, revise, verificationFrames } from '../../src/film/repair'
import type * as Tools from '../../src/film/review-browser'

declare global {
  interface Window {
    reviewTools: typeof Tools
  }
}
const hash = (value: unknown) => digest(JSON.stringify(value))
const record = z
  .object({
    version: z.literal(1),
    original: z.string(),
    revision: z.string(),
    changes: z
      .array(
        z
          .object({
            project: z.string(),
            track: z.string(),
            key: z.number().int().nonnegative(),
            field: z.enum(['value', 'time']),
            before: z.number().finite(),
            after: z.number().finite(),
          })
          .strict(),
      )
      .min(1)
      .max(4),
  })
  .strict()
export function undoReview(film: FilmProject, input: unknown) {
  const log = record.parse(input)
  if (hash(film) !== log.revision) throw Error('The revision has changed')
  const original = revise(film, log.changes, true)
  if (hash(original) !== log.original) throw Error('Undo verification failed')
  return original
}
async function scan(page: Page, film: FilmProject, plan: Plan) {
  const { shot, targets } = context(film, plan)
  const picture = {
    ...film,
    audio: undefined,
    shots: [shot],
    projects: { [shot.project]: film.projects[shot.project]! },
  }
  return page.evaluate(
    ({ picture, targets }) => window.reviewTools.scan(picture, targets),
    { picture, targets },
  )
}
async function capture(page: Page, frame: number) {
  await page.evaluate((f) => window.reviewTools.show(f), frame)
  return page.screenshot({ type: 'png', animations: 'disabled' })
}
async function packet(page: Page, png: Buffer, out: string) {
  const evidenceId = 'blind-' + digest(png).slice(0, 32)
  const dir = join(out, 'blind', evidenceId)
  await mkdir(dir, { recursive: true })
  const images = []
  for (const role of ['primary', 'thumbnail'] as const) {
    const filename = 'frame-' + role + '.png'
    const view = await page.evaluate(
      ({ png, w }) => window.reviewTools.resize(png, w),
      { png: png.toString('base64'), w: role === 'primary' ? 768 : 256 },
    )
    const bytes = Buffer.from(view.png, 'base64')
    await writeFile(join(dir, filename), bytes)
    images.push({
      role,
      filename,
      width: view.width,
      height: view.height,
      sha256: digest(bytes),
    })
  }
  const evidence = BlindCompositionEvidenceSchema.parse({
    schemaVersion: BLIND_COMPOSITION_SCHEMA_VERSION,
    evidenceId,
    images,
  })
  await writeFile(join(dir, 'evidence.json'), JSON.stringify(evidence, null, 2))
  return evidenceId
}

async function verify(
  page: Page,
  before: Buffer,
  after: Buffer,
  plan: Plan,
  pose: Observation,
) {
  const boxes = plan.regions.map(([x, y, width, height]) => ({
    x,
    y,
    width,
    height,
  }))
  for (const id of plan.protect) {
    const b = pose.nodes[id]!
    boxes.push({
      x: b.x - 1,
      y: b.y - 1,
      width: b.width + 2,
      height: b.height + 2,
    })
  }
  const locked = plan.lockedFrames.includes(pose.frame)
  const a = digest(before),
    b = digest(after)
  const counts =
    a === b
      ? { protectedChanges: 0, changedPixels: 0 }
      : await page.evaluate(
          ({ a, b, boxes, locked }) =>
            window.reviewTools.compare(a, b, boxes, locked),
          {
            a: before.toString('base64'),
            b: after.toString('base64'),
            boxes,
            locked,
          },
        )
  return { frame: pose.frame, before: a, after: b, locked, ...counts }
}

export async function openReview() {
  const result = await build({
    entryPoints: [
      fileURLToPath(
        new URL('../../src/film/review-browser.ts', import.meta.url),
      ),
    ],
    bundle: true,
    format: 'iife',
    globalName: 'reviewTools',
    platform: 'browser',
    write: false,
  })
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-partial-raster'],
  })
  async function open() {
    const page = await browser.newPage({
      offline: true,
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    })
    await page.setContent(
      '<!doctype html><body style="margin:0;width:100vw;height:100vh;overflow:hidden"></body>',
    )
    await page.addScriptTag({ content: result.outputFiles[0]!.text })
    return page
  }
  try {
    const [base, trial] = await Promise.all([open(), open()])
    return {
      close: () => browser.close(),
      async run(
        input: unknown,
        settings: unknown,
        out: string,
        select?: string,
        proposalOnly = false,
      ) {
        const film = parseFilm(input),
          plan = reviewSchema.parse(settings),
          ctx = context(film, plan)
        const { width, height } = film
        for (const page of [base, trial])
          await page.setViewportSize({ width, height })
        const rows = await scan(base, film, plan)
        const measured = metrics(film, plan, rows)
        const issues = findings(film, plan, rows, measured)
        const selected =
          select === 'first'
            ? issues.find((f) => f.proposal.edits.length)
            : issues.find((f) => f.id === select)
        if (select && select !== 'first' && !selected)
          throw Error('Unknown finding ID')
        await mkdir(out)
        await mkdir(join(out, 'evidence'))
        const save = (file: string, data: unknown) =>
          writeFile(join(out, file), JSON.stringify(data, null, 2), {
            flag: 'wx',
          })
        const original = hash(film)
        const cuts = continuityReport(film).cuts
        const acknowledged = violations(plan, measured).flatMap((m) => {
          const e = waived(plan, m)
          return e ? [{ ...m, reason: e.reason, target: e.target }] : []
        })
        const packets = []
        for (const frame of plan.reviewFrames) {
          const image = await capture(base, frame)
          packets.push({ frame, evidenceId: await packet(base, image, out) })
        }
        for (const issue of issues)
          await writeFile(
            join(out, issue.image),
            await capture(base, issue.worstFrame),
          )
        const attempts = []
        let accepted = false,
          current = film,
          request = selected
        const changes: Change[] = []
        if (selected) {
          for (
            let number = 1;
            number <= 2 && request?.proposal.edits.length;
            number++
          ) {
            changes.push(...request.proposal.edits)
            const next = revise(current, request.proposal.edits)
            const log = { version: 1, original, revision: hash(next), changes }
            const undo = hash(undoReview(next, log)) === original
            const revised = await scan(trial, next, plan)
            const after = metrics(next, plan, revised)
            const frames = verificationFrames(film, next, plan, selected)
            const comparisons = []
            const image = 'evidence/attempt-' + number + '.png'
            for (const frame of frames) {
              const [a, b] = await Promise.all([
                capture(base, frame),
                capture(trial, frame),
              ])
              comparisons.push(await verify(base, a, b, plan, rows[frame]!))
              if (frame === selected.worstFrame)
                await writeFile(join(out, image), b)
            }
            const pixels = comparisons.reduce(
              (acc, row) => ({
                changedPixels: acc.changedPixels + row.changedPixels,
                protectedChanges: acc.protectedChanges + row.protectedChanges,
              }),
              { changedPixels: 0, protectedChanges: 0 },
            )
            const decision = judge(
              plan,
              selected,
              measured,
              after,
              rows,
              revised,
              pixels,
              undo,
            )
            const newCuts = continuityReport(next).cuts
            if (
              newCuts.some((cut, i) =>
                cut.review.some((w) => !cuts[i]!.review.includes(w)),
              )
            ) {
              decision.reasons.push('new-cut-warning')
              decision.accepted = decision.retry = false
            }
            const remaining = findings(next, plan, revised, after)
            attempts.push({
              number,
              image,
              edits: request.proposal.edits,
              undo,
              ...pixels,
              ...decision,
              comparisons,
              remaining: remaining.map((f) => f.id),
            })
            if (decision.accepted) {
              if (!proposalOnly) {
                await save('undo.json', log)
                await writeFile(
                  join(out, 'repaired.film.json'),
                  JSON.stringify(next),
                  { flag: 'wx' },
                )
              }
              accepted = true
              break
            }
            if (!decision.retry) break
            request = remaining.find(
              (f) =>
                f.check === selected.check &&
                f.range[0] < selected.range[1] &&
                f.range[1] > selected.range[0],
            )
            current = next
          }
        }
        const report = {
          version: 1,
          original,
          shot: plan.shot,
          firstFilmFrame: ctx.start,
          checkedFrames: rows.length,
          renderer: browser.version(),
          findings: issues,
          acknowledged,
          continuity: cuts,
          motion: summarize(plan, rows, film.fps),
          narrative: {
            status: 'pending',
            packets,
            questions: [
              'What action did you see?',
              'When did you recognize the carrier?',
            ],
          },
          repair: { selected: selected?.id ?? null, accepted, attempts },
        }
        await save('report.json', report)
        await save('plan.json', plan)
        return report
      },
    }
  } catch (err) {
    await browser.close()
    throw err
  }
}
export async function reviewCommand(
  film: FilmProject,
  settings: unknown,
  out: string,
  select?: string,
) {
  const studio = await openReview()
  try {
    const result = await studio.run(film, settings, out, select)
    console.log(
      JSON.stringify({
        out,
        frames: result.checkedFrames,
        findings: result.findings.map((f) => f.id),
        accepted: result.repair.accepted,
        attempts: result.repair.attempts.length,
        narrative: result.narrative.status,
      }),
    )
  } finally {
    await studio.close()
  }
}
