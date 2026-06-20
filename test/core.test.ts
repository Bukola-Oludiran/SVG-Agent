import { describe, expect, it } from 'vitest'
import {
  IDENT,
  apply,
  invert,
  mul,
  rotate,
  scale,
  translate,
} from '../src/coords/mat'
import { toPixel, toPixelLen, npMatrix, ring } from '../src/coords/space'
import { resolve, symmetryInstances, compileToSvg } from '../src/compile/resolve'
import type { Document, Shape } from '../src/ir/types'
import type { SvgEl } from '../src/compile/svg'

const approx = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps

describe('mat', () => {
  it('mul applies B then A', () => {
    const m = mul(translate(1, 0), scale(2, 2)) // scale first, then translate
    const p = apply(m, { x: 1, y: 1 })
    expect(p).toEqual({ x: 3, y: 2 }) // (1,1)*2=(2,2) +(1,0)=(3,2)
  })
  it('invert round-trips', () => {
    const m = mul(translate(3, -2), mul(rotate(37), scale(1.5, 0.8)))
    const mi = invert(m)
    const p = { x: 0.4, y: -0.7 }
    const q = apply(m, p)
    const back = apply(mi, q)
    expect(approx(back.x, p.x, 1e-9)).toBe(true)
    expect(approx(back.y, p.y, 1e-9)).toBe(true)
  })
})

describe('coordinate space', () => {
  const S = 512
  it('center maps to viewBox center', () => {
    expect(toPixel({ x: 0, y: 0 }, S)).toEqual({ x: 256, y: 256 })
  })
  it('y-up: top-left normalized (-1,1) -> pixel (0,0)', () => {
    const p = toPixel({ x: -1, y: 1 }, S)
    expect(approx(p.x, 0)).toBe(true)
    expect(approx(p.y, 0)).toBe(true)
  })
  it('y-up: bottom-right normalized (1,-1) -> pixel (512,512)', () => {
    const p = toPixel({ x: 1, y: -1 }, S)
    expect(approx(p.x, S)).toBe(true)
    expect(approx(p.y, S)).toBe(true)
  })
  it('unit length -> size/2 px', () => {
    expect(toPixelLen(1, S)).toBe(256)
  })
})

describe('symmetry exactness', () => {
  it('mirror vertical = exact reflection (x -> -x)', () => {
    const mats = symmetryInstances({ op: 'mirror', axis: 'vertical' }, true)
    expect(mats.length).toBe(2)
    expect(mats[0]).toEqual(IDENT)
    // A point at (0.5, 0.2) must map to (-0.5, 0.2).
    const reflected = apply(mats[1]!, { x: 0.5, y: 0.2 })
    expect(approx(reflected.x, -0.5)).toBe(true)
    expect(approx(reflected.y, 0.2)).toBe(true)
  })

  it('radial count=6 = exact 60° steps', () => {
    const mats = symmetryInstances({ op: 'radial', count: 6 }, true)
    expect(mats.length).toBe(6)
    // The point (1,0) under each instance lands on the unit circle at k*60°.
    for (let k = 0; k < 6; k++) {
      const p = apply(mats[k]!, { x: 1, y: 0 })
      const expected = ring(1, 60 * k)
      expect(approx(p.x, expected.x, 1e-9)).toBe(true)
      expect(approx(p.y, expected.y, 1e-9)).toBe(true)
    }
  })

  it('radial around a pivot rotates about that pivot', () => {
    const mats = symmetryInstances({ op: 'radial', count: 4, around: { x: 0.5, y: 0 } }, true)
    // The pivot itself is fixed by every instance.
    for (const m of mats) {
      const p = apply(m, { x: 0.5, y: 0 })
      expect(approx(p.x, 0.5, 1e-9)).toBe(true)
      expect(approx(p.y, 0, 1e-9)).toBe(true)
    }
  })

  it('repeat translates by k*step', () => {
    const mats = symmetryInstances({ op: 'repeat', count: 3, step: { x: 0.2, y: 0 } }, true)
    expect(apply(mats[2]!, { x: 0, y: 0 })).toEqual({ x: 0.4, y: 0 })
  })

  it('array is centered on the origin', () => {
    const mats = symmetryInstances({ op: 'array', rows: 1, cols: 2, step: { x: 0.4, y: 0 } }, true)
    const xs = mats.map((m) => apply(m, { x: 0, y: 0 }).x).sort((a, b) => a - b)
    expect(approx(xs[0]!, -0.2)).toBe(true)
    expect(approx(xs[1]!, 0.2)).toBe(true)
  })
})

// ---- resolve / compile wiring -------------------------------------------

