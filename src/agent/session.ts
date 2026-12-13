// DesignSession — the "document under construction" the IR can't hold (it has no anchor/part kind).
// The deterministic, key-free core that wires the Track-B design vocabulary into a stateful, undoable
// build: it lowers high-level design INTENTS (add a part, join two so they read as one, place on a power
// point, recede a motif, nest, echo) to `insert`/`replace` PatchOps through the SOLE mutation channel
// (applyPatch), commits each to a History<Snap>, and keeps a named part/anchor/target registry alongside
// the Document. No LLM. This is the shared core both the agent tool surface and a future ASA-V5 /
// OpenPencil driver call. Normalized center-origin y-up; ids are minted DETERMINISTICALLY so a replayed
// sequence yields byte-identical SVG.

import type { Def, Document, Group, Paint, Shape, Vec2, PathCmd } from '../ir/types'
import { History } from '../edit/history'
import { applyPatch, type PatchOp } from '../ir/patch'
import { validateDocument } from '../ir/schema'
import { spiralPart, dashedRingPart, sunburstPart, fringePart } from '../design/parts'
import { readsAsOne, nest as nestParts, placeAt as placePart, echo as echoPart } from '../design/vocabulary'
import { thirds, goldenRatioPoints, recede } from '../design/guides'
import { boxAnchors, type AnchorMap, type Part } from '../design/anchors'
import { compositionReport, type CompositionReport } from '../design/critique'
import { compileToSvg } from '../compile/resolve'
import { optimize } from '../finalize/optimize'
import { makeVariations, type Variation } from '../finalize/variations'
import { bbox } from '../geometry'
import type { SpiralOpts } from '../components/spiral'
import type { DashedCircleOpts } from '../components/dashedCircle'
import type { SunburstOpts } from '../components/sunburst'
import type { FringeOpts } from '../components/fringe'

/** A full session snapshot — pure JSON, so History can clone it and undo restores doc + registry in
 *  lockstep (anchors/targets/id-counters can never desync from the Document). */
type Join = { a: string; b: string; opts: NonNullable<Parameters<typeof readsAsOne>[2]> }

interface Snap {
  joins: Array<Join & { id: string }>
  nests: Array<{ id: string; host: string; source: Part; margin?: number }>
  doc: Document
  parts: Record<string, Part> // named registry; relationship ops address parts by id, never by geometry
  groupIds: Record<string, string> // partId → the IR Group.id its shapes live under
  targets: Record<string, AnchorMap> // named layout point-sets (thirds/golden/recede)
  idState: Record<string, number> // per-prefix deterministic counter
  seen: string[] // every minted id, for uniqueness
}

export interface CanvasOpts {
  size?: number
  background?: string
  palette?: Record<string, string>
  fitMargin?: number
}

const ROOT = 'root'

function seedDoc(opts: CanvasOpts = {}): Document {
  const doc: Document = {
    size: opts.size ?? 512,
    background: { kind: 'hex', value: opts.background ?? '#ffffff' },
    root: { kind: 'group', id: ROOT, children: [] },
    ...(opts.palette ? { palette: Object.fromEntries(Object.entries(opts.palette).map(([k, v]) => [k, { kind: 'hex' as const, value: v }])) } : {}),
    ...(opts.fitMargin != null ? { fit: { margin: opts.fitMargin } } : {}),
  }
  const v = validateDocument(doc)
  if (!v.ok) throw new Error(`seed document invalid: ${v.error}`)
  return doc
}

const wrap = (id: string, shapes: Shape[]): Group => ({ kind: 'group', id, children: shapes })

/** Recursively locate a node by id (to read its current paint before a restyle). */
function findShapeById(root: Shape, id: string): Shape | undefined {
  if (root.id === id) return root
  if (root.kind === 'group') {
    for (const c of root.children) {
      const f = findShapeById(c, id)
      if (f) return f
    }
  }
  if (root.kind === 'symmetry') return findShapeById(root.child, id)
  return undefined
}

export interface PartResult {
  id: string
  groupId: string
  anchorNames: string[]
}

