// Teaching slice — the harness half of "Illustrator text as Agent + harness". S1/S2 shipped a
// capability (outlineText + case/tracking) that NO part of the agent loop knew about. These tests pin
// the teaching: (1) the guide/logo prompts actually mention the vocabulary (it can't silently regress),
// and — the load-bearing one — (2) the patterns the guide TEACHES validate + compile CLEAN, so we never
// teach a hallucinated/invalid shape, and (3) the flat weak-model schema accepts what the guide teaches.

import { describe, expect, it } from 'vitest'
import { IR_AUTHORING_GUIDE } from '../src/llm/ir_guide'
import { logoMode } from '../src/modes/logo'
import { validateDocument, DocumentFlatSchema } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'
import type { Document, Shape } from '../src/ir/types'

const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })

describe('teaching — the agent loop knows about outlineText', () => {
  it('the authoring guide teaches outlineText, the closed font set, case, and "type IS geometry"', () => {
    const g = IR_AUTHORING_GUIDE
    expect(g).toContain('outlineText')
    expect(g).toContain('type IS geometry')
    for (const font of ['grotesk', 'serif', 'mono', 'display']) expect(g).toContain(font)
    expect(g).toContain('case')
    expect(g).toContain('font-INDEPENDENT')
    expect(g).toContain('<OnPath') // type-on-a-path is taught
    // The boolean-operand rule must now STEER letters to outlineText (the old text-is-unsupported note).
    expect(g).toMatch(/letters[^.]*outlineText/i)
  })

  it('the logo COMPOSE prompt prefers OutlineText for wordmarks; the CRITIC knows the draft font is substituted', () => {
    expect(logoMode.composeSystem).toContain('OutlineText')
    expect(logoMode.criticSystem.toLowerCase()).toContain('wordmark')
    expect(logoMode.criticSystem).toMatch(/substituted|font-independent|not\s+reliable/i)
  })

  it("the critic's listed allowed-ops are EXACTLY the real PatchOps (never the non-existent GoldenRatio op)", () => {
    // The critic emits PatchOps; GoldenRatio is a compose-time DOCUMENT constraint, not an emittable
    // edit — listing it as an allowed op would make the critic's tool-call fail validation.
    const allowed = logoMode.criticSystem.match(/allowed ops \(([^)]*)\)/)?.[1] ?? ''
    for (const realOp of ['restyle', 'setAttr', 'setTransform', 'remove', 'addSymmetry', 'addBoolean', 'addOffset']) {
      expect(allowed).toContain(realOp)
    }
    expect(allowed).not.toContain('GoldenRatio')
  })
})

describe('teaching — every pattern the guide teaches actually validates + compiles CLEAN', () => {
  // The three WORDMARK examples from the guide, authored as IR. If the guide taught invalid syntax,
  // these fail loudly here instead of at the model's first attempt.
  const wordmark: Shape = { kind: 'outlineText', at: { x: 0, y: 0 }, content: 'akili', font: 'grotesk', fontSize: 0.16, case: 'upper', anchor: 'middle', paint: { fill: { kind: 'hex', value: '#101014' } } }
  const extrudedMonogram: Shape = { kind: 'extrude', depth: 0.1, paint: { fill: { kind: 'hex', value: '#5b6bff' } }, child: { kind: 'outlineText', at: { x: 0, y: 0 }, content: 'GO', font: 'display', fontSize: 0.4, anchor: 'middle' } }
  const knockedOutBadge: Shape = {
    kind: 'boolean', op: 'subtract', paint: { fill: { kind: 'hex', value: '#101014' }, fillRule: 'evenodd' },
    children: [
      { kind: 'rect', center: { x: 0, y: 0 }, width: 0.9, height: 0.42, rx: 0.06 },
      { kind: 'outlineText', at: { x: 0, y: 0 }, content: 'CO', font: 'grotesk', fontSize: 0.3, anchor: 'middle' },
    ],
  }

  // The guide's TYPE-ON-A-PATH example, authored as IR (proves the taught <OnPath> shape is real).
  const onPathWordmark: Shape = { kind: 'outlineText', at: { x: 0, y: 0 }, content: 'EST 2024', font: 'grotesk', fontSize: 0.08, anchor: 'middle', paint: { fill: { kind: 'hex', value: '#101014' } }, onPath: { commands: [{ op: 'M', to: { x: -0.4, y: 0 } }, { op: 'C', c1: { x: -0.2, y: 0.3 }, c2: { x: 0.2, y: 0.3 }, to: { x: 0.4, y: 0 } }] } }

  for (const [name, shape] of [['plain wordmark (case upper)', wordmark], ['extruded monogram', extrudedMonogram], ['letters knocked out of a badge', knockedOutBadge], ['type on a path', onPathWordmark]] as [string, Shape][]) {
    it(`taught pattern "${name}" validates AND compiles with zero warnings`, () => {
      const doc = docOf(shape)
      expect(validateDocument(doc).ok).toBe(true)
      const { svg, warnings } = compileToSvg(doc)
      expect(warnings).toEqual([])
      expect(svg).toContain('<path')
      expect(svg).not.toContain('NaN')
    })
  }
})

describe('teaching — the flat weak-model schema accepts an outlineText wordmark with case', () => {
  it('a flat doc using the taught outlineText+case validates against DocumentFlatSchema', () => {
    const flat: Document = {
      size: 512,
      root: { kind: 'group', children: [
        { kind: 'outlineText', at: { x: 0, y: -0.6 }, content: 'lunar', font: 'serif', fontSize: 0.18, case: 'title', tracking: 0.01, anchor: 'middle', paint: { fill: { kind: 'hex', value: '#10203a' } } },
        { kind: 'circle', center: { x: 0, y: 0.2 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#10203a' } } },
      ] },
    }
    expect(DocumentFlatSchema.safeParse(flat).success).toBe(true)
  })
})
