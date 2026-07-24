import { describe, expect, it } from 'vitest'
import { optimize, optimizeToSourceBudget } from '../src/finalize/optimize'
import { makeVariations } from '../src/finalize/variations'
import { applyPatch } from '../src/ir/patch'
import { rasterize } from '../src/raster/rasterize'
import { withGuides } from '../src/raster/overlay'
import { compileToSvg } from '../src/compile/resolve'
import type { Document, Shape } from '../src/ir/types'

const sample: Document = {
  size: 512,
  background: { kind: 'hex', value: '#ffffff' },
  root: {
    kind: 'group',
    children: [
      { kind: 'circle', id: 'disc', center: { x: 0, y: 0 }, r: 0.6, paint: { fill: { kind: 'hex', value: '#0b5cff' } } },
      { kind: 'text', at: { x: 0, y: -0.8 }, content: 'LUNAR', fontSize: 0.18, paint: { fill: { kind: 'hex', value: '#111111' } } },
    ],
  },
}

function findKind(shape: Shape, kind: string, acc: Shape[] = []): Shape[] {
  if (shape.kind === kind) acc.push(shape)
  if (shape.kind === 'group') shape.children.forEach((c) => findKind(c, kind, acc))
  if (shape.kind === 'symmetry') findKind(shape.child, kind, acc)
  return acc
}

describe('optimize', () => {
  it('returns valid, no-larger SVG that keeps the viewBox', () => {
    const { svg } = compileToSvg(sample)
    const out = optimize(svg)
    expect(out).toContain('<svg')
    expect(out).toContain('viewBox')
    expect(out.length).toBeLessThanOrEqual(svg.length)
  })

  it('prunes only unreferenced ids when a governed source budget requires it', () => {
    const source = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><clipPath id="keep-name"><circle cx="32" cy="32" r="24"/></clipPath></defs><g clip-path="url(#keep-name)"><circle id="unused-edit-id" cx="32" cy="32" r="32" fill="#f40"/></g></svg>'
    const editable = optimize(source)
    const budgeted = optimizeToSourceBudget(source, Buffer.byteLength(editable) - 1)

    expect(budgeted).toContain('id="keep-name"')
    expect(budgeted).toContain('url(#keep-name)')
    expect(budgeted).not.toContain('unused-edit-id')
    expect(rasterize(budgeted, { width: 64 })).toEqual(rasterize(editable, { width: 64 }))
  })
})

describe('variations', () => {
  it('produces light/dark/mono/favicon/duotone, each compiling', () => {
    const vars = makeVariations(sample)
    expect(vars.map((v) => v.name).sort()).toEqual(['dark', 'duotone', 'favicon', 'light', 'mono'])
    for (const v of vars) expect(v.svg).toContain('<svg')
  })
  it('favicon strips text', () => {
    const fav = makeVariations(sample).find((v) => v.name === 'favicon')!
    expect(findKind(fav.doc.root, 'text').length).toBe(0)
    expect(findKind(fav.doc.root, 'circle').length).toBe(1)
  })
  it('dark variation sets a dark background', () => {
    const dark = makeVariations(sample).find((v) => v.name === 'dark')!
    expect(dark.doc.background).toEqual({ kind: 'hex', value: '#0b0b0e' })
  })
  // Fix 1 back-compat: mid-tone saturated inks (luma < 45 but OKLCH-lightness > 45)
  // must STILL lift to near-white on the dark canvas. Using an OKLCH perceptual
  // metric for darken() would read these above the 45 threshold and they'd vanish.
  it('dark variation lifts mid-tone inks so they stay visible on dark canvas', () => {
    const inks = ['#2563eb', '#dc2626', '#16a34a', '#7c3aed']
    const doc: Document = {
      size: 512,
      background: { kind: 'hex', value: '#ffffff' },
      root: {
        kind: 'group',
        children: inks.map((value, i) => ({
          kind: 'circle' as const,
          id: `c${i}`,
          center: { x: 0, y: 0 },
          r: 0.6 - i * 0.1,
          paint: { fill: { kind: 'hex' as const, value } },
        })),
      },
    }
    const dark = makeVariations(doc).find((v) => v.name === 'dark')!
    const fills = findKind(dark.doc.root, 'circle').map((s) => (s as { paint?: { fill?: { value?: string } } }).paint?.fill?.value)
    // Every mid-tone ink lifted to the near-white replacement; none survived as itself.
    for (const ink of inks) expect(fills).not.toContain(ink)
    expect(fills.every((f) => f === '#f4f4f5')).toBe(true)
  })
  // Fix 8: mono/dark variations must remap color-bearing NON-stop defs too
  // (bevel light/dark + drop/inner-shadow color), not just gradient stops.
  it('mono variation remaps bevel + shadow def colors, not just stops', () => {
    const doc: Document = {
      size: 256,
      background: { kind: 'hex', value: '#ffffff' },
      defs: [
        { kind: 'bevel', id: 'bv', lightColor: { kind: 'hex', value: '#ffffff' }, darkColor: { kind: 'hex', value: '#202020' } },
        { kind: 'dropShadow', id: 'sh', dx: 0.01, dy: 0.01, blur: 0.01, color: { kind: 'hex', value: '#123456' } },
      ],
      root: { kind: 'group', children: [{ kind: 'circle', id: 'd', center: { x: 0, y: 0 }, r: 0.5, paint: { fill: { kind: 'hex', value: '#abcdef' } } }] },
    }
    const mono = makeVariations(doc).find((v) => v.name === 'mono')!
    const bevel = mono.doc.defs!.find((d) => d.kind === 'bevel') as { lightColor?: { value?: string }; darkColor?: { value?: string } }
    const shadow = mono.doc.defs!.find((d) => d.kind === 'dropShadow') as { color?: { value?: string } }
    // mono replaces every non-'none' color with the single ink (#111111).
    expect(bevel.lightColor?.value).toBe('#111111')
    expect(bevel.darkColor?.value).toBe('#111111')
    expect(shadow.color?.value).toBe('#111111')
  })
})

