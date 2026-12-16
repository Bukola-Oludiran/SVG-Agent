import { z } from 'zod'
import { evaluateFilm, totalFrames, targetIds, type FilmProject } from './core'
import { inside } from './visual-review'
import { fingerprint } from './continuity/schema'

const n = z.number().finite(),
  f = n.int().min(0),
  id = z.string().trim().min(1).max(100)
const interval = z.tuple([f, f]).refine(([a, b]) => a < b, 'Empty beat')
const region = z.tuple([n, n, n.positive(), n.positive()])
const mark = z
  .object({
    id,
    target: id,
    rect: region.optional(),
    range: interval,
    reveal: f.optional(),
    overlap: n.min(0).max(1),
    minPixels: f.positive().default(6),
    textHeight: n.positive().optional(),
    minimum320: n.positive().default(8),
    exceptions: z
      .array(
        z
          .object({
            range: interval,
            kind: z.enum(['blink', 'covered']),
            witness: id,
            reason: id,
          })
          .strict(),
      )
      .max(32)
      .default([]),
  })
  .strict()
export type Mark = z.infer<typeof mark>
export const domains = [
  'gaze',
  'owner',
  'direction',
  'costume',
  'light',
  'wind',
  'weather',
  'phase',
] as const
const state = z
  .object({
    gaze: id,
    owner: id,
    direction: id,
    costume: id,
    light: id,
    wind: id,
    weather: id,
    phase: n,
    layer: id,
  })
  .strict()
const change = z
  .object({
    field: z.enum(domains),
    kind: z.enum(['change', 'reversal', 'timeJump', 'shelter']),
    reason: id,
  })
  .strict()
const cut = z
  .object({
    frame: f,
    scene: id,
    outgoing: id,
    incoming: id,
    before: state,
    after: state,
    changes: z.array(change).max(8),
  })
  .strict()
export const stagingPlan = z
  .object({
    version: z.literal(1),
    film: id,
    question: id,
    beats: z
      .array(
        z
          .object({
            shot: id,
            title: id,
            primary: id,
            secondary: id.optional(),
            competition: n.positive().default(12),
            range: interval,
            marks: z.array(mark).min(1).max(12),
          })
          .strict(),
      )
      .min(1)
      .max(32),
    cuts: z.array(cut).max(128),
  })
  .strict()
export type StagingPlan = z.infer<typeof stagingPlan>
export type Reading = {
  frame: number
  id: string
  changed: number
  support: number
  witness?: number
  scale: number
  center: [number, number]
  crop: string
  mask: string
}
export type ShotFrame = {
  frame: number
  shot: string
  small: string
  full: string
}
export type Finding = {
  frame: number
  end: number
  id: string
  kind: string
  reason: string
  accepted: boolean
}

