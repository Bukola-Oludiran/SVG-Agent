import type { FilmProject } from '../../src/film/core'
import { evaluateFilm, parseFilm } from '../../src/film/core'
import {
  stageReport,
  weatherVerdict,
  canPreviewWeather,
  type Mark,
  type StagingPlan,
} from '../../src/film/staging'
import { observedSnow } from '../../src/film/correction'
import { previewSequence } from '../../src/film/continuity/compile'
import { channel } from '../performance/switch.mts'
import type { Driver } from './capture.mts'
import { readFileSync } from 'node:fs'

export type Proof = {
  title: string
  frame: number
  status: string
  full: string
  small: string
  mask: string
  crop: string
  changed: number
  support: number
}
async function sample(d: Driver, frame: number, m: Mark, weather = false) {
  const src = await d.shot()
  const row = await d.measure(src, m, frame, weather)
  const views = await d.page.evaluate((s) => window.staging.views(s), src)
  return { row, views }
}
export async function faults(d: Driver, film: FilmProject, p: StagingPlan) {
  const cases: Proof[] = []
  for (const [title, id, frame] of [
    ['Hand across the eye', 'EyeEdge', 262],
    ['Pupil behind the rim', 'Glasses', 395],
    ['Suit exposed early', 'Suit', 360],
    ['Switch below the frame', 'Suit', 366],
    ['Hand intentionally covers eye', 'EyeEdge', 262],
  ] as const) {
    const f = structuredClone(film),
      bus = f.projects.bus!
    const m = structuredClone(
      p.beats.flatMap((b) => b.marks).find((m) => m.id === id)!,
    )
    if (id === 'EyeEdge') channel(bus, 'hail', 'rotation').keys[1]!.value = -27
    if (frame === 360)
      for (const name of ['realtor', 'hawker', 'cap', 'specs'])
        channel(bus, name, 'visible').keys[1]!.time = 360 / 24
    if (id === 'Glasses') {
      // Move the vertical rim over the right pupil on this copy only.
      bus.motion.tracks.push({
        id: 'test-rim',
        target: 'specs',
        property: 'x',
        keys: [{ time: 0, value: 26, ease: 'hold' }],
      })
    }
    await d.mount(parseFilm(f))
    await d.seek(frame)
    const { row, views } = await sample(d, frame, m)
    m.range = [frame, frame + 1]
    m.exceptions = []
    if (m.reveal !== undefined && frame >= m.reveal) delete m.reveal
    if (title.startsWith('Hand intentionally')) {
      m.exceptions = [
        {
          range: m.range,
          kind: 'covered',
          reason: 'The hand shields his eye',
          witness: 'hail',
        },
      ]
      row.witness = (
        await d.measure(
          await d.shot(),
          { ...m, target: 'hail', rect: undefined },
          frame,
          false,
          m,
        )
      ).changed
    }
    const result = stageReport(
      {
        ...p,
        cuts: [],
        beats: [
          {
            shot: 'test',
            title,
            primary: m.id,
            marks: [m],
            range: m.range,
            competition: 12,
          },
        ],
      },
      [row],
      film.width,
    )
    const status = result.findings[0]?.kind ?? 'clear'
    console.log(title, status, row.changed, row.support)
    cases.push({ ...views, ...row, title, status })
  }
  if (
    cases.map((c) => c.status).join() !==
    'occlusion,occlusion,early reveal,clear,covered'
  )
    throw Error('Recheck seeded shots')
  return cases
}

