import { createHash } from 'node:crypto'

function normalize(value: unknown): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Canonical JSON cannot encode a non-finite number.')
    return Object.is(value, -0) ? 0 : value
  }
  if (Array.isArray(value)) return value.map(normalize)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const result: Record<string, unknown> = {}
    for (const key of Object.keys(record).sort()) {
      const item = record[key]
      if (item === undefined || typeof item === 'function' || typeof item === 'symbol') {
        throw new Error(`Canonical JSON cannot encode property "${key}".`)
      }
      result[key] = normalize(item)
    }
    return result
  }
  throw new Error(`Canonical JSON cannot encode ${typeof value}.`)
}

/** Stable JSON encoding used by new provenance protocols. Arrays retain semantic order. */
export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(normalize(value))
}

export function canonicalJsonSha256(value: unknown): string {
  return createHash('sha256').update(canonicalJsonStringify(value)).digest('hex')
}
