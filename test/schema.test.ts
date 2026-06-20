import { describe, expect, it } from 'vitest'
import { validateDocument, documentJsonSchema } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'
import type { Document } from '../src/ir/types'

const good: Document = {
  size: 512,
  palette: { ink: { kind: 'hex', value: '#10203a' } },
  root: {
    kind: 'group',
    children: [
      { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'ref', ref: 'ink' } } },
      {
        kind: 'symmetry',
        symmetry: { op: 'mirror', axis: 'vertical' },
        child: { kind: 'circle', center: { x: 0.3, y: 0.1 }, r: 0.1 },
      },
    ],
  },
}

describe('schema', () => {
  it('accepts a well-formed document and round-trips through compile', () => {
    const res = validateDocument(good)
    expect(res.ok).toBe(true)
    expect(res.doc).toBeTruthy()
    const { warnings } = compileToSvg(res.doc!)
    expect(warnings).toEqual([])
  })

  it('rejects a malformed document with a useful message', () => {
    const bad = { size: 512, root: { kind: 'group', children: [{ kind: 'circle' }] } }
    const res = validateDocument(bad)
    expect(res.ok).toBe(false)
    expect(res.error).toBeTruthy()
  })

  it('rejects unknown shape kinds', () => {
    const bad = { size: 512, root: { kind: 'group', children: [{ kind: 'blob', center: { x: 0, y: 0 } }] } }
    expect(validateDocument(bad).ok).toBe(false)
  })

  it('produces a JSON Schema object with the document properties', () => {
    const js = documentJsonSchema()
    expect(js).toBeTruthy()
    expect(JSON.stringify(js)).toContain('size')
    expect(JSON.stringify(js)).toContain('root')
  })
})
