import { z } from 'zod'
import { fingerprint } from './continuity/schema'
import {
  parseBodyPlan,
  parseBodyRig,
  validateBodySchedule,
} from '../characters/body'
import type { FilmProject } from './core'

const id = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,80}$/)
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const pin = z
  .object({
    id,
    kind: z.enum(['model', 'costume', 'voice', 'prop', 'location']),
    version: id,
    hash: digest,
  })
  .strict()
const facts = z.record(id, z.string().min(1).max(256))
const scene = z
  .object({
    id,
    project: id,
    shots: z.array(id).min(1),
    pins: z.array(pin).min(1),
    requires: facts.default({}),
    changes: facts.default({}),
  })
  .strict()
export const seriesSchema = z
  .object({
    version: z.literal(1),
    initial: facts.default({}),
    reels: z
      .array(z.object({ id, scenes: z.array(scene).min(1) }).strict())
      .min(1),
  })
  .strict()
export type Series = z.infer<typeof seriesSchema>
export type Pin = z.infer<typeof pin>
export function assetPin(
  id: string,
  kind: Pin['kind'],
  version: string,
  content: unknown,
): Pin {
  return pin.parse({ id, kind, version, hash: fingerprint(content) })
}
type Evidence = { rig: unknown; plan: unknown; assets: Pin[] }
const key = (p: Pin) => p.id + '@' + p.version
function unique(set: Set<string>, value: string) {
  if (set.has(value)) throw Error('Duplicate series ID ' + value)
  set.add(value)
}

