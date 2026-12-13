import {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  existsSync,
} from 'node:fs'
import { join } from 'node:path'
import { parseMotion, compileMotion } from '../motion/core'
import { digest, inspectSvg } from './exchange'
import { renderIsolated } from '../raster/isolated'
import {
  catalogEntry,
  reference,
  searchQuery,
  type CatalogEntry,
  type Reference,
} from './schema'

export type Artwork = Extract<CatalogEntry, { kind: 'svg' }>
export function unique(values: string[]) {
  if (new Set(values).size !== values.length) throw Error('Duplicate binding')
}

export function validateEntry(input: unknown) {
  const item = catalogEntry.parse(input)
  if (item.kind === 'material') {
    unique(item.source.map((s) => s.slot))
  } else if (item.kind === 'motion') {
    const m = parseMotion(item.source)
    if (!m.tracks.length || m.presets.length || m.sequences.length)
      throw Error('Supply baked motion tracks only')
    compileMotion(m)
    for (const t of m.tracks) {
      if (!item.rig.includes(t.target))
        throw Error('Undeclared motion target ' + t.target)
      if (
        t.pivot &&
        (t.pivot.kind !== 'box' ||
          (t.pivot.target && !item.rig.includes(t.pivot.target)))
      )
        throw Error('Use bound box pivots for portable tracks')
    }
    item.source = m
  } else {
    const { byId, bindings, root } = inspectSvg(item.source)
    const { x, y, width, height } = item.bounds
    const box = root
      .getAttribute('viewBox')
      ?.trim()
      .split(/[\s,]+/)
      .map(Number)
    if (box?.length !== 4 || [x, y, width, height].some((n, i) => box[i] !== n))
      throw Error('Bounds must match the SVG viewBox')
    unique(item.anchors.map((a) => a.target))
    unique(item.palette.map((p) => p.target))
    for (const key of [...item.rig, ...item.anchors.map((a) => a.target)])
      if (!byId.has(key)) throw Error('Missing artwork binding ' + key)
    const editable = new Set(
      bindings.filter((b) => b.editable).map((b) => b.id),
    )
    for (const { target } of item.palette)
      if (!editable.has(target)) throw Error('Invalid palette target ' + target)
  }
  return item
}

function summary(item: CatalogEntry) {
  const { source, ...metadata } = item
  const hash = digest(JSON.stringify(item))
  const preview =
    item.kind === 'svg'
      ? { kind: 'png', file: hash + '.png' }
      : item.kind === 'material'
        ? { kind: 'swatches', colors: source }
        : {
            kind: 'tracks',
            tracks: parseMotion(source).tracks.map((t) => ({
              target: t.target,
              property: t.property,
              keys: t.keys.length,
            })),
          }
  return {
    ...metadata,
    hash,
    pin: { id: item.id, version: item.version, hash },
    preview,
  }
}

export function verifyPin(input: unknown, ref: Reference) {
  const entry = validateEntry(input)
  if (
    entry.id !== ref.id ||
    entry.version !== ref.version ||
    digest(JSON.stringify(entry)) !== ref.hash
  )
    throw Error('Catalog pin mismatch')
  return entry
}

// Registration approves a single immutable version. No "latest" redirect.
export class AssetCatalog {
  constructor(readonly dir: string) {}
  private path(ref: Pick<Reference, 'id' | 'version'>) {
    return join(this.dir, ref.id + '@' + ref.version + '.json')
  }
  register(input: unknown) {
    const entry = validateEntry(input)
    const info = summary(entry)
    mkdirSync(this.dir, { recursive: true })
    const path = this.path(info)
    if (existsSync(path)) {
      this.get({ id: info.id, version: info.version, hash: info.hash })
      return info
    }
    if (entry.kind === 'svg') {
      const image = renderIsolated(entry.source, { width: 256, project: true })
      const file = join(this.dir, info.hash + '.png')
      if (!existsSync(file)) writeFileSync(file, image.bytes, { flag: 'wx' })
    }
    writeFileSync(path, JSON.stringify({ pin: info.pin, entry }), {
      flag: 'wx',
    })
    return info
  }
  get(pin: Reference) {
    const ref = reference.parse(pin)
    return verifyPin(
      JSON.parse(readFileSync(this.path(ref), 'utf8')).entry,
      ref,
    )
  }
  search(input: unknown = {}) {
    const q = searchQuery.parse(input)
    if (!existsSync(this.dir)) return []
    const results = []
    for (const file of readdirSync(this.dir).sort()) {
      if (!/^[A-Za-z][\w.-]*@[1-9]\d*\.json$/.test(file)) continue
      const record = JSON.parse(readFileSync(join(this.dir, file), 'utf8'))
      const entry = verifyPin(record.entry, reference.parse(record.pin))
      if (this.path(entry) !== join(this.dir, file))
        throw Error('Catalog version mismatch')
      if (
        (q.kind && entry.kind !== q.kind) ||
        (q.role && q.role !== entry.role) ||
        (q.style && q.style !== entry.style)
      )
        continue
      if (
        q.controls?.some((v) => !entry.controls.includes(v)) ||
        q.tags?.some((v) => !entry.tags.includes(v))
      )
        continue
      results.push(summary(entry))
    }
    return results
  }
}