export function validateStaging(film: FilmProject, raw: unknown) {
  const p = stagingPlan.parse(raw),
    length = totalFrames(film),
    names = new Set<string>()
  if (p.film !== film.id) throw Error('Wrong staging film')
  let last = -1,
    count = 0
  for (const beat of p.beats) {
    const [a, b] = beat.range,
      s = evaluateFilm(film, a)
    if (
      a < last ||
      b > length ||
      s.shotId !== beat.shot ||
      evaluateFilm(film, b - 1).shotId !== beat.shot
    )
      throw Error('Check shot range ' + beat.shot)
    last = b
    const project = film.projects[s.projectId]!
    if (project.asset.kind !== 'svg') throw Error('Staging needs SVG landmarks')
    const parts = targetIds(project)
    for (const m of beat.marks) {
      const [l, h] = m.range
      if (
        l < a ||
        h > b ||
        names.has(m.id) ||
        !parts.has(m.target) ||
        (m.reveal !== undefined && !inside(m.reveal, m.range))
      )
        throw Error('Invalid landmark ' + m.id)
      count += h - l
      names.add(m.id)
      let stop = l
      for (const e of m.exceptions) {
        if (
          e.range[0] < stop ||
          e.range[1] > h ||
          e.range[0] < (m.reveal ?? l) ||
          e.witness === m.target ||
          !parts.has(e.witness)
        )
          throw Error('Invalid exception ' + m.id)
        stop = e.range[1]
      }
    }
    const primary = beat.marks.find((m) => m.id === beat.primary)
    if (
      !primary ||
      primary.range[0] !== a ||
      primary.range[1] !== b ||
      (beat.secondary &&
        (!beat.marks.some((m) => m.id === beat.secondary) ||
          beat.primary === beat.secondary))
    )
      throw Error('Missing primary or secondary')
  }
  if (count > 1200) throw Error('Split review into smaller ranges')
  const seen = new Set<number>()
  for (const c of p.cuts) {
    if (
      !c.frame ||
      c.frame >= length ||
      seen.has(c.frame) ||
      evaluateFilm(film, c.frame - 1).shotId !== c.outgoing ||
      evaluateFilm(film, c.frame).shotId !== c.incoming ||
      evaluateFilm(film, c.frame).localFrame !== 0 ||
      new Set(c.changes.map((x) => x.field)).size !== c.changes.length
    )
      throw Error('Invalid cut ' + c.frame)
    seen.add(c.frame)
  }
  return p
}
export function cutFindings(p: StagingPlan) {
  const results: Finding[] = []
  for (const c of p.cuts)
    for (const field of domains) {
      const before = c.before[field],
        after = c.after[field]
      if (
        field === 'phase'
          ? c.after.phase === c.before.phase + 1
          : before === after
      )
        continue
      const approved = c.changes.find((v) => v.field === field)
      results.push({
        frame: c.frame,
        end: c.frame + 1,
        id: c.scene,
        kind: field,
        reason:
          String(before) +
          ' → ' +
          after +
          (approved ? ' · ' + approved.kind + ' · ' + approved.reason : ''),
        accepted: !!approved,
      })
    }
  return results
}
export function stageReport(p: StagingPlan, rows: Reading[], width: number) {
  const findings = cutFindings(p)
  const byKey = new Map(rows.map((r) => [r.id + '@' + r.frame, r]))
  if (byKey.size !== rows.length) throw Error('Duplicate sample')
  function at(id: string, frame: number) {
    const r = byKey.get(id + '@' + frame)
    if (
      !r ||
      !Number.isInteger(r.changed) ||
      !Number.isInteger(r.support) ||
      r.changed < 0 ||
      r.changed > r.support ||
      !Number.isFinite(r.scale) ||
      r.scale <= 0
    )
      throw Error('Unverified sample ' + id + ' at ' + frame)
    return r
  }
  const last = new Map<string, Finding>()
  function add(
    frame: number,
    id: string,
    kind: string,
    reason: string,
    accepted = false,
  ) {
    const key = JSON.stringify([id, kind, reason, accepted]),
      prior = last.get(key)
    if (prior?.end === frame) {
      prior.end++
      return
    }
    const issue = { id, frame, end: frame + 1, kind, reason, accepted }
    last.set(key, issue)
    findings.push(issue)
  }
  const first: Record<string, number | null> = Object.create(null)
  for (const beat of p.beats) {
    for (const m of beat.marks) {
      first[m.id] = null
      for (let frame = m.range[0]; frame < m.range[1]; frame++) {
        const r = at(m.id, frame),
          visible = r.changed >= m.minPixels
        if (visible && first[m.id] === null) first[m.id] = frame
        if (frame < (m.reveal ?? m.range[0])) {
          if (visible)
            add(frame, m.id, 'early reveal', 'Visible before frame ' + m.reveal)
          continue
        }
        const allow = m.exceptions.find((e) => inside(frame, e.range))
        if (!visible || r.changed < r.support * (1 - m.overlap)) {
          if (
            allow &&
            (r.witness ?? 0) >= m.minPixels &&
            (allow.kind === 'blink'
              ? r.support === 0
              : r.support >= m.minPixels)
          )
            add(frame, m.id, allow.kind, allow.reason, true)
          else
            add(
              frame,
              m.id,
              !visible ? 'missing' : 'occlusion',
              !visible
                ? 'Check visibility and framing'
                : 'Overlap exceeds the declared limit',
            )
        }
        if (
          visible &&
          m.textHeight &&
          (r.scale * m.textHeight * 320) / width < m.minimum320
        )
          add(frame, m.id, 'small text', 'Review lettering at 320 px')
      }
    }
    if (beat.secondary) {
      const m = beat.marks.find((m) => m.id === beat.secondary)!
      for (let frame = m.range[0] + 1; frame < m.range[1]; frame++) {
        const motion = (id: string) => {
          const a = at(id, frame - 1),
            b = at(id, frame)
          return Math.min(a.changed, b.changed) > 0
            ? Math.hypot(a.center[0] - b.center[0], a.center[1] - b.center[1])
            : 0
        }
        if (motion(m.id) > motion(beat.primary) + beat.competition)
          add(
            frame,
            m.id,
            'competing motion',
            'Review the faster secondary action',
          )
      }
    }
  }
  return { first, findings: findings.sort((a, b) => a.frame - b.frame) }
}

export const decision = z
  .object({
    version: z.literal(1),
    revision: z.string().regex(/^[a-f0-9]{64}$/),
    response: z
      .object({
        frame: f.nullable(),
        answer: z.string().trim().min(1).max(500),
      })
      .strict()
      .optional(),
    accepted: z
      .array(
        z
          .object({ key: id, reason: z.string().trim().min(1).max(500) })
          .strict(),
      )
      .max(1000),
  })
  .strict()
export type Decision = z.infer<typeof decision>
export const findingKey = (v: Finding) => fingerprint(v)
export function verifyDecision(
  raw: unknown,
  revision: string,
  issues: Finding[],
  length: number,
) {
  const d = decision.parse(raw)
  if (d.revision !== revision || (d.response?.frame ?? 0) >= length)
    throw Error('Wrong revision or response frame')
  const keys = new Set(issues.filter((i) => !i.accepted).map(findingKey))
  for (const a of d.accepted)
    if (!keys.delete(a.key)) throw Error('Unknown or duplicate decision')
  return d
}

export type WeatherProbe = {
  active: number
  changed: number
  layer: boolean
  covered: boolean
  shelter?: string
}
export function weatherVerdict(r: WeatherProbe) {
  if (r.shelter?.trim() && r.covered && !r.changed) return 'sheltered'
  if (r.covered) return 'blocked'
  if (!r.layer) return 'missing'
  if (!r.active) return 'transparent or empty'
  return r.changed > 0 ? 'visible' : 'blocked'
}
export function canPreviewWeather(
  checks: { frame: number; before: WeatherProbe; after: WeatherProbe }[],
  phaseMatches: boolean,
) {
  // Never approve a repair from particle counts alone.
  return (
    phaseMatches &&
    checks.length > 0 &&
    checks.every(
      ({ frame, before, after }, i) =>
        (!i || frame === checks[i - 1]!.frame + 1) &&
        ['missing', 'transparent or empty'].includes(weatherVerdict(before)) &&
        weatherVerdict(after) === 'visible' &&
        !before.shelter &&
        !after.shelter,
    )
  )
}
