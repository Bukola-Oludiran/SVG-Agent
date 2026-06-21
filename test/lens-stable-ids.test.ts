// Lens stable emitted ids (P6c) — the contract a browser-only interactive loupe relies on: an id'd
// `lens` shape emits a STABLE, addressable loupe group (`id="<lensId>"`) and deterministic def ids that
// do NOT depend on the loupe CENTER. So a browser can re-render the loupe at the pointer position and
// swap exactly that subtree by id, while the surrounding scene + every id stays put.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import type { Document, Shape } from '../src/ir/types'

const detail: Shape[] = [
  { kind: 'circle', center: { x: -0.2, y: 0.1 }, r: 0.05, paint: { fill: { kind: 'hex', value: '#e23' } } },
  { kind: 'rect', center: { x: 0.15, y: -0.1 }, width: 0.08, height: 0.08, paint: { fill: { kind: 'hex', value: '#39d' } } },
]
const loupeDoc = (center: { x: number; y: number }): Document => ({
  size: 256,
  background: { kind: 'hex', value: '#fff' },
  root: {
    kind: 'group',
    children: [...detail, { kind: 'lens', id: 'loupe', center, radius: 0.4, magnify: 2.5, children: detail }],
  },
})

/** Extract every `id="..."` token from the emitted SVG, in order. */
function ids(svg: string): string[] {
  return [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!)
}

describe('lens stable emitted ids (P6c)', () => {
  it('emits a loupe group addressable by the lens id', () => {
    const { svg } = compileToSvg(loupeDoc({ x: 0, y: 0 }))
    expect(ids(svg)).toContain('loupe') // the outer loupe group → a browser swap/query anchor
  })

  it('the id SET is identical across two different loupe centers (ids do not depend on position)', () => {
    const a = ids(compileToSvg(loupeDoc({ x: -0.3, y: 0.2 })).svg).sort()
    const b = ids(compileToSvg(loupeDoc({ x: 0.3, y: -0.2 })).svg).sort()
    expect(a).toEqual(b) // same ids → a browser can re-render at the pointer + swap #loupe cleanly
  })

  it('the GEOMETRY changes with the center even though the ids do not (a real re-render, not a no-op)', () => {
    const a = compileToSvg(loupeDoc({ x: -0.3, y: 0.2 })).svg
    const b = compileToSvg(loupeDoc({ x: 0.3, y: -0.2 })).svg
    expect(a).not.toEqual(b) // the loupe actually moved/re-magnified
  })

  it('re-rendering at the SAME center is byte-identical (deterministic → stable swap target)', () => {
    expect(compileToSvg(loupeDoc({ x: 0.1, y: -0.1 })).svg).toEqual(compileToSvg(loupeDoc({ x: 0.1, y: -0.1 })).svg)
  })
})
