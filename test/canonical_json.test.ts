import { describe, expect, it } from 'vitest'
import { canonicalJsonSha256, canonicalJsonStringify } from '../src/agent/canonical-json'

describe('canonical JSON provenance', () => {
  it('ignores object key insertion order while preserving array order', () => {
    const left = { z: 1, nested: { b: true, a: 'x' }, list: ['first', 'second'] }
    const right = { list: ['first', 'second'], nested: { a: 'x', b: true }, z: 1 }
    expect(canonicalJsonStringify(left)).toBe(canonicalJsonStringify(right))
    expect(canonicalJsonSha256(left)).toBe(canonicalJsonSha256(right))
    expect(canonicalJsonSha256({ ...left, list: ['second', 'first'] })).not.toBe(canonicalJsonSha256(left))
  })

  it('normalizes negative zero and rejects non-JSON values', () => {
    expect(canonicalJsonStringify({ value: -0 })).toBe('{"value":0}')
    expect(() => canonicalJsonStringify({ value: undefined })).toThrow(/cannot encode property/)
    expect(() => canonicalJsonStringify({ value: Number.NaN })).toThrow(/non-finite/)
  })
})
