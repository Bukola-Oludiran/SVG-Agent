import { DOMParser, XMLSerializer, type Element } from '@xmldom/xmldom'
import { bytesToHex } from '@noble/hashes/utils'
import { sha256 } from '@noble/hashes/sha256'
import { z } from 'zod'
import { compileToSvg } from '../compile/resolve'
import { xmlToDocument } from '../ir/xml'
import { History } from '../edit/history'
import { compileMotion, emptyMotion, parseProject, type StudioProject } from '../motion/core'
import { inspectSvg } from '../project/artwork'
import { parseFilm, type FilmProject } from '../film/core'

const id = z
  .string()
  .min(1)
  .max(256)
  .refine((s) => s === s.trim())
const hash = z.string().regex(/^[0-9a-f]{64}$/)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const selection = z.array(id).min(1).max(256)
const toggle = { targets: selection, on: z.boolean() }
export const layerOp = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('select'), name: id, targets: selection }).strict(),
  z.object({ kind: z.literal('lock'), ...toggle }).strict(),
  z.object({ kind: z.literal('hide'), ...toggle }).strict(),
  z.object({ kind: z.literal('solo'), targets: selection.min(0) }).strict(),
  z.object({ kind: z.literal('reorder'), target: id, before: id.nullable() }).strict(),
  z.object({ kind: z.literal('opacity'), target: id, value: z.number().min(0).max(1) }).strict(),
  z.object({ kind: z.literal('fill'), target: id, fill: color }).strict(),
  z
    .object({
      kind: z.literal('gradient'),
      target: id,
      index: z.number().int().nonnegative(),
      fill: color,
      scope: z.enum(['local', 'shared']),
    })
    .strict(),
])
export type LayerOp = z.infer<typeof layerOp>
const batch = z.array(layerOp).min(1).max(64)
const event = z
  .object({
    parent: hash,
    revision: hash,
    action: z.enum(['edit', 'undo', 'redo']),
    operations: batch.optional(),
    sourceHash: hash,
    affected: z.array(id),
  })
  .strict()
const fileSchema = z
  .object({
    format: z.literal('svg-agent-layers-v1'),
    base: z.unknown(),
    asset: id,
    fps: z.number().int().positive().max(120),
    events: z.array(event).max(256),
  })
  .strict()
type Entry = z.infer<typeof event>
type Book = z.infer<typeof fileSchema>
type Data = FilmProject | StudioProject
type State = {
  source: string
  locked: string[]
  hidden: string[]
  solo: string[]
  selections: { name: string; targets: string[] }[]
}
export const layerHash = (s: string) => bytesToHex(sha256(new TextEncoder().encode(s)))
const digest = (value: unknown) => layerHash(JSON.stringify(value))
const distinct = (ids: string[]) => [...new Set(ids)]
const children = (node: Element) => Array.from(node.childNodes).filter((n) => n.nodeType === 1) as Element[]
const svgOf = (text: string, moon: boolean) =>
  moon ? compileToSvg(xmlToDocument(text, { allowEmbeddedRasterAssets: false })).svg : text

export function layerInput(text: string): unknown {
  if (!text.trimStart().startsWith('<')) return JSON.parse(text)
  const moon = !/<svg(?:\s|>)/i.test(text)
  return {
    version: 1,
    source: { kind: moon ? 'moonxml' : 'svg', text },
    asset: { kind: 'svg', source: svgOf(text, moon) },
    motion: emptyMotion(),
  }
}
type Row = {
  id: string
  kind: string
  parent: string | null
  definition: boolean
  editable: boolean
  refs: string[]
  users: string[]
  tracks: string[]
  bindings: string[]
  fill: string | null
  stops: string[]
  owner?: string
}
function paintAttribute(el: Element) {
  return ['InkStroke', 'DetailBrush'].includes(el.tagName) && el.hasAttribute('color') ? 'color' : 'fill'
}

