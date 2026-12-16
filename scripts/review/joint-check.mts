import { chromium, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import type { FilmProject } from '../../src/film/core'
import { classify, type TraceFrame } from '../../src/film/trace'
import {
  JointProblem,
  type JointJob,
  type JointPlan,
} from '../../src/characters/joint-coverage'
import { tracePlan } from './reach-session'
import { sampleFrame, mount } from './trace-cli.mts'
import type { Point } from '../../src/motion/spaces'
declare global {
  interface Window {
    jointProbe: typeof import('./joint-probe')
  }
}

function isolate(film: FilmProject, id: string) {
  const s = film.shots.find((s) => s.id === id)!
  return {
    ...film,
    shots: [s],
    projects: { [s.project]: film.projects[s.project]! },
    audio: undefined,
  }
}
function single(end: number, target: string, point: Point) {
  return {
    version: 1,
    start: 0,
    end,
    pairs: [
      {
        id: 'reference',
        subject: { target, point },
        support: { target: '$document', point: [0, 0] },
        contacts: [[0, end]],
        tolerance: 0,
      },
    ],
  }
}
function delta(a: number[], b: number[]) {
  return a.length !== b.length
    ? Infinity
    : Math.max(0, ...a.map((v, i) => Math.abs(v - b[i]!)))
}
function travel(row: TraceFrame, job: JointJob) {
  const rig = job.arm?.reach
  if (!rig) return
  const [pad, , wrist] = row.measurements
  const mark = pad!.support.document
  if (!mark || !pad!.subject.document || wrist?.gap === undefined)
    throw Error('Missing reach landmarks at ' + row.projectFrame)
  const axis = rig.axis
  const contact = rig.contacts.some(
    ([a, b]) => row.projectFrame >= a && row.projectFrame < b,
  )
  return {
    contact,
    gap: pad!.gap,
    tip: pad!.subject.document,
    mark,
    depth: (mark[0] * axis[0] + mark[1] * axis[1]) / Math.hypot(...axis),
    wrist: wrist.gap,
    ok:
      (!contact || classify(pad!, true, 0.01) === 'contact') &&
      wrist.gap <= 0.01,
  }
}
async function read(page: Page, job: JointJob, i: number) {
  const row = await sampleFrame(page, i)
  const geometry = await page.evaluate(
    (job) => window.jointProbe.inspect(job),
    job,
  )
  const image = (await page.screenshot({ type: 'jpeg', quality: 93 })).toString(
    'base64',
  )
  return {
    ...geometry,
    image,
    frame: row.projectFrame,
    reach: travel(row, job),
  }
}
type Take = Awaited<ReturnType<typeof read>>
function compare(before: Take, after: Take) {
  const failures = after.strips
    .filter((v) => !v.ok)
    .map((v) => v.name + ' · ' + v.issue)
  const dims = delta(before.dims, after.dims)
  const motion = delta(before.transforms, after.transforms)
  if (after.dims.some((v) => !Number.isFinite(v) || v <= 0) || dims > 0.001)
    failures.push('Palm or thumb dimensions changed')
  if (before.frame !== after.frame || motion > 0.001)
    failures.push('Pose changed')
  const a = before.reach,
    b = after.reach
  if (after.padPainted === false)
    failures.push('Index drawing misses the driven pad')
  if (
    a &&
    b &&
    (!b.ok ||
      !a.ok ||
      delta(a.tip, b.tip) > 0.001 ||
      delta(a.mark, b.mark) > 0.001)
  )
    failures.push('Contact or fingertip changed')
  return { frame: after.frame, before, after, failures, dims, motion }
}
function summary(frames: ReturnType<typeof compare>[], job: JointJob) {
  const rig = job.arm?.reach
  const contacts = frames.filter((r) => r.after.reach?.contact)
  const lows = frames
    .filter((r, i) => {
      const depth = r.after.reach?.depth
      if (depth === undefined || !i || i === frames.length - 1) return false
      return (
        depth > frames[i - 1]!.after.reach!.depth + 0.0001 &&
        depth >= frames[i + 1]!.after.reach!.depth - 0.0001
      )
    })
    .map((r) => r.frame)
  if (rig) {
    if (
      contacts.length !== rig.contacts.reduce((n, [a, b]) => n + b - a, 0) ||
      JSON.stringify(lows) !== JSON.stringify(rig.lows)
    )
      frames[0]!.failures.push('Impact frames changed')
  }
  const failed = frames.find((r) => r.failures.length)
  const stripCounts = job.strips.map((s, i) => ({
    name: s.name,
    count: s.count,
    minimum: s.minimum,
    before: Math.min(...frames.map((r) => r.before.strips[i]!.count)),
    after: Math.min(...frames.map((r) => r.after.strips[i]!.count)),
  }))
  return {
    ok: !failed,
    first: failed?.frame,
    lows,
    contacts: contacts.length,
    peak: Math.max(0, ...contacts.map((r) => r.after.reach?.gap ?? Infinity)),
    maxPalmChange: Math.max(...frames.map((r) => r.dims)),
    maxTransformChange: Math.max(...frames.map((r) => r.motion)),
    stripCounts,
  }
}
const launch = () =>
  chromium.launch({
    args: ['--disable-partial-raster', '--force-color-profile=srgb'],
  })
export async function verifyJoints(
  source: FilmProject,
  revised: FilmProject,
  plan: JointPlan,
) {
  const script = (
    await build({
      entryPoints: [
        fileURLToPath(new URL('./joint-probe.ts', import.meta.url)),
      ],
      bundle: true,
      platform: 'browser',
      format: 'iife',
      globalName: 'jointProbe',
      write: false,
      minify: true,
    })
  ).outputFiles[0]!.text
  const browser = await launch()
  const shots = []
  try {
    const pages = await Promise.all(
      [source, revised].map(async () => {
        const page = await browser.newPage({
          deviceScaleFactor: Math.min(1, 1280 / source.width),
        })
        await page.route('**/*', (r) => r.abort())
        return page
      }),
    )
    for (const job of plan.jobs) {
      const films = [source, revised].map((f) => isolate(f, job.shot))
      const shot = films[0]!.shots[0]!,
        n = shot.durationFrames
      const rig = job.arm?.reach
      if (
        rig &&
        (rig.fps !== source.fps ||
          rig.chart[0]?.[0] !== shot.motionStartFrame ||
          rig.chart.length !== n ||
          !Math.hypot(...rig.axis))
      )
        throw Error('Expected matching reach timing and a press direction')
      const trace = rig
        ? tracePlan(films[0]!, rig)
        : single(n, job.strips[0]!.front, job.strips[0]!.from)
      await Promise.all(
        pages.map(async (page, i) => {
          await mount(page, films[i]!, trace)
          await page.addScriptTag({ content: script })
        }),
      )
      const frames = []
      try {
        for (let i = 0; i < n; i++) {
          const pair = await Promise.all(
            pages.map((page) => read(page, job, i)),
          )
          frames.push(compare(pair[0]!, pair[1]!))
        }
      } finally {
        await Promise.all(
          pages.map((p) => p.evaluate(() => window.traceSession.destroy())),
        )
      }
      shots.push({ id: job.shot, summary: summary(frames, job), frames })
    }
  } finally {
    await browser.close()
  }
  return {
    ok: shots.every((s) => s.summary.ok),
    width: source.width,
    height: source.height,
    fps: source.fps,
    shots,
  }
}
export type JointReview = Awaited<ReturnType<typeof verifyJoints>>
export async function failureCrop(film: FilmProject, e: JointProblem) {
  const browser = await launch()
  try {
    const page = await browser.newPage()
    await page.route('**/*', (r) => r.abort())
    const isolated = isolate(film, e.shot),
      s = isolated.shots[0]!
    await mount(page, isolated, single(s.durationFrames, e.target, e.point))
    const row = await sampleFrame(page, e.frame - s.motionStartFrame)
    const [u, v] = row.measurements[0]!.subject.screen ?? [
      film.width / 2,
      film.height / 2,
    ]
    const width = Math.min(film.width, 670),
      height = Math.min(film.height, 500)
    const x = Math.max(
      0,
      Math.min(film.width - width, Math.round(u - width / 2)),
    )
    const y = Math.max(
      0,
      Math.min(film.height - height, Math.round(v - height / 2)),
    )
    return await page.screenshot({ type: 'png', clip: { x, y, width, height } })
  } finally {
    await browser.close()
  }
}
