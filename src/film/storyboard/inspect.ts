import { boardSchema, effective, type Board, type Need } from './model'
import { fingerprint } from '../continuity/schema'
import { targetIds, type FilmProject } from '../core'
import { actingSheet } from '../../characters/performance'
import { intervalSchema } from '../../characters/interval'
import { dynamicsSchema } from '../../motion/dynamics/recipe'

function targets(recipe: Board['recipes'][number]) {
  const needs: Need[] = []
  const need = (kind: Need['kind'], id: string) => needs.push({ kind, id })
  if (recipe.kind === 'acting') {
    const { profile } = actingSheet.parse(recipe.data)
    if (profile.project !== recipe.project) throw Error('Wrong acting rig')
    const c = profile.controls
    for (const t of c.views) need('turn', t.target)
    for (const t of c.hands) need('hand', t.target)
    for (const t of c.mouths) need('drawing', t.target)
    for (const t of [c.body, c.shoulders, c.head]) need('drawing', t.target)
  } else if (recipe.kind === 'poses') {
    const p = intervalSchema.parse(recipe.data)
    need('drawing', p.body)
    for (const limb of Object.values(p.character.limbs)) {
      need('drawing', limb.upper)
      need('drawing', limb.lower)
      for (const hand of Object.values(limb.hands)) need('hand', hand)
    }
    for (const t of Object.values(p.character.props)) need('prop', t.target)
    for (const swap of p.swaps) for (const t of swap.targets) need('turn', t)
  } else {
    const d = dynamicsSchema.parse(recipe.data)
    for (const c of [...d.chains, ...d.water])
      for (const key of c.targets) need('drawing', key)
  }
  return needs
}
export type Inventory = Record<string, string>
export type Manifest = {
  panels: Inventory
  boundaries: Inventory
  shots: Inventory
  projects: Inventory
}
export function inspectBoard(
  source: FilmProject,
  raw: unknown,
  prior?: Manifest,
) {
  const board = boardSchema.parse(raw)
  if (source.id !== board.film || source.fps !== board.fps)
    throw Error('Wrong film or frame rate')
  const panels = effective(board)
  const missing: (Need & { panel: string; reason: string })[] = []
  const projects = new Map<
    string,
    { hash: string; ids: Set<string>; needs: Need[] }
  >()
  const recipes = new Map<string, string>()
  const hashes: Inventory = Object.create(null),
    boundaries: Inventory = Object.create(null),
    signatures: Inventory = Object.create(null)
  const audio = fingerprint(source.audio ?? null)
  const affected: string[] = [],
    unapproved: string[] = []
  for (const p of panels) {
    const project = Object.hasOwn(source.projects, p.project)
      ? source.projects[p.project]
      : undefined
    let asset = projects.get(p.project)
    if (!asset) {
      const list = board.recipes.filter((r) => r.project === p.project)
      asset = {
        hash: project ? fingerprint(project) : '',
        ids: project ? targetIds(project) : new Set(),
        needs: list.flatMap(targets),
      }
      projects.set(p.project, asset)
      recipes.set(p.project, fingerprint(list))
    }
    const original = source.shots.find((s) => s.id === p.sourceShot)
    if (p.sourceShot && (!original || original.project !== p.project))
      throw Error('Missing source shot ' + p.sourceShot)
    const need = (kind: Need['kind'], id: string, reason: string) => {
      if (
        !missing.some((r) => r.panel === p.id && r.kind === kind && r.id === id)
      )
        missing.push({ panel: p.id, kind, id, reason })
    }
    if (!project || asset.hash !== board.pins[p.project])
      need('drawing', p.project, project ? 'changed pin' : 'unavailable')
    const named = [
      ...p.cast,
      ...p.silhouette.show,
      ...p.silhouette.hide,
      ...(p.reveal ? [p.reveal.target] : []),
    ]
    for (const r of [
      ...asset.needs,
      ...p.requirements,
      ...named.map((id) => ({ kind: 'drawing' as const, id })),
    ]) {
      const exists =
        r.kind === 'sound'
          ? source.audio?.sources.some(
              (s) =>
                s.id === r.id &&
                source.audio?.media.some((m) => m.hash === s.hash),
            )
          : asset.ids.has(r.id)
      if (!exists) need(r.kind, r.id, 'missing binding')
    }
    for (const c of p.cues)
      if (!source.audio?.cues.some((a) => a.id === c.id))
        need('sound', c.id, 'missing cue')
    for (const id of p.transition?.protectedCues ?? [])
      if (!source.audio?.cues.some((c) => c.id === id))
        need('sound', id, 'protected cue')
    if (p.transition?.kind === 'mask' && !p.transition.mask)
      need('mask', p.id, 'missing transition shape')
    const { approval, transition, ...spec } = p
    const rules = board.sequence?.rules.filter((r) => r.shots.includes(p.id))
    hashes[p.id] = fingerprint([
      spec,
      asset.hash,
      recipes.get(p.project),
      original,
      rules,
      p.dependsOn.map((k) => hashes[k]),
      source.width,
      source.height,
      source.background,
      source.fps,
      p.cues.length ? audio : null,
    ])
    if (prior?.panels[p.id] !== hashes[p.id]) affected.push(p.id)
    if (transition)
      boundaries[p.id] = fingerprint([
        transition,
        hashes[transition.outgoing],
        hashes[p.id],
      ])
    signatures[p.id] = fingerprint([hashes[p.id], transition, audio])
    if (signatures[p.id] !== approval) unapproved.push(p.id)
  }
  const edges = panels.flatMap((p) =>
    p.transition && prior?.boundaries[p.id] !== boundaries[p.id]
      ? [p.transition.outgoing + ' → ' + p.id]
      : [],
  )
  const impact = {
    panels: affected,
    boundaries: edges,
    removed: Object.keys(prior?.panels ?? {}).filter(
      (id) => !Object.hasOwn(hashes, id),
    ),
  }
  return {
    board,
    panels,
    missing,
    impact,
    unapproved,
    signatures,
    hashes,
    boundaries,
  }
}
export function approve(source: FilmProject, input: unknown, ids?: string[]) {
  const { board, missing, signatures } = inspectBoard(source, input)
  if (missing.length)
    throw Error('Resolve stand-ins first: ' + JSON.stringify(missing))
  for (const key of ids ?? board.order) {
    const p = board.panels.find((x) => x.id === key)
    if (!p) throw Error('Unknown panel ' + key)
    p.approval = signatures[key]!
  }
  return board
}
