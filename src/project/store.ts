import { approvalSchema, directionProfile, directionRequest, engine, planDirection, summarizeFilm } from '../agent/film-direction'
import { type CaptureFilm, compileDirection, hashValue } from './direction'
import { actingRequest, compilePerformance, MissingArt, poses, expressions } from '../characters/performance'
import { continuityRequest } from '../film/continuity/schema'
import { inspectSequence } from '../film/continuity/inspect'
import { previewSequence } from '../film/continuity/compile'
import { compileSecondary } from '../motion/secondary'
import { compileSwim } from '../motion/swim'
import { applyOperation, eligible, targets } from './revision'
import { AssetCatalog, verifyPin } from './catalog'
import { dependencies, reviseInstance } from './instances'
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { applyFill, digest, inspectSvg } from './exchange'
import {
  catalogAction,
  type Reference,
  editSchema,
  revisionSchema,
  swimRequest,
  secondaryRequest,
  hash,
  headSchema,
  importData,
  parseData,
  projects,
  recordSchema,
  type Head,
  type Snapshot,
} from './schema'
import {
  compareSelection,
  createComparison,
  measurePart,
  previewDetails,
} from './measure'

const write = (path: string, bytes: Uint8Array | string) =>
  writeFileSync(path, bytes, { flag: 'wx', flush: true })