function find(el: SvgEl, pred: (e: SvgEl) => boolean): SvgEl | undefined {
  if (pred(el)) return el
  for (const c of el.children ?? []) {
    const f = find(c, pred)
    if (f) return f
  }
  return undefined
}
function findAll(el: SvgEl, pred: (e: SvgEl) => boolean, acc: SvgEl[] = []): SvgEl[] {
  if (pred(el)) acc.push(el)
  for (const c of el.children ?? []) findAll(c, pred, acc)
  return acc
}

const doc = (root: Shape[]): Document => ({
  size: 512,
  root: { kind: 'group', children: root },
})

describe('resolve wiring', () => {
  it('outer group carries the single npMatrix conversion', () => {
    const r = resolve(doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 }]))
    const outer = r.body[0]!
    expect(outer.tag).toBe('g')
    const expected = `matrix(${npMatrix(512).map((n) => Math.round(n * 1e4) / 1e4).join(' ')})`
    expect(outer.attrs.transform).toBe(expected)
  })

  it('mirror node emits original + one reflected instance with scale(-1,1)', () => {
    const r = resolve(
      doc([
        {
          kind: 'symmetry',
          symmetry: { op: 'mirror', axis: 'vertical' },
          child: { kind: 'circle', center: { x: 0.4, y: 0.2 }, r: 0.1 },
        },
      ]),
    )
    const circles = findAll(r.body[0]!, (e) => e.tag === 'circle')
    expect(circles.length).toBe(2)
    const mirrored = find(r.body[0]!, (e) => e.tag === 'g' && e.attrs.transform === 'matrix(-1 0 0 1 0 0)')
    expect(mirrored).toBeTruthy()
  })

  it('radial count=6 emits 6 instances of the child', () => {
    const r = resolve(
      doc([
        {
          kind: 'symmetry',
          symmetry: { op: 'radial', count: 6 },
          child: { kind: 'rect', center: { x: 0, y: 0.6 }, width: 0.1, height: 0.3 },
        },
      ]),
    )
    expect(findAll(r.body[0]!, (e) => e.tag === 'rect').length).toBe(6)
  })

  it('centerOn moves node A onto B via an exact translate', () => {
    const r = resolve({
      size: 512,
      root: {
        kind: 'group',
        children: [
          { kind: 'circle', id: 'a', center: { x: 0.5, y: 0 }, r: 0.1 },
          { kind: 'circle', id: 'b', center: { x: -0.3, y: 0.2 }, r: 0.1 },
        ],
      },
      constraints: [{ kind: 'centerOn', a: 'a', b: 'b' }],
    })
    const a = find(r.body[0]!, (e) => e.attrs.id === 'a')!
    // delta = b(-0.3,0.2) - a(0.5,0) = (-0.8, 0.2)
    expect(a.attrs.transform).toBe('matrix(1 0 0 1 -0.8 0.2)')
  })

  it('text gets a y-counterflip transform and keeps its content', () => {
    const r = resolve(doc([{ kind: 'text', at: { x: 0, y: 0 }, content: 'AB', fontSize: 0.2 }]))
    const t = find(r.body[0]!, (e) => e.tag === 'text')!
    expect(t.text).toBe('AB')
    expect(String(t.attrs.transform)).toContain('matrix(1 0 0 -1 0 0)')
  })
})

describe('compileToSvg', () => {
  it('produces well-formed SVG with viewBox, no warnings for a clean doc', () => {
    const { svg, warnings } = compileToSvg(
      doc([
        { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'hex', value: '#0af' } } },
        {
          kind: 'symmetry',
          symmetry: { op: 'radial', count: 5 },
          child: { kind: 'circle', center: { x: 0, y: 0.4 }, r: 0.08, paint: { fill: { kind: 'hex', value: '#fff' } } },
        },
      ]),
    )
    expect(warnings).toEqual([])
    expect(svg).toContain('<svg')
    expect(svg).toContain('viewBox="0 0 512 512"')
    expect(svg).toContain('<circle')
    // balanced tags (crude well-formedness): equal count of < and >
    const opens = (svg.match(/</g) ?? []).length
    const closes = (svg.match(/>/g) ?? []).length
    expect(opens).toBe(closes)
  })

  it('resolves hsl colors to hex for rasterizer compatibility', () => {
    const { svg } = compileToSvg(
      doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: { kind: 'hsl', h: 120, s: 100, l: 50 } } }]),
    )
    expect(svg).toContain('#00ff00')
  })

  it('warns on unknown palette ref', () => {
    const { warnings } = compileToSvg(
      doc([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: { kind: 'ref', ref: 'missing' } } }]),
    )
    expect(warnings.some((w) => w.includes('missing'))).toBe(true)
  })
})