function dependencyOrder(snap: Snap) {
  const relations = [...snap.joins, ...snap.nests]
  const byId = new Map(relations.map(r => [r.id, r]))
  if (byId.size !== relations.length) throw Error('Conflicting relationships')
  const visiting = new Set<string>(), done = new Set<string>()
  const sorted: typeof relations = []
  const visit = (id: string) => {
    if (!Object.hasOwn(snap.parts, id)) throw Error('Missing relationship endpoint '+id)
    const r = byId.get(id)
    if (!r || done.has(id)) return
    if (visiting.has(id)) throw Error('Cyclic relationship at '+id)
    visiting.add(id)
    for (const p of 'host' in r ? [r.host] : [r.a, r.b]) visit(p)
    visiting.delete(id)
    done.add(id)
    sorted.push(r)
  }
  for (const r of relations) visit(r.id)
  return sorted
}

export class DesignSession {
  private history: History<Snap>
  /** Finalized artifacts (set by finalize) — read by the runner, mirroring DesignStore. */
  finalSvg?: string
  variations?: Variation[]
  finalized = false
  rendered = 0

  constructor(opts: CanvasOpts = {}) {
    this.history = new History<Snap>({ doc: seedDoc(opts), joins: [], nests: [], parts: {}, groupIds: {}, targets: {}, idState: {}, seen: [] })
  }

  /** Save the authoring registry as well as the document. Undo starts fresh on reopen. */
  save() {
    return { version: 1 as const, snapshot: this.history.current }
  }

  static restore(value: ReturnType<DesignSession['save']>): DesignSession {
    const snap = structuredClone(value.snapshot)
    const validated = validateDocument(snap.doc)
    if (value.version !== 1 || !validated.ok || !validated.doc) throw Error('Invalid session')
    snap.doc = validated.doc
    for (const [id, part] of Object.entries(snap.parts)) {
      const group = findShapeById(snap.doc.root, snap.groupIds[id]!)
      if (group?.kind !== 'group' || !part.anchors) throw Error('Missing part '+id)
      part.shapes = group.children
    }
    dependencyOrder(snap)
    const session = new DesignSession()
    session.history.reset(snap)
    return session
  }

  /** Number of named parts authored (for transcripts). */
  get authored(): number {
    return this.partIds.length
  }

  /** The live working Document (always valid — every commit re-validated by applyPatch). A fresh copy. */
  get document(): Document {
    return this.history.current.doc
  }
  get partIds(): string[] {
    return Object.keys(this.history.current.parts)
  }
  /** A part's current (post-move) anchor map — a fresh copy. Throws if the part is unknown. */
  anchorsOf(id: string): AnchorMap {
    const p = this.history.current.parts[id]
    if (!p) throw new Error(`unknown part "${id}"`)
    return p.anchors
  }
  /** A registered layout target set's anchor map, or undefined. */
  targetsOf(set: string): AnchorMap | undefined {
    return this.history.current.targets[set]
  }
  get canUndo(): boolean {
    return this.history.canUndo
  }
  get depth(): number {
    return this.history.depth
  }

  /** Reset the canvas envelope (size/background/palette/fit) and clear all parts — must precede authoring. */
  setCanvas(opts: CanvasOpts = {}): void {
    this.history.reset({ doc: seedDoc(opts), joins: [], nests: [], parts: {}, groupIds: {}, targets: {}, idState: {}, seen: [] })
  }

  // ── deterministic id minting ────────────────────────────────────────────────
  private mint(snap: Snap, prefix: string): string {
    let n = (snap.idState[prefix] ?? 0) + 1
    let id = `${prefix}-${n}`
    while (snap.seen.includes(id)) id = `${prefix}-${++n}`
    snap.idState[prefix] = n
    snap.seen.push(id)
    return id
  }

  /** Apply `ops`, and only on a clean atomic success mutate the registry + commit. Throws otherwise
   *  WITHOUT advancing the timeline (mirrors applyPatch's atomic reject + the tool throw-to-retry contract). */
  private commit(snap: Snap, ops: PatchOp[], mutate: () => void): void {
    const res = applyPatch(snap.doc, ops)
    if (res.applied === 0 || res.errors.length) throw new Error(res.errors.join('; ') || 'no change applied')
    snap.doc = res.doc
    mutate()
    this.history.commit(snap)
  }

