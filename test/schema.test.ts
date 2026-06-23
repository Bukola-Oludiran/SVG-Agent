import { describe, expect, it } from 'vitest'
import { validateDocument, documentJsonSchema, documentFlatJsonSchema, DocumentFlatSchema } from '../src/ir/schema'
import { unwrapRootRef } from '../src/llm/client'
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

  // --- Fix 3 regression: flattenTol must be strictly positive ---------------
  it('rejects a non-positive flattenTol on a boolean (zero/negative tolerance)', () => {
    const mk = (tol: number) => ({
      size: 512,
      root: {
        kind: 'group',
        children: [
          {
            kind: 'boolean',
            op: 'union',
            flattenTol: tol,
            children: [
              { kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 },
              { kind: 'circle', center: { x: 0.2, y: 0 }, r: 0.5 },
            ],
          },
        ],
      },
    })
    expect(validateDocument(mk(0)).ok).toBe(false)
    expect(validateDocument(mk(-0.01)).ok).toBe(false)
    expect(validateDocument(mk(0.001)).ok).toBe(true) // a positive tol is fine
  })

  it('rejects a non-positive flattenTol on an offset but allows a negative `by` (inset)', () => {
    const mk = (tol: number, by: number) => ({
      size: 512,
      root: {
        kind: 'group',
        children: [
          {
            kind: 'offset',
            by,
            flattenTol: tol,
            child: { kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 },
          },
        ],
      },
    })
    expect(validateDocument(mk(0, 0.1)).ok).toBe(false)
    expect(validateDocument(mk(-1, 0.1)).ok).toBe(false)
    // `by` may be negative (inset); only flattenTol is sign-constrained.
    expect(validateDocument(mk(0.001, -0.1)).ok).toBe(true)
  })

  it('produces a JSON Schema object with the document properties', () => {
    const js = documentJsonSchema()
    expect(js).toBeTruthy()
    expect(JSON.stringify(js)).toContain('size')
    expect(JSON.stringify(js)).toContain('root')
  })

  // G-FLAT-PARITY: the new Picasso fields propagate to the flat weak-model schema too.
  it('the flat schema accepts material + globalLight (shared baseFields mirror)', () => {
    const res = DocumentFlatSchema.safeParse({
      size: 512,
      globalLight: { angleDeg: 75, intensity: 1, elevation: 60 },
      imperfection: { seed: 7 },
      root: {
        kind: 'group',
        children: [
          {
            kind: 'rect',
            center: { x: 0, y: 0 },
            width: 1.2,
            height: 0.8,
            material: 'matte-plastic',
            elevation: 3,
            jitter: { rotationDeg: 8, offset: 0.01, peelCorner: 'tr' },
          },
        ],
      },
    })
    expect(res.success).toBe(true)
  })

  // G-FIELD-PRESENT: material survives validation because it is a known key in baseFields
  // (zod's default .object() strips unknown keys — this guards the schema addition itself).
  it('keeps material on a shape through validateDocument', () => {
    const doc: Document = {
      size: 512,
      root: {
        kind: 'group',
        children: [{ kind: 'rect', center: { x: 0, y: 0 }, width: 1, height: 1, material: 'matte-plastic' }],
      },
    }
    const res = validateDocument(doc)
    expect(res.ok).toBe(true)
    expect((res.doc!.root.children[0] as { material?: string }).material).toBe('matte-plastic')
  })
})

describe('tool input_schema shape (Anthropic requires a top-level `type`)', () => {
  it('the recursive schema unwraps to a top-level type:object (no bare root $ref → no 400)', () => {
    // The Anthropic tool input_schema API rejects a bare {$ref, definitions} root with
    // "input_schema.type: Field required". unwrapRootRef inlines the root so `type` is present.
    const raw = documentJsonSchema() as Record<string, unknown>
    expect(raw['$ref']).toBeTypeOf('string') // zod $refStrategy:'root' produces a root $ref...
    const unwrapped = unwrapRootRef(raw)
    expect(unwrapped['type']).toBe('object') // ...which unwrapRootRef turns into a real object root
    expect(unwrapped['$ref']).toBeUndefined()
    expect(unwrapped['definitions']).toBeTruthy() // nested recursive refs are kept
  })

  it('the flat schema already has a type root and is returned unchanged', () => {
    const flat = documentFlatJsonSchema() as Record<string, unknown>
    expect(flat['type']).toBe('object')
    expect(unwrapRootRef(flat)).toBe(flat) // no root $ref → identity
  })
})