// Bind each ordered film shot to one scene. Actors can share a prop during
// a transfer, but only the body plan's explicit owner keys transfer custody.
export function compileSeries(
  input: unknown,
  film: FilmProject,
  evidence: Map<string, Evidence>,
) {
  const source = seriesSchema.parse(input)
  const seenReels = new Set<string>(),
    seenScenes = new Set<string>(),
    seenShots = new Set<string>()
  const versions = new Map<string, string>(),
    kinds = new Map<string, Pin['kind']>()
  const owners = new Map<string, string>(),
    state = new Map(Object.entries(source.initial))
  const cuts: {
    reel: string
    scene: string
    shot: string
    start: number
    end: number
    before: Record<string, string>
    after: Record<string, string>
    facts: Record<string, string>
    pins: Pin[]
  }[] = []
  const transfers: { prop: string; from: string; to: string; frame: number }[] =
    []
  let index = 0,
    frame = 0
  for (const reel of source.reels) {
    unique(seenReels, reel.id)
    for (const s of reel.scenes) {
      unique(seenScenes, s.id)
      const actual = evidence.get(s.id)
      if (!actual || !film.projects[s.project])
        throw Error('Missing source for ' + s.id)
      const plan = parseBodyPlan(actual.plan)
      validateBodySchedule(parseBodyRig(actual.rig), plan)
      if (plan.fps !== film.fps) throw Error('Frame rate mismatch on ' + s.id)
      const ids = new Set<string>()
      for (const p of s.pins) {
        unique(ids, p.id)
        const v = key(p)
        if (kinds.has(p.id) && kinds.get(p.id) !== p.kind)
          throw Error('Asset kind changed for ' + p.id)
        if (versions.has(v) && versions.get(v) !== p.hash)
          throw Error('Conflicting revision ' + v)
        const found = actual.assets.find((a) => a.id === p.id)
        if (
          found?.kind !== p.kind ||
          found.version !== p.version ||
          found.hash !== p.hash
        )
          throw Error('Stale pin ' + v + ' in ' + s.id)
        kinds.set(p.id, p.kind)
        versions.set(v, p.hash)
      }
      if (
        s.pins.length !== actual.assets.length ||
        !s.pins.some((a) => a.kind === 'location')
      )
        throw Error('Incomplete inventory in ' + s.id)
      for (const actor of plan.actors)
        if (!s.pins.some((p) => p.id === actor.id && p.kind === 'model'))
          throw Error('Unpinned actor ' + actor.id)
      for (const [name, value] of Object.entries(s.requires))
        if (state.get(name) !== value)
          throw Error('Story mismatch on ' + name + ' in ' + s.id)
      for (const prop of plan.props) {
        if (!s.pins.some((a) => a.kind === 'prop' && a.id === prop.target))
          throw Error('Unpinned prop ' + prop.target)
        const first = prop.owners[0]!
        if (first.frame !== 0)
          throw Error('Require an owner at scene entry for ' + prop.target)
        const prior = owners.get(prop.target)
        if (prior && prior !== first.actor)
          throw Error(
            prop.target + ' must remain with ' + prior + ' in ' + s.id,
          )
        owners.set(prop.target, first.actor)
      }
      let local = 0
      for (const shot of s.shots) {
        unique(seenShots, shot)
        const item = film.shots[index++]
        if (
          !item ||
          item.id !== shot ||
          item.project !== s.project ||
          item.motionStartFrame !== local ||
          item.performance?.hold
        )
          throw Error('Shot order or clock mismatch on ' + shot)
        const end = local + item.durationFrames
        const before = Object.fromEntries(owners)
        for (const prop of plan.props) {
          for (const k of prop.owners) {
            if (k.frame < local || k.frame >= end) continue
            const from = owners.get(prop.target)!
            if (from !== k.actor)
              transfers.push({
                prop: prop.target,
                from,
                to: k.actor,
                frame: frame + k.frame - local,
              })
            owners.set(prop.target, k.actor)
          }
        }
        cuts.push({
          reel: reel.id,
          scene: s.id,
          shot,
          start: frame,
          end: frame + item.durationFrames,
          before,
          after: Object.fromEntries(owners),
          facts: Object.fromEntries(state),
          pins: s.pins,
        })
        local = end
        frame += item.durationFrames
      }
      if (local !== plan.frames) throw Error('Scene length mismatch in ' + s.id)
      for (const [name, value] of Object.entries(s.changes))
        state.set(name, value)
    }
  }
  if (index !== film.shots.length || evidence.size !== seenScenes.size)
    throw Error('Unbound shot or scene')
  const revision = fingerprint([source, fingerprint(film), cuts, transfers])
  return {
    source,
    revision,
    cuts,
    transfers: transfers.sort((a, b) => a.frame - b.frame),
    final: {
      owners: Object.fromEntries(owners),
      facts: Object.fromEntries(state),
    },
  }
}
export type SeriesReport = ReturnType<typeof compileSeries>
export function uses(report: SeriesReport, asset: string, version?: string) {
  const rows = report.cuts.flatMap(({ reel, scene, shot, pins }) =>
    pins
      .filter((p) => p.id === asset && (!version || p.version === version))
      .map((p) => ({ reel, scene, shot, ...p })),
  )
  if (!rows.length) throw Error('No shots use ' + asset)
  return rows
}
export function previewReplacement(
  report: SeriesReport,
  sceneId: string,
  input: unknown,
) {
  const next = pin.parse(input)
  const current = uses(report, next.id).find((s) => s.scene === sceneId)
  if (
    !current ||
    current.kind !== next.kind ||
    current.version === next.version
  )
    throw Error('Expected a different version of a bound asset')
  const all = uses(report, next.id)
  if (all.some((p) => p.version === next.version && p.hash !== next.hash))
    throw Error('Conflicting replacement version')
  return {
    revision: report.revision,
    scene: sceneId,
    next,
    previous: current.version,
    affected: all.filter((s) => s.scene === sceneId).map((s) => s.shot),
    preserved: all.filter((s) => s.scene !== sceneId).map((s) => s.shot),
  }
}
export function applyReplacement(
  report: SeriesReport,
  request: ReturnType<typeof previewReplacement>,
) {
  const expected = previewReplacement(report, request.scene, request.next)
  if (fingerprint(request) !== fingerprint(expected))
    throw Error('Stale or modified replacement preview')
  const source = structuredClone(report.source)
  const target = source.reels
    .flatMap((r) => r.scenes)
    .find((s) => s.id === request.scene)!
  target.pins = target.pins.map((p) =>
    p.id === request.next.id ? expected.next : p,
  )
  return source
}