  private requirePart(snap: Snap, id: string): Part {
    const p = snap.parts[id]
    if (!p) throw new Error(`unknown part "${id}" — known: ${Object.keys(snap.parts).join(', ') || '(none)'}`)
    return p
  }

  // ── B1 part builders ────────────────────────────────────────────────────────
  /** Instantiate a Track-A part builder as a NAMED part: inserts its shapes as an id'd group. */
  addPart(id: string, kind: 'spiral' | 'dashedRing' | 'sunburst', opts: Record<string, unknown>, paint?: Paint): PartResult {
    const snap = this.history.current
    if (snap.parts[id]) throw new Error(`part id "${id}" already used`)
    const part = buildPart(kind, opts, paint)
    const groupId = this.mint(snap, kind)
    this.commit(snap, [{ op: 'insert', parentId: ROOT, shape: wrap(groupId, part.shapes) }], () => {
      snap.parts[id] = part
      snap.groupIds[id] = groupId
    })
    return { id, groupId, anchorNames: Object.keys(part.anchors) }
  }

  /** Fringe blades along an existing part's anchor-frame (spine = the segment between two named anchors). */
  addFringe(id: string, hostId: string, anchorA: string, anchorB: string, opts: FringeOpts): PartResult {
    const snap = this.history.current
    if (snap.parts[id]) throw new Error(`part id "${id}" already used`)
    const host = this.requirePart(snap, hostId)
    const a = host.anchors[anchorA]
    const b = host.anchors[anchorB]
    if (!a || !b) throw new Error(`host "${hostId}" lacks anchor(s) ${[!a && anchorA, !b && anchorB].filter(Boolean).join(', ')}`)
    const spine: PathCmd[] = [{ op: 'M', to: a.point }, { op: 'L', to: b.point }]
    const part = fringePart(spine, opts)
    const groupId = this.mint(snap, 'fringe')
    this.commit(snap, [{ op: 'insert', parentId: ROOT, shape: wrap(groupId, part.shapes) }], () => {
      snap.parts[id] = part
      snap.groupIds[id] = groupId
    })
    return { id, groupId, anchorNames: Object.keys(part.anchors) }
  }

  // ── B2 relationships ─────────────────────────────────────────────────────────
  /** Connect two placed parts so they read as ONE (perpendicular default / tangent) at their nearest anchors. */
  joinParts(id: string, aId: string, bId: string, opts: { mode?: 'perpendicular' | 'tangent'; k1?: number; k2?: number; paint?: Paint } = {}): PartResult {
    const snap = this.history.current
    if (snap.parts[id]) throw new Error(`part id "${id}" already used`)
    const connector = readsAsOne(this.requirePart(snap, aId), this.requirePart(snap, bId), opts)
    const b = bbox(connector.commands)
    const part: Part = { shapes: [connector], anchors: b ? boxAnchors(b) : {} }
    const groupId = this.mint(snap, 'join')
    this.commit(snap, [{ op: 'insert', parentId: ROOT, shape: wrap(groupId, part.shapes) }], () => {
      snap.joins.push({ id, a: aId, b: bId, opts })
      snap.parts[id] = part
      snap.groupIds[id] = groupId
    })
    return { id, groupId, anchorNames: Object.keys(part.anchors) }
  }