export function publishManifest(dir: string, name: string, value: unknown) {
  const temp = join(dir, randomUUID() + '.tmp')
  write(temp, JSON.stringify(value, null, 2))
  renameSync(temp, join(dir, name))
  if (process.platform !== 'win32') {
    const fd = openSync(dir, 'r')
    try {
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
  }
}

export function underProjectLock<T>(dir: string, fn: () => T) {
  const lock = join(dir, '.write-lock')
  write(lock, String(process.pid))
  try {
    return fn()
  } finally {
    unlinkSync(lock)
  }
}

// Each revision is immutable. Only the small manifest changes at publication.
export class ProjectStore {
  private readonly compare = createComparison()
  constructor(readonly dir: string) {}
  private file(name: string) {
    return join(this.dir, name)
  }
  private root() {
    return this.file('manifest.json')
  }
  private head() {
    return headSchema.parse(JSON.parse(readFileSync(this.root(), 'utf8')))
  }
  private publish(head: Head) {
    publishManifest(this.dir, 'manifest.json', headSchema.parse(head))
  }
  private update<T>(fn: (h: Head) => T) {
    return underProjectLock(this.dir, () => {
      const head = this.head()
      const result = fn(head)
      this.publish(head)
      return result
    })
  }
  private put(bytes: string | Uint8Array, ext: string) {
    const id = digest(bytes),
      path = this.file(id + ext)
    if (!existsSync(path)) write(path, bytes)
    if (digest(readFileSync(path)) !== id)
      throw Error('Object integrity check failed')
    return id
  }
  private get(id: string, ext: string) {
    const bytes = readFileSync(this.file(hash.parse(id) + ext))
    if (digest(bytes) !== id) throw Error('Object integrity check failed')
    return bytes
  }
  private pinned(ref: Reference) {
    return verifyPin(JSON.parse(this.get(ref.hash, '.asset').toString()), ref)
  }
  private snapshot(id: string) {
    const record = recordSchema.parse(
      JSON.parse(this.get(id, '.json').toString()),
    )
    const checked = new Set<string>()
    for (const link of record.links ?? [])
      for (const ref of dependencies(link)) {
        const key = JSON.stringify(ref)
        if (!checked.has(key)) this.pinned(ref)
        checked.add(key)
      }
    return { ...record, data: parseData(record.data) }
  }
  private save(record: Snapshot) {
    return this.put(JSON.stringify(recordSchema.parse(record)), '.json')
  }

  init(text: string) {
    const data = importData(text)
    mkdirSync(this.dir)
    const current = this.save({
      version: 1,
      parent: null,
      data,
      masters: [],
      engine: 'native',
    })
    this.publish({ version: 1, current, past: [], future: [], requests: [] })
    return this.inspect()
  }
  inspect(id = this.head().current) {
    const {
      data,
      edit,
      engine,
      masters,
      parent,
      comparison,
      links,
      action,
      swim,
      secondary,
    } = this.snapshot(id)
    const assets = Object.entries(projects(data)).map(([asset, p]) => ({
      asset,
      kind: p.asset.kind,
      linked: masters.some((m) => m.asset === asset),
      motionHash: digest(JSON.stringify(p.motion)),
      parts:
        p.asset.kind === 'svg'
          ? inspectSvg(p.asset.source).bindings
          : p.asset.parts.map((part) => ({ id: part.id, editable: false })),
    }))
    return {
      revision: id,
      parent,
      engine,
      edit,
      assets,
      comparison,
      links,
      action,
      swim,
      secondary,
    }
  }
  export(id = this.head().current) {
    return this.snapshot(id).data
  }
  master(asset = 'main', id = this.head().current) {
    const entry = this.snapshot(id).masters.find((m) => m.asset === asset)
    if (!entry) throw Error('No linked master for ' + asset)
    return this.get(entry.sha, '.vectorcraft')
  }
  preview(asset = 'main', id = this.head().current) {
    const result = this.previewDetails(asset, id)
    if (result.renderer === 'chromium')
      console.warn('Preview used Chromium after ' + result.fallback)
    return result.bytes
  }
  previewDetails(asset = 'main', id = this.head().current) {
    const all = projects(this.snapshot(id).data)
    const p = Object.hasOwn(all, asset) ? all[asset] : undefined
    if (p?.asset.kind !== 'svg') throw Error('Select an SVG asset')
    return previewDetails(p.asset.source)
  }

  measure(
    target: string,
    asset = 'main',
    width = 512,
    id = this.head().current,
  ) {
    const all = projects(this.snapshot(id).data)
    const p = Object.hasOwn(all, asset) ? all[asset] : undefined
    if (p?.asset.kind !== 'svg') throw Error('Select an SVG asset')
    return measurePart(p.asset.source, target, width)
  }
  async editOptions(asset = 'main', revision = this.head().current) {
    const base = this.snapshot(revision)
    const all = projects(base.data)
    const project = Object.hasOwn(all, asset) ? all[asset] : undefined
    if (project?.asset.kind !== 'svg') throw Error('Select an SVG asset')
    const linked = base.masters.some((m) => m.asset === asset)
    const instances = (base.links ?? [])
      .filter((l) => l.asset === asset)
      .map((l) => l.instance)
    const candidates = eligible(project, instances)
    const { capabilities } = await import('../backends/vectorcraft/client')
    const { tools: _, ...cli } = await capabilities()
    const operations = Object.entries(candidates).map(([name, ids]) => {
      const kind = name as keyof typeof candidates
      const vectorcraft = cli.support[kind] && !linked
      return {
        kind,
        targets: linked ? [] : ids,
        limit: cli.limits[kind],
        native: !linked,
        vectorcraft,
        status: linked
          ? 'linked master requires single paint'
          : !ids.length
            ? 'no eligible targets'
            : vectorcraft
              ? 'verified'
              : 'native only',
        auto: linked ? null : 'native',
        fallback: linked ? null : 'explicit native request',
      }
    })
    return { asset, revision, linked, cli, operations }
  }
  stageSwim(input: unknown) {
    return this.stageMotion(swimRequest.parse(input))
  }
  stageSecondary(input: unknown) {
    return this.stageMotion(secondaryRequest.parse(input))
  }
  private stageMotion(
    request:
      | ReturnType<typeof swimRequest.parse>
      | ReturnType<typeof secondaryRequest.parse>,
  ) {
    const head = this.head()
    const previous = head.requests.find((r) => r.id === request.requestId)
    if (previous) {
      if (previous.key !== digest(JSON.stringify(request)))
        throw Error('Request ID reused with different parameters')
      return this.inspect(previous.revision)
    }
    if (head.current !== request.revision) throw Error('Stale revision')
    const base = this.snapshot(head.current)
    const assets = projects(base.data)
    if (!Object.hasOwn(assets, request.asset))
      throw Error('Missing motion asset')
    const asset = assets[request.asset]!
    const { project, report } =
      'mode' in request
        ? compileSwim(asset, request.plan, request.mode)
        : compileSecondary(asset, request.plan)
    asset.motion = project.motion
    const revision = this.save({
      version: 1,
      parent: head.current,
      ...('mode' in request
        ? { engine: 'swim', swim: request }
        : { engine: 'secondary', secondary: request }),
      links: base.links,
      masters: base.masters,
      sequence: base.sequence,
      acting: base.acting,
      data: parseData(base.data),
      comparison: { ...report, asset: request.asset, undo: head.current },
    })
    return this.inspect(revision)
  }
  async stage(request: unknown) {
    const edit =
      request && typeof request === 'object' && 'operation' in request
        ? revisionSchema.parse(request)
        : editSchema.parse(request)
    const h = this.head(),
      key = digest(JSON.stringify(edit))
    const prior = h.requests.find((r) => r.id === edit.requestId)
    if (prior) {
      if (prior.key !== key)
        throw Error('Request ID reused with different parameters')
      return this.inspect(prior.revision)
    }
    if (edit.revision !== h.current) throw Error('Stale revision')
    const base = this.snapshot(h.current),
      all = projects(base.data)
    const asset = Object.hasOwn(all, edit.asset) ? all[edit.asset] : undefined
    if (asset?.asset.kind !== 'svg')
      throw Error(
        'Select an SVG asset. Rigged texture edits require rebinding.',
      )
    const source = asset.asset.source
    const masters = base.masters.filter((m) => m.asset !== edit.asset)
    const linked = masters.length !== base.masters.length
    if (linked && edit.backend === 'native')
      throw Error('Use the linked VectorCraft master')
    let engine = 'native',
      preview: string | undefined
    let next: string
    let comparison: Record<string, unknown>
    if ('operation' in edit) {
      if (linked) throw Error('Use single paint on a linked VectorCraft master')
      const op = edit.operation
      const ids = targets(op)
      const instances = (base.links ?? [])
        .filter((l) => l.asset === edit.asset)
        .map((l) => l.instance)
      const allowed = new Set(eligible(asset, instances)[op.kind])
      for (const id of ids)
        if (!allowed.has(id))
          throw Error('Unsupported ' + op.kind + ' target ' + id)
      // The approved local operation is the only change allowed into playback.
      next = applyOperation(source, op)
      if (edit.backend === 'vectorcraft') {
        const { revise } = await import('../backends/vectorcraft/client')
        const result = await revise(source, op)
        engine = result.version
        preview = this.put(result.preview, '.png')
      }
      comparison = {
        ...compareSelection(source, next, ids, op.kind === 'path'),
        backend: engine,
        warnings: [],
        undo: edit.revision,
        shots:
          'shots' in base.data
            ? base.data.shots
                .filter((s) => s.project === edit.asset)
                .map((s) => ({ id: s.id, frames: [0, s.durationFrames - 1] }))
            : [],
      }
    } else {
      const change = { target: edit.target, fill: edit.fill }
      next = applyFill(source, change)
      if (linked || edit.backend === 'vectorcraft') {
        const { recolor } = await import('../backends/vectorcraft/client')
        const result = await recolor(
          source,
          change,
          linked ? this.master(edit.asset, h.current) : undefined,
        )
        engine = result.version
        next = result.sourceSvg
        masters.push({
          asset: edit.asset,
          sha: this.put(result.master, '.vectorcraft'),
        })
        preview = this.put(result.preview, '.png')
      }
      comparison = this.compare(source, edit.target, 640, next)
    }
    if (comparison.protectedChanges)
      throw Error('Changes outside the selected paint mask')
    asset.asset.source = next
    asset.source = { kind: 'svg', text: next }
    const paints =
      'operation' in edit
        ? edit.operation.kind === 'palette'
          ? edit.operation.changes
          : []
        : [edit]
    for (const change of paints) {
      for (const link of base.links ?? []) {
        const prefix = link.instance + '--'
        if (link.asset !== edit.asset || !change.target.startsWith(prefix))
          continue
        const target = change.target.slice(prefix.length)
        link.overrides = link.overrides.filter((o) => o.target !== target)
        link.overrides.push({ target, fill: change.fill })
      }
    }
    const revision = this.save({
      links: base.links,
      version: 1,
      parent: h.current,
      sequence: base.sequence,
      acting: base.acting,
      data: parseData(base.data),
      masters,
      edit,
      engine,
      preview,
      comparison,
    })
    return this.inspect(revision)
  }

  // Candidates use the same compare-and-swap, undo and retry log as paint edits.
  stageAsset(
    request: unknown,
    catalog = new AssetCatalog(this.file('catalog')),
  ) {
    const action = catalogAction.parse(request)
    const head = this.head()
    const prior = head.requests.find((r) => r.id === action.requestId)
    if (prior) {
      if (prior.key !== digest(JSON.stringify(action)))
        throw Error('Request ID reused with different parameters')
      return this.inspect(prior.revision)
    }
    if (action.revision !== head.current) throw Error('Stale revision')
    const base = this.snapshot(head.current)
    const links = base.links ?? []
    const load = (ref: Reference) => {
      if (existsSync(this.file(ref.hash + '.asset'))) return this.pinned(ref)
      const entry = catalog.get(ref)
      this.put(JSON.stringify(entry), '.asset')
      return entry
    }
    const comparison = reviseInstance(
      base.data,
      links,
      action,
      load,
      base.masters,
    )
    const revision = this.save({
      version: 1,
      parent: head.current,
      engine: 'catalog',
      action,
      links,
      comparison,
      sequence: base.sequence,
      acting: base.acting,
      data: parseData(base.data),
      masters: base.masters,
    })
    return this.inspect(revision)
  }

  // Start a portable history at the selected snapshot. Include only reachable
  // sources. Playback uses the ordinary project JSON without a catalog reader.
  pack(dir: string, id = this.head().current) {
    const base = this.snapshot(id)
    const offline = new ProjectStore(dir)
    mkdirSync(dir)
    for (const link of base.links ?? [])
      for (const ref of dependencies(link))
        offline.put(this.get(ref.hash, '.asset'), '.asset')
    for (const m of base.masters)
      offline.put(this.get(m.sha, '.vectorcraft'), '.vectorcraft')
    const current = offline.save({
      version: 1,
      parent: null,
      engine: 'offline',
      sequence: base.sequence,
      acting: base.acting,
      data: base.data,
      links: base.links,
      masters: base.masters,
    })
    write(offline.file('project.json'), JSON.stringify(base.data))
    if (base.acting)
      write(offline.file('acting.json'), JSON.stringify(base.acting))
    if (base.sequence)
      write(offline.file('sequence.json'), JSON.stringify(base.sequence))
    offline.publish({ version: 1, current, past: [], future: [], requests: [] })
    return offline.inspect()
  }

  sequence(id = this.head().current) {
    return this.snapshot(id).sequence
  }

  inspectContinuity(input?: unknown, revision = this.head().current) {
    const { data, sequence } = this.snapshot(revision)
    if (!('shots' in data)) throw Error('Expected a film')
    const intent = input ?? sequence ?? { version: 1, filmId: data.id, rules: [] }
    return { revision, ...inspectSequence(data, intent) }
  }

  stageContinuity(input: unknown) {
    const request = continuityRequest.parse(input)
    const head = this.head()
    const prior = head.requests.find((r) => r.id === request.requestId)
    if (prior) {
      if (prior.key !== digest(JSON.stringify(request)))
        throw Error('Request ID already committed')
      const saved = this.snapshot(prior.revision)
      return { revision: prior.revision, impact: saved.comparison, undo: saved.parent }
    }
    if (head.current !== request.revision) throw Error('Stale revision')
    const base = this.snapshot(head.current)
    if (!('shots' in base.data)) throw Error('Expected a film')
    const sequence = request.sequence ?? base.sequence
    if (!sequence) throw Error('Supply a sequence for the first preview')
    const result = previewSequence(base.data, sequence, request.edit)
    if (base.acting && request.edit.operation === 'moveCut')
      compilePerformance(result.film, base.acting, result.sequence)
    const revision = this.save({
      version: 1,
      parent: head.current,
      engine: 'continuity',
      masters: base.masters,
      links: base.links,
      sequence: result.sequence,
      acting: base.acting,
      continuity: request,
      data: result.film,
      comparison: result.impact,
    })
    return { revision, impact: result.impact, undo: head.current }
  }

  applyContinuity(id: string) {
    if (!this.snapshot(id).continuity) throw Error('Expected a continuity preview')
    const { revision, parent } = this.commit(id)
    return { revision, undo: parent, current: this.head().current }
  }

  inspectActing(id = this.head().current) {
    const { data, acting } = this.snapshot(id)
    if (!('shots' in data)) throw Error('Expected a film')
    return {
      revision: id, filmId: data.id, sheet: acting,
      poses: Object.keys(poses), expressions: Object.keys(expressions),
      shots: data.shots.map(s => ({ id: s.id, project: s.project, durationFrames: s.durationFrames })),
    }
  }

  stageActing(input: unknown) {
    const request = actingRequest.parse(input)
    const head = this.head()
    const prior = head.requests.find(r => r.id === request.requestId)
    if (prior) {
      if (prior.key !== digest(JSON.stringify(request))) throw Error('Request ID already committed')
      const saved = this.snapshot(prior.revision)
      return { revision: prior.revision, impact: saved.comparison, undo: saved.parent }
    }
    if (head.current !== request.revision) throw Error('Stale revision')
    const base = this.snapshot(head.current)
    if (!('shots' in base.data)) throw Error('Expected a film')
    if (base.acting && JSON.stringify(base.acting.bake) !== JSON.stringify(request.sheet.bake))
      throw Error('Load the acting sheet from the current revision')
    try {
      const result = compilePerformance(base.data, request.sheet, base.sequence)
      const revision = this.save({
        version: 1, parent: head.current, engine: 'acting',
        masters: base.masters, links: base.links, sequence: base.sequence,
        data: result.film, acting: result.sheet, actingEdit: request, comparison: result.impact,
      })
      return { revision, impact: result.impact, undo: head.current }
    } catch (e) {
      if (e instanceof MissingArt) return { missingArt: e.requests, revision: null }
      throw e
    }
  }

  applyActing(id: string) {
    if (!this.snapshot(id).actingEdit) throw Error('Expected an acting preview')
    const { revision, parent } = this.commit(id)
    return { revision, undo: parent, current: this.head().current }
  }

  directionScene(profile: unknown) {
    const revision = this.head().current,
      base = this.snapshot(revision)
    if (!('shots' in base.data)) throw Error('Expected a film')
    return summarizeFilm(base.data, revision, profile, base.sequence)
  }

  async previewDirection(
    input: unknown,
    params: unknown,
    capture: CaptureFilm,
  ) {
    const start = performance.now()
    const request = directionRequest.parse(params),
      profile = directionProfile.parse(input)
    const head = this.head(),
      prior = head.requests.find((r) => r.id === request.requestId)
    const key = hashValue({ request, profile: hashValue(profile) })
    if (prior) {
      if (prior.key !== key) throw Error('Request ID already committed')
      return {
        status: 'duplicate' as const,
        revision: prior.revision,
        current: head.current,
      }
    }
    if (request.revision !== head.current) throw Error('Stale revision')
    const base = this.snapshot(head.current)
    if (!('shots' in base.data)) throw Error('Expected a film')
    const scene = summarizeFilm(base.data, head.current, profile, base.sequence)
    const plan = planDirection(scene, request.instruction, request.choice)
    const metrics = () => ({
      model: engine,
      request,
      profile: hashValue(profile),
      tokens: { input: 0, output: 0 },
      costUSD: 0,
      latencyMs: performance.now() - start,
      retries: request.corrections.length,
    })
    if (plan.status === 'clarify') {
      const images = await capture(base.data, plan.choices)
      return { ...plan, images, metrics: metrics() }
    }
    if (plan.status !== 'ready') return { ...plan, metrics: metrics() }
    const result = compileDirection(
      base.data,
      plan,
      base,
      base.sequence ?? profile.sequence,
    )
    const samples = plan.frames.map((frame) => ({ frame }))
    const before = await capture(base.data, samples)
    const after = await capture(result.film, samples)
    if (this.head().current !== head.current) throw Error('Stale revision')
    const evidence = plan.frames.map((frame, i) => ({
      frame,
      before: this.put(before[i]!, '.png'),
      after: this.put(after[i]!, '.png'),
    }))
    const comparison = { plan, checks: result.checks, metrics: metrics() }
    const preview = this.save({
      version: 1,
      parent: head.current,
      data: result.film,
      masters: base.masters,
      links: base.links,
      acting: base.acting,
      sequence: result.sequence,
      engine,
      comparison,
      direction: { request, profile: hashValue(profile), evidence },
    })
    return {
      status: 'ready' as const,
      preview,
      ...comparison,
      evidence,
      before,
      after,
      approval: digest(engine + '/' + preview),
    }
  }

  approveDirection(input: unknown) {
    const { preview, approval } = approvalSchema.parse(input)
    if (approval !== digest(engine + '/' + preview))
      throw Error('Approval does not match preview')
    const candidate = this.snapshot(preview),
      record = candidate.direction
    if (!record || candidate.engine !== engine)
      throw Error('Expected a direction preview')
    const { request, profile } = record
    return this.update((h) => {
      const prior = h.requests.find((r) => r.id === request.requestId)
      if (prior) {
        if (prior.revision !== preview)
          throw Error('Request ID already committed')
        return { revision: preview, current: h.current, duplicate: true }
      }
      if (h.current !== candidate.parent || h.current !== request.revision)
        throw Error('Stale revision')
      for (const m of candidate.masters) this.get(m.sha, '.vectorcraft')
      for (const pair of record.evidence) {
        this.get(pair.before, '.png')
        this.get(pair.after, '.png')
      }
      h.past.push(h.current)
      h.future = []
      h.current = preview
      h.requests.push({
        id: request.requestId,
        key: hashValue({ request, profile }),
        revision: preview,
      })
      return { revision: preview, current: h.current, duplicate: false }
    })
  }

  commit(id: string) {
    const candidate = this.snapshot(id),
      edit =
        candidate.edit ??
        candidate.action ??
        candidate.swim ??
        candidate.secondary ??
        candidate.continuity ??
        candidate.actingEdit
    if (!edit) throw Error('No staged change')
    const result = this.update((h) => {
      const prior = h.requests.find((r) => r.id === edit.requestId)
      if (prior) {
        if (prior.revision !== id) throw Error('Request ID already committed')
        return id
      }
      if (h.current !== candidate.parent || h.current !== edit.revision)
        throw Error('Stale revision')
      for (const m of candidate.masters) this.get(m.sha, '.vectorcraft')
      if (candidate.preview) this.get(candidate.preview, '.png')
      h.past.push(h.current)
      h.future = []
      h.current = id
      h.requests.push({
        id: edit.requestId,
        key: digest(JSON.stringify(edit)),
        revision: id,
      })
      return id
    })
    return this.inspect(result)
  }
  move(revision: string, action: 'undo' | 'redo') {
    const id = this.update((h) => {
      if (revision !== h.current) throw Error('Stale revision')
      const from = action === 'undo' ? h.past : h.future,
        to = action === 'undo' ? h.future : h.past
      const next = from.pop()
      if (!next) throw Error('Nothing to ' + action)
      this.snapshot(next)
      to.push(h.current)
      return (h.current = next)
    })
    return this.inspect(id)
  }
}
