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
  hash,
  headSchema,
  importData,
  parseData,
  projects,
  recordSchema,
  type Head,
  type Snapshot,
} from './schema'
import { createComparison, measurePart, previewDetails } from './measure'

const write = (path: string, bytes: Uint8Array | string) =>
  writeFileSync(path, bytes, { flag: 'wx', flush: true })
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
    const temp = this.file(randomUUID() + '.tmp')
    write(temp, JSON.stringify(headSchema.parse(head), null, 2))
    renameSync(temp, this.root())
    if (process.platform !== 'win32') {
      const fd = openSync(this.dir, 'r')
      try {
        fsyncSync(fd)
      } finally {
        closeSync(fd)
      }
    }
  }
  private update<T>(fn: (h: Head) => T) {
    const lock = this.file('.write-lock')
    write(lock, String(process.pid))
    try {
      const head = this.head()
      const result = fn(head)
      this.publish(head)
      return result
    } finally {
      unlinkSync(lock)
    }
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
    const { data, edit, engine, masters, parent, comparison, links, action } =
      this.snapshot(id)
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
  async stage(request: unknown) {
    const edit = editSchema.parse(request)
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
    const change = { target: edit.target, fill: edit.fill }
    let next = applyFill(source, change)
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
    const comparison = this.compare(source, edit.target, 640, next)
    if (comparison.protectedChanges)
      throw Error('Changes outside the selected paint mask')
    asset.asset.source = next
    asset.source = { kind: 'svg', text: next }
    for (const link of base.links ?? []) {
      const prefix = link.instance + '--'
      if (link.asset !== edit.asset || !edit.target.startsWith(prefix)) continue
      const target = edit.target.slice(prefix.length)
      link.overrides = link.overrides.filter((o) => o.target !== target)
      link.overrides.push({ target, fill: edit.fill })
    }
    const revision = this.save({
      links: base.links,
      version: 1,
      parent: h.current,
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
      data: base.data,
      links: base.links,
      masters: base.masters,
    })
    write(offline.file('project.json'), JSON.stringify(base.data))
    offline.publish({ version: 1, current, past: [], future: [], requests: [] })
    return offline.inspect()
  }

  commit(id: string) {
    const candidate = this.snapshot(id),
      edit = candidate.edit ?? candidate.action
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