  /** Replace a placed part's group in place with `next` (a re-arranged Part), keeping its id + anchors fresh.
   *  Carries the group's existing paint forward (e.g. a relight filter) so a reposition after relight does
   *  NOT silently drop the shading and orphan its Def. */
  private move(snap: Snap, partId: string, next: Part, nesting = false): void {
    if (snap.joins.some(j => j.id === partId)) throw new Error(`Detach connector "${partId}" before moving it`)
    if (!nesting && snap.nests.some(r => r.id === partId)) throw Error('Detach the nested part before moving it')
    const changed = new Map([[partId, next]])
    const part = (id: string) => changed.get(id) ?? this.requirePart(snap, id)
    for (const relation of dependencyOrder(snap)) {
      if ('host' in relation) {
        if (changed.has(relation.host)) changed.set(relation.id,
          nestParts(relation.source, part(relation.host), {margin:relation.margin}))
        continue
      }
      const {id,a,b,opts} = relation
      if (!changed.has(a) && !changed.has(b)) continue
      const connector = readsAsOne(part(a), part(b), opts)
      const bounds = bbox(connector.commands)
      changed.set(id, { shapes: [connector], anchors: bounds ? boxAnchors(bounds) : {} })
    }
    const ops: PatchOp[] = []
    for (const [id, replacement] of changed) {
      const groupId = snap.groupIds[id]!
      const paint = findShapeById(snap.doc.root, groupId)?.paint
      ops.push({ op: 'replace', id: groupId, shape: { ...wrap(groupId, replacement.shapes), ...(paint ? { paint } : {}) } })
    }
    this.commit(snap, ops, () => {
      for (const [id, replacement] of changed) snap.parts[id] = replacement
    })
  }

  detachJoin(id: string): void {
    const snap = this.history.current
    if (!snap.joins.some(j => j.id === id)) throw new Error(`Unknown connector "${id}"`)
    snap.joins = snap.joins.filter(j => j.id !== id)
    this.history.commit(snap)
  }

  detachNest(id: string): void {
    const snap = this.history.current
    if (!snap.nests.some(n => n.id === id)) throw Error('Unknown nested part '+id)
    snap.nests = snap.nests.filter(n => n.id !== id)
    this.history.commit(snap)
  }

  /** Nest `innerId` centered inside `outerId` with margin (the inner part moves). */
  nest(innerId: string, outerId: string, margin?: number, linked = false): void {
    const snap = this.history.current
    const np = nestParts(this.requirePart(snap, innerId), this.requirePart(snap, outerId), margin != null ? { margin } : {})
    if (linked) snap.nests.push({id:innerId, host:outerId, margin, source:this.requirePart(snap,innerId)})
    this.move(snap, innerId, np, linked)
  }

  /** Move (and optionally scale) a part so its `anchor` sits at a target point or a named layout target. */
  placeAt(partId: string, target: Vec2 | { set: string; key: string }, opts: { scale?: number; anchor?: string } = {}): void {
    const snap = this.history.current
    const pt = 'set' in target ? this.resolveTarget(snap, target.set, target.key) : target
    this.move(snap, partId, placePart(this.requirePart(snap, partId), pt, opts))
  }

  /** Repeat a part into N cumulative copies (rhythm / receding parallax); copy 0 keeps the foreground anchors. */
  echo(partId: string, opts: { count: number; scale?: number; rotateDeg?: number; translate?: Vec2 }): void {
    const snap = this.history.current
    const part = this.requirePart(snap, partId)
    this.move(snap, partId, { shapes: echoPart(part, opts), anchors: part.anchors })
  }

  // ── B-material: relight ────────────────────────────────────────────────────────
  /** Give a part 3D directional shading: attach a `lighting` bump-map Def to its group (the part keeps
   *  its colour and reads as a lit surface). The light tracks the scene globalLight unless `lightDeg`/
   *  `elevationDeg` are given, so every relit part in a design shares ONE light = coherent shading.
   *  Idempotent — re-relighting a part replaces its lighting Def rather than stacking. */
  relight(
    partId: string,
    opts: { depth?: number; relief?: 'dome' | 'noise' | 'flat'; reliefPx?: number; lightDeg?: number; elevationDeg?: number; lightColor?: string; diffuse?: number; specular?: number; shininess?: number; ambient?: number } = {},
  ): void {
    const snap = this.history.current
    const groupId = snap.groupIds[partId]
    if (!groupId) throw new Error(`unknown part "${partId}" — known: ${this.partIds.join(', ') || '(none)'}`)
    const litId = `${groupId}-lit`
    const def: Def = {
      kind: 'lighting',
      id: litId,
      ...(opts.depth != null ? { depth: opts.depth } : {}),
      ...(opts.relief ? { relief: opts.relief } : {}),
      ...(opts.reliefPx != null ? { reliefPx: opts.reliefPx } : {}),
      ...(opts.lightDeg != null ? { lightDeg: opts.lightDeg } : {}),
      ...(opts.elevationDeg != null ? { elevationDeg: opts.elevationDeg } : {}),
      ...(opts.lightColor ? { lightColor: { kind: 'hex' as const, value: opts.lightColor } } : {}),
      ...(opts.diffuse != null ? { diffuse: opts.diffuse } : {}),
      ...(opts.specular != null ? { specular: opts.specular } : {}),
      ...(opts.shininess != null ? { shininess: opts.shininess } : {}),
      ...(opts.ambient != null ? { ambient: opts.ambient } : {}),
    }
    // Preserve any existing filters on the group; add the lighting id once (drop a prior copy on re-relight).
    const node = findShapeById(snap.doc.root, groupId)
    if (!node) throw new Error(`cannot relight "${partId}" — group "${groupId}" not in the document`)
    const filter = [...(node.paint?.filter ?? []).filter((f) => f !== litId), litId]
    this.commit(snap, [{ op: 'addDef', def }, { op: 'restyle', id: groupId, paint: { filter } }], () => {})
  }