export async function night(d: Driver, film: FilmProject) {
  const sequence = JSON.parse(
    readFileSync(
      new URL('../../examples/continuity/bell.sequence.json', import.meta.url),
      'utf8',
    ),
  )
  const { film: fixed, impact } = previewSequence(film, sequence, {
    operation: 'repair',
    rule: 'night-air',
  })
  const zero = structuredClone(fixed)
  for (const e of zero.shots.at(-1)!.particles!.emitters) e.opacity = 0
  const cases: Proof[] = []
  const m: Mark = {
    id: 'night',
    target: 'blossom',
    range: [1295, 1300],
    minPixels: 1,
    overlap: 0,
    minimum320: 8,
    exceptions: [],
  }
  async function run(
    f: FilmProject,
    title: string,
    frames: number[],
    cover = false,
  ) {
    await d.mount(f)
    const rows = []
    for (const frame of frames) {
      await d.seek(frame)
      if (cover)
        await d.page.evaluate(() => {
          const veil = document.createElement('div')
          veil.id = 'foreground'
          veil.style.cssText =
            'position:fixed;inset:0;z-index:200;background:repeating-linear-gradient(90deg,#1e2440 0px,#1e2440 50px,#262e4b 52px,#262e4b 55px)'
          document.body.append(veil)
        })
      const { row, views } = await sample(d, frame, m, true)
      const s = evaluateFilm(f, frame)
      const active = observedSnow(
        f,
        {
          id: 'night',
          source: m.target,
          shot: s.shotId,
          project: s.projectId,
          camera: '',
          crop: [0, 0, f.width, f.height],
          range: m.range,
          guard: [],
          dependents: [],
          detector: { kind: 'snow', rule: 'night-air' },
          limit: 0,
          effect: 'Night air',
        },
        frame,
      )
      const layer = !!f.shots[s.shotIndex]!.particles?.emitters.some(
        (e) => e.id === m.target,
      )
      const probe = { active, layer, changed: row.changed, covered: cover }
      const status = weatherVerdict(probe)
      console.log(title, frame, status, active, probe.changed)
      cases.push({ ...views, ...row, title, status, crop: '' })
      rows.push(probe)
      if (cover) {
        await d.page.evaluate(() =>
          document.getElementById('foreground')!.remove(),
        )
        cases.push({
          ...cases.at(-1)!,
          title: 'Declared shelter',
          status: weatherVerdict({
            ...probe,
            shelter: 'Inside the covered passage',
          }),
        })
      }
    }
    return rows
  }
  const frames = [1296, 1297, 1298, 1299]
  const [out] = await run(film, 'Before the cut', [1295])
  const before = await run(film, 'Original ending', frames)
  const after = await run(fixed, 'Continuous ending', frames)
  const transparent = await run(zero, 'Zero opacity', [1296])
  const blocked = await run(fixed, 'Foreground test', [1296, 1297], true)
  const checks = frames.map((frame, i) => ({
    frame,
    before: before[i]!,
    after: after[i]!,
  }))
  const phaseMatches =
    !impact.after.length && weatherVerdict(out!) === 'visible'
  const preview = canPreviewWeather(checks, phaseMatches)
  if (
    !preview ||
    weatherVerdict(transparent[0]!) !== 'transparent or empty' ||
    blocked.some((b) => weatherVerdict(b) !== 'blocked') ||
    canPreviewWeather(
      checks.slice(0, 2).map((c, i) => ({ ...c, after: blocked[i]! })),
      phaseMatches,
    )
  )
    throw Error('Unverified night repair')
  return { cases, checks, preview, before: impact.before, after: impact.after }
}
export async function signPreview(
  d: Driver,
  film: FilmProject,
  plan: StagingPlan,
) {
  const f = structuredClone(film),
    track = channel(f.projects.lagoon!, 'listing', 'visible')
  const key = track.keys.find((k) => k.time === 675 / f.fps)
  if (!key || key.value !== 0) throw Error('Changed listing key')
  key.value = 1
  const m = plan.beats.flatMap((b) => b.marks).find((m) => m.id === 'Listing')!
  const cases: Proof[] = []
  await d.mount(f)
  for (const frame of [674, 675, 676]) {
    await d.seek(frame)
    const { row, views } = await sample(d, frame, m)
    if (row.changed < m.minPixels) throw Error('Sign still missing')
    cases.push({ ...views, ...row, title: 'Sign held', status: 'preview' })
  }
  return { film: f, cases }
}