describe('patch', () => {
  it('restyle + setAttr + addSymmetry apply and are countable', () => {
    const res = applyPatch(sample, [
      { op: 'restyle', id: 'disc', paint: { fill: { kind: 'hex', value: '#ff3333' } } },
      { op: 'setAttr', id: 'disc', path: ['center', 'x'], value: 0.2 },
      { op: 'addSymmetry', id: 'disc', symmetry: { op: 'mirror', axis: 'vertical' } },
    ])
    expect(res.applied).toBe(3)
    expect(res.errors).toEqual([])
    // disc is now wrapped in a symmetry node
    expect(findKind(res.doc.root, 'symmetry').length).toBe(1)
    const disc = findKind(res.doc.root, 'circle')[0]!
    expect(disc.paint?.fill).toEqual({ kind: 'hex', value: '#ff3333' })
    expect((disc as Extract<Shape, { kind: 'circle' }>).center.x).toBe(0.2)
  })
  it('reports errors for unknown ids without throwing', () => {
    const res = applyPatch(sample, [{ op: 'remove', id: 'nope' }])
    expect(res.applied).toBe(0)
    expect(res.errors.length).toBe(1)
  })
  it('blocks prototype-pollution paths', () => {
    const res = applyPatch(sample, [{ op: 'setAttr', id: 'disc', path: ['__proto__', 'polluted'], value: 1 }])
    expect(res.errors.length).toBe(1)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})

describe('rasterize', () => {
  it('renders SVG to a real PNG of the requested size', () => {
    const { svg } = compileToSvg(sample)
    const png = rasterize(svg, { width: 256 })
    // PNG magic number
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
    // IHDR width is bytes 16..20 (big-endian)
    const w = (png[16]! << 24) | (png[17]! << 16) | (png[18]! << 8) | png[19]!
    expect(w).toBe(256)
    expect(png.length).toBeGreaterThan(100)
  })
})

describe('overlay', () => {
  it('adds a guide group to the SVG', () => {
    const { svg } = compileToSvg(sample)
    const guided = withGuides(svg, 512)
    expect(guided).toContain('#ff00aa') // guide color
    expect(guided.length).toBeGreaterThan(svg.length)
    expect(guided.trimEnd().endsWith('</svg>')).toBe(true)
  })
  it('guided SVG still rasterizes', () => {
    const { svg } = compileToSvg(sample)
    const png = rasterize(withGuides(svg, 512), { width: 128 })
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })
})