  // ── B3 layout targets ────────────────────────────────────────────────────────
  /** Compute + register a named compositional target set (thirds / golden power points / a recede line). */
  layoutPoints(set: string, kind: 'thirds' | 'golden' | 'recede', opts: { extent?: number; recede?: { vanishing: Vec2; base: Vec2; count: number; maxDepth?: number; near?: number; far?: number } } = {}): { keys: string[]; scales?: number[] } {
    const snap = this.history.current
    let am: AnchorMap
    let scales: number[] | undefined
    if (kind === 'thirds') am = thirds(opts.extent)
    else if (kind === 'golden') am = goldenRatioPoints(opts.extent)
    else {
      if (!opts.recede) throw new Error("layoutPoints 'recede' needs recede:{vanishing,base,count}")
      const r = opts.recede
      const steps = recede(r.vanishing, r.base, r.count, { maxDepth: r.maxDepth, near: r.near, far: r.far })
      am = {}
      scales = []
      steps.forEach((s, i) => { am[`st${i}`] = { point: s.point }; scales!.push(s.scale) })
    }
    if (Object.keys(am).length === 0) throw new Error(`layoutPoints '${kind}' produced no targets — check count`)
    snap.targets[set] = am
    this.history.commit(snap)
    return { keys: Object.keys(am), ...(scales ? { scales } : {}) }
  }

  private resolveTarget(snap: Snap, set: string, key: string): Vec2 {
    const a = snap.targets[set]?.[key]
    if (!a) throw new Error(`unknown target "${set}.${key}" — sets: ${Object.keys(snap.targets).join(', ') || '(none)'}`)
    return a.point
  }

  // ── B5 analysis + history ─────────────────────────────────────────────────────
  /** Measured composition of the live document (balance/coverage/weight-hierarchy) — the B5 self-check. */
  report(): CompositionReport {
    return compositionReport(this.document)
  }

  /** Revert the last design step (doc + registry restored in lockstep). */
  undo(): boolean {
    return this.history.undo() !== undefined
  }
  redo(): boolean {
    return this.history.redo() !== undefined
  }

  /** Compile → optimize → emit light/dark/mono/favicon variations. Terminal. */
  finalize(): { variations: number } {
    const { svg } = compileToSvg(this.document)
    this.finalSvg = optimize(svg)
    this.variations = makeVariations(this.document)
    this.finalized = true
    return { variations: this.variations.length }
  }
}

function buildPart(kind: 'spiral' | 'dashedRing' | 'sunburst', opts: Record<string, unknown>, paint?: Paint): Part {
  const withPaint = (o: object): object => (paint ? { ...o, paint } : o)
  if (kind === 'spiral') return spiralPart(withPaint(opts) as SpiralOpts)
  if (kind === 'sunburst') return sunburstPart(withPaint(opts) as SunburstOpts)
  // dashedRing's stroke is a Color, not Paint — accept opts.stroke (hex) and strokeWidth directly.
  return dashedRingPart(opts as unknown as DashedCircleOpts)
}
