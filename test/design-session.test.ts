import { describe, it, expect } from 'vitest'
import { DesignSession } from '../src/agent/session'
import { compileToSvg } from '../src/compile/resolve'
import * as vec from '../src/geometry/vec'
import type { Document, Shape } from '../src/ir/types'

const ink = { kind: 'hex' as const, value: '#111' }

/** Build a fixed multi-part design — the canonical replay sequence. */
function buildDesign(s: DesignSession): void {
  s.setCanvas({ size: 512 })
  s.addPart('shell', 'spiral', { outerR: 0.35, turns: 2.5, growth: 'log' }, { stroke: ink, strokeWidth: 0.012, fill: { kind: 'none' } })
  s.addPart('snail', 'spiral', { outerR: 0.18, turns: 2, growth: 'log' }, { stroke: ink, strokeWidth: 0.008, fill: { kind: 'none' } })
  s.placeAt('snail', { x: 0.4, y: 0.1 })
  s.joinParts('bridge', 'snail', 'shell', { mode: 'perpendicular', paint: { stroke: ink, strokeWidth: 0.008 } })
}

function findGroup(doc: Document, id: string): Shape | undefined {
  for (const c of doc.root.children) if (c.id === id) return c
  return undefined
}

describe('DesignSession — deterministic core', () => {
  it('add_part mints unique ids, registers anchors, and inserts an id\'d group', () => {
    const s = new DesignSession()
    const r1 = s.addPart('a', 'spiral', { outerR: 0.3 }, { stroke: ink })
    const r2 = s.addPart('b', 'dashedRing', { r: 0.2, stroke: ink })
    expect(r1.groupId).toBe('spiral-1')
    expect(r2.groupId).toBe('dashedRing-1')
    expect(r1.anchorNames).toContain('outerEnd')
    expect(s.partIds).toEqual(['a', 'b'])
    expect(findGroup(s.document, 'spiral-1')).toBeDefined()
  })

  it('rejects a duplicate part id WITHOUT advancing history (atomic)', () => {
    const s = new DesignSession()
    s.addPart('a', 'spiral', { outerR: 0.3 }, { stroke: ink })
    const depth = s.depth
    expect(() => s.addPart('a', 'dashedRing', { r: 0.2, stroke: ink })).toThrow(/already used/)
    expect(s.depth).toBe(depth)
    expect(s.partIds).toEqual(['a'])
  })

  it('relationship ops on an unknown part throw without mutating', () => {
    const s = new DesignSession()
    s.addPart('a', 'spiral', { outerR: 0.3 }, { stroke: ink })
    const depth = s.depth
    expect(() => s.joinParts('x', 'a', 'ghost', {})).toThrow(/unknown part/)
    expect(s.depth).toBe(depth)
  })

  it('placeAt remaps the registry — a part\'s anchors track the move (the central drift fix)', () => {
    const s = new DesignSession()
    s.addPart('snail', 'spiral', { outerR: 0.2 }, { stroke: ink })
    expect(s.anchorsOf('snail').center!.point).toEqual({ x: 0, y: 0 })
    s.placeAt('snail', { x: 0.5, y: 0.3 }, { scale: 0.5 })
    expect(s.anchorsOf('snail').center!.point.x).toBeCloseTo(0.5, 6)
    expect(s.anchorsOf('snail').center!.point.y).toBeCloseTo(0.3, 6)
  })

  it('a join AFTER a move connects to the moved position, not the original', () => {
    const s = new DesignSession()
    s.addPart('snail', 'dashedRing', { r: 0.15, stroke: ink })
    s.addPart('shell', 'dashedRing', { center: { x: -0.6, y: 0 }, r: 0.2, stroke: ink })
    s.placeAt('snail', { x: 0.6, y: 0 }) // move snail far right
    const j = s.joinParts('bridge', 'snail', 'shell', { paint: { stroke: ink } })
    const grp = findGroup(s.document, j.groupId) as Extract<Shape, { kind: 'group' }>
    const conn = grp.children[0]! // the connector PathShape
    const start = conn.kind === 'path' && conn.commands[0]!.op === 'M' ? conn.commands[0]!.to : null
    expect(start).not.toBeNull()
    expect(start!.x).toBeGreaterThan(0) // connector leaves the MOVED snail (right half), not its origin
  })

  it('the perpendicular join arrives ⟂ to the neighbour edge', () => {
    const s = new DesignSession()
    s.addPart('a', 'dashedRing', { center: { x: -0.5, y: 0 }, r: 0.2, stroke: ink })
    s.addPart('b', 'dashedRing', { center: { x: 0.5, y: 0 }, r: 0.2, stroke: ink })
    const j = s.joinParts('bridge', 'a', 'b', { mode: 'perpendicular', paint: { stroke: ink } })
    const grp = findGroup(s.document, j.groupId) as Extract<Shape, { kind: 'group' }>
    const conn = grp.children[0]!
    if (conn.kind !== 'path') throw new Error('expected path')
    const last = conn.commands[conn.commands.length - 1]!
    if (last.op !== 'C') throw new Error('expected cubic')
    const arrival = vec.normalize(vec.sub(last.to, last.c2))
    // b's nearest anchor is its west cardinal → tangent (0,1); arrival must be perpendicular to it
    expect(Math.abs(vec.dot(arrival, { x: 0, y: 1 }))).toBeLessThan(1e-6)
  })

  it('undo restores the document AND the registry in lockstep', () => {
    const s = new DesignSession()
    s.addPart('a', 'spiral', { outerR: 0.3 }, { stroke: ink })
    s.addPart('b', 'spiral', { outerR: 0.2 }, { stroke: ink })
    expect(s.partIds).toEqual(['a', 'b'])
    expect(s.undo()).toBe(true)
    expect(s.partIds).toEqual(['a']) // registry rolled back with the doc
    expect(findGroup(s.document, 'spiral-2')).toBeUndefined()
    expect(() => s.joinParts('x', 'a', 'b', {})).toThrow(/unknown part/) // b is gone
  })

  it('layoutPoints registers targets; placeAt can name one', () => {
    const s = new DesignSession()
    s.addPart('mark', 'dashedRing', { r: 0.1, stroke: ink })
    s.layoutPoints('power', 'thirds')
    expect(s.targetsOf('power')!.tr!.point).toEqual({ x: 1 / 3, y: 1 / 3 })
    s.placeAt('mark', { set: 'power', key: 'tr' })
    expect(s.anchorsOf('mark').center!.point.x).toBeCloseTo(1 / 3, 6)
  })

  it('layoutPoints with an empty result throws (no useless target set)', () => {
    const s = new DesignSession()
    const depth = s.depth
    expect(() => s.layoutPoints('p', 'recede', { recede: { vanishing: { x: 0, y: 0 }, base: { x: 1, y: 0 }, count: 0 } })).toThrow(/no targets/)
    expect(s.depth).toBe(depth)
  })

  it('echo replaces the part with cumulative copies (foreground anchors preserved)', () => {
    const s = new DesignSession()
    s.addPart('wave', 'dashedRing', { r: 0.1, stroke: ink })
    s.echo('wave', { count: 3, scale: 0.7, translate: { x: 0.2, y: 0 } })
    const grp = findGroup(s.document, 'dashedRing-1') as Extract<Shape, { kind: 'group' }>
    expect(grp.children.length).toBe(3) // 3 echoed copies in the group
  })

  it('report() flags a lopsided composition', () => {
    const s = new DesignSession()
    s.addPart('a', 'dashedRing', { center: { x: 0.55, y: 0.55 }, r: 0.2, stroke: ink })
    const r = s.report()
    expect(r.balanced).toBe(false)
    expect(r.notes.some((n) => /recentre/i.test(n))).toBe(true)
  })

  it('is deterministic — the same sequence yields byte-identical SVG across two sessions', () => {
    const a = new DesignSession()
    const b = new DesignSession()
    buildDesign(a)
    buildDesign(b)
    expect(compileToSvg(a.document).svg).toBe(compileToSvg(b.document).svg)
  })
})
