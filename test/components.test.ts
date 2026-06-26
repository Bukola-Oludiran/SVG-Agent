// Components (Track A #5): reusable parametric generators harvested from TREE3 — spiral, fringe,
// sunburst, dashedCircle. Verifies they emit valid Sanji IR, exercise the new capabilities (geometry
// distribute, symmetry, dash styling), and are deterministic.

import { describe, it, expect } from 'vitest'
import { spiral, fringe, sunburst, dashedCircle } from '../src/components'
import { compileToSvg } from '../src/compile/resolve'
import { validateDocument } from '../src/ir/schema'
import type { Document, PathCmd, Shape } from '../src/ir/types'

const wrap = (shapes: Shape[]): Document => ({ size: 512, root: { kind: 'group', children: shapes } })
const dist = (p: { x: number; y: number }): number => Math.hypot(p.x, p.y)

describe('spiral', () => {
  it('archimedean spiral starts at innerR and ends at outerR', () => {
    const s = spiral({ innerR: 0.1, outerR: 0.5, turns: 2, samples: 80 })
    const first = s.commands[0]!
    const last = s.commands[s.commands.length - 1]!
    expect(first.op).toBe('M')
    if (first.op === 'M') expect(dist(first.to)).toBeCloseTo(0.1, 6)
    if (last.op === 'L') expect(dist(last.to)).toBeCloseTo(0.5, 6)
    expect(s.commands.length).toBe(81)
  })

  it('log spiral whorls widen (outer gap > inner gap)', () => {
    const s = spiral({ innerR: 0.02, outerR: 0.5, turns: 3, growth: 'log', samples: 300 })
    const r = s.commands.filter((c): c is Extract<PathCmd, { op: 'M' | 'L' }> => c.op === 'M' || c.op === 'L').map((c) => dist(c.to))
    // radius grows monotonically and accelerates (log): last step >> first step
    const firstStep = r[1]! - r[0]!
    const lastStep = r[r.length - 1]! - r[r.length - 2]!
    expect(lastStep).toBeGreaterThan(firstStep * 3)
  })

  it('is deterministic + validates as IR', () => {
    const a = spiral({ outerR: 0.4 })
    const b = spiral({ outerR: 0.4 })
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(validateDocument(wrap([a])).ok).toBe(true)
  })
})

describe('fringe', () => {
  it('emits `count` leaf blades along the spine', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } }]
    const blades = fringe(spine, { count: 6, length: 0.1, along: 'normal' })
    expect(blades.length).toBe(6)
    for (const b of blades) expect(b.kind).toBe('path')
    expect(validateDocument(wrap(blades)).ok).toBe(true)
  })

  it('along:"down" makes every blade hang to world −y', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } }]
    const blades = fringe(spine, { count: 3, length: 0.1, along: 'down', shape: 'line' })
    for (const b of blades) {
      if (b.kind === 'line') {
        expect(b.b.y).toBeCloseTo(b.a.y - 0.1, 6) // tip is 0.1 below the root
        expect(b.b.x).toBeCloseTo(b.a.x, 6)
      }
    }
  })
})

describe('sunburst', () => {
  it('is a radial-symmetry node of N rays', () => {
    const s = sunburst({ count: 12, innerR: 0.1, outerR: 0.2 })
    expect(s.kind).toBe('symmetry')
    expect(s.symmetry.op === 'radial' && s.symmetry.count).toBe(12)
    expect(s.child.kind).toBe('line')
    expect(validateDocument(wrap([s])).ok).toBe(true)
  })
})

describe('dashedCircle', () => {
  it('dotted ring emits a dash + round cap (the clean replacement for a ring of dots)', () => {
    const c = dashedCircle({ r: 0.4, stroke: { kind: 'hex', value: '#000' }, style: 'dotted' })
    expect(c.paint?.strokeLinecap).toBe('round')
    expect(c.paint?.strokeDasharray?.length).toBe(2)
    const { svg } = compileToSvg(wrap([c]))
    expect(svg).toContain('stroke-dasharray=')
    expect(svg).toContain('stroke-linecap="round"')
  })

  it('dashed ring fits the frame under fit (drives the bbox walker + dash survives the transform)', () => {
    const c = dashedCircle({ r: 0.4, stroke: { kind: 'hex', value: '#000' }, style: 'dashed' })
    const docFit: Document = { size: 512, root: { kind: 'group', children: [c] }, fit: { margin: 0 } }
    const { svg } = compileToSvg(docFit)
    expect(svg).toContain('matrix(640 0 0 -640 256 256)') // r=0.4 → fit ×2.5 → 256×2.5
    expect(svg).toContain('stroke-dasharray=')
  })
})

describe('fringe determinism', () => {
  it('is byte-identical across runs (deterministic by contract)', () => {
    const spine: PathCmd[] = [{ op: 'M', to: { x: -0.5, y: 0 } }, { op: 'L', to: { x: 0.5, y: 0 } }]
    const a = fringe(spine, { count: 8, length: 0.1, along: 'normal' })
    const b = fringe(spine, { count: 8, length: 0.1, along: 'normal' })
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
})
