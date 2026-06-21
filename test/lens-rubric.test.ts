// P7 — the lens AUTHORING RUBRIC (Picasso): the model must be TAUGHT the lens (the IR guide + the
// illustration system prompt) AND be ABLE to author it (the full compose schema exposes the lens shape +
// the filter Defs), and a doc shaped like the model would emit must compile to clean SVG. Falsifiable
// without a key: guide-content + schema-exposure + an author-a-lens render. (The live loop needs a key.)

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { IR_AUTHORING_GUIDE } from '../src/llm/ir_guide'
import { documentJsonSchema, documentFlatJsonSchema, validateDocument } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'
import type { Document } from '../src/ir/types'

describe('P7 — lens authoring rubric (Picasso)', () => {
  it('the IR_AUTHORING_GUIDE teaches the Lens shape + the DoF/chroma filter Defs', () => {
    const g = IR_AUTHORING_GUIDE
    expect(g).toContain('lens') // the lens construction shape
    expect(g).toContain('magnify')
    expect(g).toContain('GaussianBlur') // depth-of-field Def
    expect(g).toContain('ChromaticAberration') // lens-fringe Def
    expect(g.toLowerCase()).toContain('depth-of-field')
  })

  it('the SYSTEM.illustration.md prompt teaches the Lens + optical-cue rubric', () => {
    const md = readFileSync(fileURLToPath(new URL('../.pi/SYSTEM.illustration.md', import.meta.url)), 'utf8')
    expect(md).toContain('<Lens>')
    expect(md).toContain('GaussianBlur')
    expect(md).toContain('ChromaticAberration')
    expect(md.toLowerCase()).toContain('depth-of-field')
    expect(md.toLowerCase()).toContain('optical cues') // the new rubric item
  })

  it('the full compose schema EXPOSES the lens shape + the filter Defs (the model can author them)', () => {
    const s = JSON.stringify(documentJsonSchema())
    for (const k of ['lens', 'magnify', 'meniscus', 'gaussianBlur', 'chromaticAberration']) {
      expect(s, `compose schema missing "${k}"`).toContain(`"${k}"`)
    }
  })

  it('the exposure BOUNDARY: the recursive lens shape is full-schema-ONLY; the (non-recursive) filter Defs are in BOTH', () => {
    // The lens shape has `children: Shape[]` → recursive → intentionally absent from the weak/flat schema
    // (like boolean/extrude/group). The filter Defs are non-recursive → reachable on the weak path too.
    const flat = JSON.stringify(documentFlatJsonSchema())
    expect(flat).not.toContain('"magnify"') // lens shape NOT in the flat (weak-model) schema
    expect(flat).not.toContain('"meniscus"')
    expect(flat).toContain('"gaussianBlur"') // but the DoF/CA Defs ARE
    expect(flat).toContain('"chromaticAberration"')
  })

  it('a model-shaped doc using a Lens loupe + a gaussianBlur DoF Def compiles to clean SVG', () => {
    const doc: Document = {
      size: 256,
      background: { kind: 'hex', value: '#0e1320' },
      defs: [
        { kind: 'gaussianBlur', id: 'dof', blur: 0.03 },
        { kind: 'chromaticAberration', id: 'ca', dx: 0.012, dy: 0 },
      ],
      root: {
        kind: 'group',
        children: [
          // a blurred background layer (faux depth-of-field) + a sharp focal subject under a loupe
          { kind: 'circle', center: { x: 0.3, y: -0.2 }, r: 0.18, paint: { fill: { kind: 'hex', value: '#39d' }, filter: ['dof'] } },
          {
            kind: 'lens',
            id: 'loupe',
            center: { x: -0.1, y: 0.1 },
            radius: 0.4,
            magnify: 2.4,
            vignette: 0.3,
            children: [{ kind: 'rect', center: { x: -0.1, y: 0.1 }, width: 0.06, height: 0.06, paint: { fill: { kind: 'hex', value: '#f4efe6' }, filter: ['ca'] } }],
          },
        ],
      },
    }
    expect(validateDocument(doc).ok).toBe(true)
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toHaveLength(0)
    expect(svg).not.toContain('NaN')
    expect(svg).toContain('id="loupe"') // the lens lowered to an addressable loupe group
    // …and it actually MAGNIFIES + clips + wires the filters (not just a no-op group that kept its id):
    expect(svg).toMatch(/matrix\(2\.4 0 0 2\.4/) // magnify M=2.4 applied about center
    expect(svg).toContain('clip-path=') // the disc clip that bounds the loupe
    expect(svg).toContain('radialGradient') // the meniscus + vignette glass
    expect(svg).toContain('feGaussianBlur') // the DoF Def materialized
    expect(svg).toContain('url(#dof)') // the background layer wired to the DoF filter
    expect(svg).toContain('url(#ca)') // the focal subject wired to the CA filter
  })
})