// Keep generated nodes discoverable while allowing edits only on source elements.
function indexSource(source: string, project: StudioProject) {
  const moon = project.source.kind === 'moonxml'
  if (source.length > 8_000_000 || /<!DOCTYPE|<!ENTITY/i.test(source))
    throw Error('Unsupported drawing source')
  const raw = new DOMParser({
    onError: (_, m) => {
      throw Error(m)
    },
  }).parseFromString(source, 'application/xml')
  const rows = new Map<string, Row>(),
    nodes = new Map<string, Element>(),
    edges = new Map<string, Set<string>>()
  const anonymousRefs = new Set<string>()
  const add = (key: string, kind: string, parent: string | null, definition: boolean, el?: Element) => {
    if (rows.has(key)) throw Error('Duplicate source ID ' + key)
    if (rows.size >= 8192) throw Error('Layer limit exceeded')
    const row: Row = {
      id: key,
      kind,
      parent,
      definition,
      editable: false,
      refs: [],
      users: [],
      tracks: [],
      bindings: [],
      fill: el?.getAttribute(paintAttribute(el)) ?? null,
      stops: [],
    }
    rows.set(key, row)
    edges.set(key, new Set())
    if (el) nodes.set(key, el)
    if (parent) edges.get(parent)?.add(key)
    return row
  }
  function walk(el: Element, parent: string | null, definition: boolean, depth: number) {
    if (depth > 128) throw Error('Layer nesting limit')
    if (el.tagName === 'Perspective') return
    definition ||= /^(defs|brushes|clipPath|mask|linearGradient|radialGradient)$/i.test(el.tagName)
    const key = el.getAttribute('id') || null
    if (key) id.parse(key)
    if (key) add(key, el.tagName, parent, definition, el)
    const owner = key ?? parent
    for (const a of Array.from(el.attributes)) {
      const ref =
        /^url\(#?([^)]+)\)$/.exec(a.value.trim())?.[1] ??
        (moon && ['clip', 'mask', 'morphTo', 'profile', 'region'].includes(a.name) ? a.value : null)
      const linked =
        moon && ['target', 'receiver', 'caster', 'anchor'].includes(a.name) ? a.value.split(/ +/) : []
      for (const name of ref ? [ref] : linked) {
        if (!key) anonymousRefs.add(name)
        if (owner) {
          const row = rows.get(owner)!
          row.refs = distinct([...row.refs, name])
          edges.get(owner)!.add(name)
          if (linked.length) row.bindings.push(a.name + ' → ' + name)
        }
      }
    }
    for (const c of children(el)) walk(c, owner, definition, depth + 1)
  }
  walk(raw.documentElement!, null, false, 0)
  const svg = svgOf(source, moon),
    view = inspectSvg(svg)
  for (const b of view.bindings)
    if (!rows.has(b.id)) {
      const row = add(b.id, b.kind, b.parent, false)
      let owner = b.parent
      while (owner && !nodes.has(owner)) owner = rows.get(owner)?.parent ?? null
      row.owner =
        owner ??
        [...nodes.keys()].filter((k) => b.id.startsWith(k + '-')).sort((a, b) => b.length - a.length)[0]
    }
  for (const r of rows.values()) {
    r.editable =
      !r.definition && nodes.has(r.id) && view.byId.has(r.id) && nodes.get(r.id) !== raw.documentElement
    for (const k of r.refs) {
      const def = rows.get(k)
      if (!def) throw Error('Missing layer dependency ' + k)
      def.users.push(r.id)
    }
    const ref = /^url\(#?([^)]+)\)$/.exec(r.fill ?? '')?.[1]
    const def = ref ? nodes.get(ref) : undefined
    if (def && /^(linearGradient|radialGradient)$/i.test(def.tagName))
      r.stops = children(def)
        .filter((x) => /^stop$/i.test(x.tagName))
        .map((s) => s.getAttribute(moon ? 'color' : 'stop-color') ?? '')
  }
  const path = new Set<string>(),
    done = new Set<string>()
  function visit(k: string) {
    if (path.has(k)) throw Error('Layer dependency cycle at ' + k)
    if (done.has(k)) return
    if (path.size > 256) throw Error('Dependency depth exceeded')
    path.add(k)
    for (const dest of edges.get(k) ?? []) visit(dest)
    path.delete(k)
    done.add(k)
  }
  for (const k of rows.keys()) visit(k)
  const { asset } = project
  if (asset.kind !== 'svg') throw Error('Open vector artwork')
  const bones = new Set(asset.pathRig?.bones.map((b) => b.id))
  function bind(key: string, what: string) {
    if (!view.byId.has(key) && !bones.has(key)) throw Error('Rebind missing target ' + key)
    rows.get(key)?.bindings.push(what)
  }
  const { tracks } = compileMotion(project.motion)
  for (const t of tracks) {
    bind(t.target, 'motion:' + t.property)
    rows.get(t.target)?.tracks.push(t.id)
    if (t.pivot && 'target' in t.pivot && t.pivot.target) bind(t.pivot.target, 'pivot:' + t.id)
  }
  for (const [k, a] of Object.entries(asset.anchors ?? {})) {
    bind(k, 'anchor')
    if ('target' in a && a.target) bind(a.target, 'contact:' + k)
  }
  function linkBone(key: string, bone: string) {
    const row = rows.get(key)!
    for (const t of tracks) if (t.target === bone) row.tracks.push(t.id)
    row.bindings.push('bone:' + bone)
  }
  for (const entry of asset.pathRig?.paths ?? []) {
    bind(entry.id, 'path rig')
    for (const [i, bone] of (asset.pathRig?.bones ?? []).entries())
      if (
        entry.contours.some((c) => c.some((k) => [k.weights, k.inWeights, k.outWeights].some((w) => w?.[i])))
      )
        linkBone(entry.id, bone.id)
  }
  for (const entry of asset.pathRig?.attachments ?? []) linkBone(entry.id, entry.bone)
  if (moon) {
    const rig = xmlToDocument(source, { allowEmbeddedRasterAssets: false }).perspective
    for (const b of rig?.pins ?? []) rows.get(b.target)?.bindings.push('pin:' + b.point)
    for (const l of rig?.planes ?? []) rows.get(l.target)?.bindings.push('plane')
  }
  const lineage = (k: string) => {
    const result: string[] = []
    for (let r = rows.get(k); r; r = r.parent ? rows.get(r.parent) : undefined) result.push(r.id)
    return result
  }
  return { raw, svg, view, rows, nodes, lineage, anonymousRefs, moon }
}
type Index = ReturnType<typeof indexSource>
// Work on a private copy. Re-index between operations so later edits see cloned definitions.
function prepare(state: State, project: StudioProject, ops: LayerOp[]) {
  const next = structuredClone(state)
  const affected = new Set<string>(),
    definitions = new Set<string>()
  const snapshots = new Map<string, string>()
  let idx = indexSource(next.source, project)
  for (const op of ops) {
    const { rows, nodes, raw, lineage, moon } = idx
    const targets = 'targets' in op ? op.targets : [op.target]
    for (const k of targets) {
      const row = rows.get(k)
      if (!row?.editable) throw Error('Choose a rendered authored layer: ' + (row?.owner ?? k))
    }
    if (distinct(targets).length !== targets.length) throw Error('Repeated layer')
    if (op.kind === 'select') {
      next.selections = next.selections.filter((s) => s.name !== op.name)
      next.selections.push({ name: op.name, targets })
      continue
    }
    if (op.kind === 'lock' || op.kind === 'hide') {
      const prop = op.kind === 'lock' ? 'locked' : 'hidden'
      next[prop] = op.on
        ? distinct([...next[prop], ...targets])
        : next[prop].filter((k) => !targets.includes(k))
      continue
    }
    if (op.kind === 'solo') {
      next.solo = targets
      continue
    }
    const target = nodes.get(op.target)!,
      row = rows.get(op.target)!
    function touch(k: string) {
      if (next.locked.some((l) => lineage(k).includes(l) || lineage(l).includes(k)))
        throw Error('Locked layer: ' + k)
      if (!rows.get(k)?.editable) throw Error('Edit the authored owner of ' + k)
      if (!snapshots.has(k)) snapshots.set(k, new XMLSerializer().serializeToString(nodes.get(k)!))
      affected.add(k)
    }
    touch(op.target)
    if (op.kind === 'fill') {
      if (!/^#([\da-f]{3}|[\da-f]{6})$/i.test(row.fill ?? '')) throw Error('Choose an explicit solid fill')
      if (row.fill?.toLowerCase() === op.fill.toLowerCase()) throw Error('No fill change')
      target.setAttribute(paintAttribute(target), op.fill.toLowerCase())
    } else if (op.kind === 'opacity') {
      if (Number(target.getAttribute('opacity') ?? 1) === op.value) throw Error('No opacity change')
      target.setAttribute('opacity', String(op.value))
    } else if (op.kind === 'reorder') {
      const parent = target.parentNode as Element
      const other = op.before === null ? null : nodes.get(op.before)
      if (other === undefined || other === target || (other && other.parentNode !== parent))
        throw Error('Reorder within the same parent')
      const siblings = children(parent)
      const from = siblings.indexOf(target),
        to = other ? siblings.indexOf(other) : siblings.length
      if (from + 1 === to) throw Error('Layer already in this position')
      for (const el of siblings.slice(Math.min(from, to), Math.max(from + 1, to))) {
        const k = el.getAttribute('id')
        if (!k || !rows.get(k)?.editable) throw Error('Reorder only across named artwork')
        touch(k)
      }
      parent.insertBefore(target, other)
    } else {
      const key = /^url\(#?([^)]+)\)$/.exec(row.fill ?? '')?.[1]
      if (!key || !row.stops[op.index]) throw Error('Missing gradient stop')
      if (row.stops[op.index]!.toLowerCase() === op.fill.toLowerCase()) throw Error('No gradient change')
      let def = nodes.get(key)!
      if (!snapshots.has(key)) snapshots.set(key, new XMLSerializer().serializeToString(def))
      const shared =
        rows.get(key)!.users.length > 1 ||
        idx.anonymousRefs.has(key) ||
        (idx.view.references.get(key) ?? 0) > 1
      if (op.scope === 'shared') {
        if (idx.anonymousRefs.has(key)) throw Error('Name every shared definition user first')
        for (const k of rows.get(key)!.users) touch(k)
      } else if (shared) {
        let name = key + '-local',
          i = 1
        while (rows.has(name)) name = key + '-local-' + i++
        const clone = def.cloneNode(true) as Element
        if (Array.from(clone.getElementsByTagName('*')).some((c) => c.hasAttribute('id')))
          throw Error('Local copy needs unnamed stops')
        clone.setAttribute('id', name)
        def.parentNode!.appendChild(clone)
        def = clone
        target.setAttribute(paintAttribute(target), 'url(' + (moon ? '' : '#') + name + ')')
      }
      definitions.add(def.getAttribute('id')!)
      const stop = children(def).filter((n) => /^stop$/i.test(n.tagName))[op.index]!
      stop.setAttribute(moon ? 'color' : 'stop-color', op.fill)
    }
    next.source = new XMLSerializer().serializeToString(raw)
    idx = indexSource(next.source, project)
  }
  if (JSON.stringify(next) === JSON.stringify(state)) throw Error('No layer change')
  return {
    next,
    idx,
    affected: [...affected],
    definitions: [...definitions],
    snapshots: [...snapshots].map(([id, source]) => ({ id, source })),
  }
}
function preview(index: Index, state: State) {
  if (!state.hidden.length && !state.solo.length) return index.svg
  const view = inspectSvg(index.svg)
  const ancestors = new Set<Element>()
  for (const key of state.solo) {
    for (let n = view.byId.get(key)?.parentNode; n?.nodeType === 1; n = n.parentNode)
      ancestors.add(n as Element)
  }
  function show(el: Element, visible: boolean) {
    if (['defs', 'clipPath', 'mask', 'linearGradient', 'radialGradient'].includes(el.tagName)) return
    const key = el.getAttribute('id') ?? ''
    visible ||= state.solo.includes(key)
    if (state.hidden.includes(key) || (!visible && !ancestors.has(el))) {
      el.setAttribute('display', 'none')
      return
    }
    for (const child of children(el)) show(child, visible)
  }
  show(view.root, !state.solo.length)
  return view.serialize()
}

// A branch gets a fresh head even when undo restores identical source bytes.
export class LayerSession {
  private readonly base: Data
  private readonly original: StudioProject
  private readonly history: History<State>
  private readonly events: Entry[] = []
  private head: string
  private idx: Index
  readonly asset: string
  readonly fps: number

  constructor(input: unknown, asset = 'main', fps = 24) {
    this.asset = id.parse(asset)
    const film = input && typeof input === 'object' && 'shots' in input ? parseFilm(input) : undefined
    this.fps = fileSchema.shape.fps.parse(film?.fps ?? fps)
    this.base = film ?? parseProject(input)
    this.original = film ? parseProject(film.projects[this.asset]) : parseProject(input)
    const p = this.original
    if (p.asset.kind !== 'svg' || p.source.kind === 'scopper') throw Error('Open SVG or MoonXML artwork')
    const source = p.source.kind === 'moonxml' ? p.source.text : p.asset.source
    this.idx = indexSource(source, p)
    this.history = new History({ source, locked: [], hidden: [], solo: [], selections: [] } as State, 256)
    this.head = digest([this.base, this.asset, this.fps])
  }
  static reopen(input: unknown) {
    const f = fileSchema.parse(input)
    const s = new LayerSession(f.base, f.asset, f.fps)
    for (const e of f.events) {
      if (e.action === 'edit') s.accept(e.parent, e.operations, e.revision)
      else s.move(e.parent, e.action)
      if (JSON.stringify(s.events.at(-1)) !== JSON.stringify(e))
        throw Error('Layer journal integrity failure')
    }
    return s
  }
  save(): Book {
    return structuredClone({
      format: 'svg-agent-layers-v1',
      base: this.base,
      asset: this.asset,
      fps: this.fps,
      events: this.events,
    })
  }
  private materialize(state: State, idx: Index, show = false) {
    const p = structuredClone(this.original)
    if (p.asset.kind !== 'svg') throw Error('Expected drawing')
    p.source.text = state.source
    p.asset.source = show ? preview(idx, state) : idx.svg
    return p
  }
  project(show = false) {
    return this.materialize(this.history.current, this.idx, show)
  }
  export(): Data {
    const data = structuredClone(this.base)
    if ('shots' in data) {
      data.projects[this.asset] = this.project()
      return data
    }
    return this.project()
  }
  inspect() {
    const { source, ...state } = this.history.current
    const compiled = compileMotion(this.original.motion)
    const frames = Math.ceil(compiled.spec.previewDuration * this.fps)
    const shots =
      'shots' in this.base
        ? this.base.shots
            .filter((s) => s.project === this.asset)
            .map((s) => ({ id: s.id, start: s.motionStartFrame, end: s.motionStartFrame + s.durationFrames }))
        : [{ id: this.asset, start: 0, end: frames }]
    return {
      revision: this.head,
      sourceHash: layerHash(source),
      asset: this.asset,
      fps: this.fps,
      shots,
      frames,
      motionHash: digest(this.original.motion),
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      ...state,
      layers: structuredClone([...this.idx.rows.values()]),
    }
  }
  private check(parent: string) {
    if (parent !== this.head) throw Error('Stale layer revision')
    if (this.events.length >= 256) throw Error('Save a new baseline after 256 transactions')
  }
  stage(parent: string, input: unknown, externalSvg?: string) {
    this.check(parent)
    const operations = batch.parse(input)
    const { next, idx, affected, definitions, snapshots } = prepare(
      this.history.current,
      this.original,
      operations,
    )
    // Only a checked paint delta crosses the exchange boundary.
    if (externalSvg !== undefined) {
      if (operations.length !== 1 || operations[0]?.kind !== 'fill')
        throw Error('Exchange one solid fill at a time')
      if (inspectSvg(externalSvg).serialize() !== idx.view.serialize())
        throw Error('Unexpected external change. Rebind geometry before starting a new revision.')
    }
    const src = layerHash(next.source)
    const revision = digest([parent, 'edit', operations, next])
    const info = this.inspect()
    const ancestors = new Set(affected.flatMap((k) => this.idx.lineage(k)))
    const touched = new Set(affected)
    const dependencies = info.layers.filter(
      (r) => ancestors.has(r.id) || this.idx.lineage(r.id).some((k) => touched.has(k)),
    )
    const impact = {
      drawing: this.asset,
      shots: affected.length ? info.shots : [],
      affected,
      definitions,
      tracks: distinct(dependencies.flatMap((r) => r.tracks)),
      bindings: distinct(dependencies.flatMap((r) => r.bindings)),
      references: distinct(dependencies.flatMap((r) => r.refs)),
    }
    const project = parseProject(this.materialize(next, idx))
    return {
      parent,
      operations,
      revision,
      sourceHash: src,
      impact,
      snapshots,
      project,
      preview: this.materialize(next, idx, true),
    }
  }
  accept(parent: string, input: unknown, token: string) {
    const p = this.stage(parent, input)
    if (token !== p.revision) throw Error('Layer preview mismatch')
    const { next, idx } = prepare(this.history.current, this.original, p.operations)
    this.history.commit(next)
    this.idx = idx
    this.head = p.revision
    this.events.push({
      parent,
      revision: p.revision,
      action: 'edit',
      operations: p.operations,
      sourceHash: p.sourceHash,
      affected: p.impact.affected,
    })
    return this.inspect()
  }
  move(parent: string, action: 'undo' | 'redo') {
    this.check(parent)
    const next = action === 'undo' ? this.history.undo() : this.history.redo()
    if (!next) throw Error('Nothing to ' + action)
    this.idx = indexSource(next.source, this.original)
    this.head = digest([parent, action, next])
    this.events.push({
      parent,
      revision: this.head,
      action,
      sourceHash: layerHash(next.source),
      affected: [],
    })
    return this.inspect()
  }
}
