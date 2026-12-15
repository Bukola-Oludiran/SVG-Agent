import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { M, L, Q, C, Z } from '../src/illustration/art'
import { inkOutline } from '../src/illustration/brush'
import { editContour, editPath } from '../src/illustration/contour'
import { bindContour } from '../src/illustration/paint-layer'
import { buildDesign } from '../src/illustration/design'
import { prepareIllustration } from '../src/illustration/timeline'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument, documentToXml } from '../src/ir/xml'

const ink = { type: 'ink', brush: 'liner', width: 0.2, cap: 'flat' } as const
const spine = [M(0, 0), L(1, 0)]
const study = `<Document size="400">
<Brushes><InkBrush id="reed" brush="liner" stops="0 .3 1" pressure="0 1 0" bias=".25" cap="flat"/></Brushes>
<Defs><ClipPath id="end"><Path><M to="0 -.4"/><L to=".8 -.4"/><L to=".8 .4"/><L to="0 .4"/><Z/></Path></ClipPath></Defs>
<Root>
<Path id="tile" morphTo="end" phase="0" fill="#ff0000"><M to="-.8 -.4"/><L to="0 -.4"/><L to="0 .4"/><L to="-.8 .4"/><Z/></Path>
<PaintLayer id="drawing" target="tile" mode="follow" translate=".1 0">
<Group translate="-.1 0"><InkStroke id="swipe" profile="reed" width=".15" bias="0" color="#ffffff"><M to="-.9 0"/><L to=".1 0"/></InkStroke></Group>
</PaintLayer></Root></Document>`
const line = {
  version: 1,
  duration: 1,
  tracks: [
    {
      target: 'tile',
      property: 'phase',
      keys: [
        { time: 0, value: 0 },
        { time: 1, value: 1 },
      ],
    },
  ],
}
const example = (file: string) => readFileSync('examples/illustration/' + file, 'utf8')
describe('brush profiles and editable contours', () => {
  it('places the pressure peak at the requested arc fraction and controls each edge', () => {
    const out = inkOutline(spine, { ...ink, pressure: [0, 1, 0], stops: [0, 0.23, 1], bias: 1 })
    const points = out.flatMap((c) => (c.op === 'Z' ? [] : [c.to]))
    expect(points.some((p) => Math.abs(p.x - 0.23) < 1e-6 && Math.abs(p.y - 0.2) < 1e-6)).toBe(true)
    expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(0)
    expect(inkOutline(spine, ink)).not.toEqual(inkOutline(spine, { ...ink, cap: 'round' }))
    for (const stops of [
      [0, 1],
      [0, 0, 1],
      [0.1, 0.3, 1],
      [0, 0.1, 0.5],
    ])
      expect(() => inkOutline(spine, { ...ink, pressure: [0, 1, 0], stops })).toThrow(/stops/)
  })
  it('round trips a named nib, layer, morph and local overrides', () => {
    const source = xmlToDocument(study)
    expect(compileToSvg(xmlToDocument(documentToXml(source))).svg).toEqual(compileToSvg(source).svg)
    const inline = study.replace('profile="reed"', 'brush="liner" stops="0 .3 1" pressure="0 1 0" cap="flat"')
    expect(compileToSvg(xmlToDocument(inline)).svg).toEqual(compileToSvg(source).svg)
    expect(() => compileToSvg(xmlToDocument(study.replace('profile="reed"', 'profile="unknown"')))).toThrow(
      /Unknown InkBrush/,
    )
  })
  it('splits cubic, quadratic and line segments without changing the original', () => {
    const src = [M(0, 0), C(0, 2, 2, 2, 2, 0)]
    expect(editContour(src, [{ op: 'split', index: 1, t: 0.5 }])).toEqual([
      M(0, 0),
      C(0, 1, 0.5, 1.5, 1, 1.5),
      C(1.5, 1.5, 2, 1, 2, 0),
    ])
    expect(src).toHaveLength(2)
    expect(editContour([M(0, 0), Q(1, 2, 2, 0)], [{ op: 'split', index: 1, t: 0.5 }])).toEqual([
      M(0, 0),
      Q(0.5, 1, 1, 1),
      Q(1.5, 1, 2, 0),
    ])
    expect(editContour(spine, [{ op: 'split', index: 1, t: 0.3 }])).toEqual([M(0, 0), L(0.3, 0), L(1, 0)])
  })
  it('moves neighboring handles and supports aligned or mirrored tangents', () => {
    const src = [M(0, 0), C(0, 1, 1, 1, 2, 1), C(4, 1, 4, 0, 5, 0)]
    const moved = editContour(src, [{ op: 'move', index: 1, to: [2, 2] }])
    expect(moved).toEqual([M(0, 0), C(0, 1, 1, 2, 2, 2), C(4, 2, 4, 0, 5, 0)])
    for (const link of ['aligned', 'mirror'] as const) {
      expect(editContour(moved, [{ op: 'handle', index: 1, handle: 'c2', to: [2, 1], link }])[2]).toEqual(
        C(2, link === 'mirror' ? 3 : 4, 4, 0, 5, 0),
      )
    }
    expect(() =>
      editContour(src, [{ op: 'handle', index: 1, handle: 'c1', to: [0, 0], link: 'mirror' }]),
    ).toThrow(/adjacent/)
  })
  it('edits authored strokes without baking their pressure', () => {
    const doc = xmlToDocument(study)
    const result = editPath(doc, 'swipe', [{ op: 'move', index: 0, to: [-0.7, 0.1] }])
    expect(documentToXml(result)).toContain('profile="reed"')
    expect(compileToSvg(result).svg).not.toEqual(compileToSvg(doc).svg)
    expect(() => editPath(doc, 'missing', [{ op: 'move', index: 0, to: [0, 0] }])).toThrow(/unique/)
  })
})
describe('paint registration', () => {
  it('reproduces affine changes at vertices, on edges and inside', () => {
    const a = [M(0, 0), L(1, 0), L(1, 1), L(0, 1), Z]
    const { map } = bindContour(a, [M(3, 1), L(5, 1), L(6, 4), L(4, 4), Z])
    for (const [x, y] of [
      [0, 0],
      [0.3, 0],
      [0.3, 0.8],
      [1, 1],
    ] as const) {
      const p = map({ x, y })
      expect(p.x).toBeCloseTo(3 + 2 * x + y, 9)
      expect(p.y).toBeCloseTo(1 + 3 * y, 9)
    }
  })
  it('clips the mark in local coordinates, follows the path and supports random seeks', () => {
    const source = xmlToDocument(study),
      before = documentToXml(source)
    const { seek } = prepareIllustration(source, line)
    const svg = compileToSvg(seek(1)).svg
    const font = { loadSystemFonts: false }
    const pixels = new Resvg(svg, { font }).render().pixels
    const pixel = (x: number) => Array.from(pixels.slice(4 * (200 * 400 + x), 4 * (200 * 400 + x + 1)))
    expect(pixel(240)).toEqual([255, 255, 255, 255])
    expect(pixel(190)[3]).toBe(0)
    expect(pixel(370)[3]).toBe(0)
    expect(compileToSvg(seek(0.5)).svg).not.toBe(svg)
    expect(compileToSvg(seek(1)).svg).toBe(svg)
    expect(documentToXml(source)).toBe(before)
    const fixed = prepareIllustration(xmlToDocument(study.replace('mode="follow"', 'mode="clip"')), line)
    expect(
      new Resvg(compileToSvg(fixed.seek(1)).svg, { font }).render().pixels[4 * (200 * 400 + 240) + 1],
    ).toBe(0)
  })
  it('rejects incompatible contours, references, geometry and out-of-range phases', () => {
    for (const [from, to] of [
      ['target="tile"', 'target="gone"'],
      ['<L to=".8 .4"/>', ''],
      ['morphTo="end"', 'morphTo="missing"'],
      ['<Group translate', '<Circle center="0 0" r=".2"/><Group translate'],
    ] as const) {
      expect(() => buildDesign(xmlToDocument(study.replace(from, to)))).toThrow()
    }
    expect(() =>
      prepareIllustration(xmlToDocument(study), {
        ...line,
        tracks: [{ target: 'tile', property: 'phase', keys: [{ time: 0, value: 2 }] }],
      }),
    ).toThrow()
  })
  it('keeps all fourteen authored marks on the simulated hair lock', () => {
    const { seek } = prepareIllustration(
      xmlToDocument(example('bound-ink.xml')),
      JSON.parse(example('bound-ink.json')),
    )
    function marks(t: number) {
      const { doc } = buildDesign(seek(t))
      const g = doc.root.children.find((s) => s.id === 'reflections')
      if (g?.kind !== 'group') throw Error('Missing paint layer')
      expect(g.clip).toBe('reflections-boundary')
      expect(g.children).toHaveLength(14)
      return g.children
    }
    const a = marks(0),
      b = marks(0.5)
    for (const [i, item] of a.entries()) expect(item).not.toEqual(b[i])
    expect(marks(0)).toEqual(a)
  })
})

it('splits matching segments in both poses while preserving the rendered geometry', () => {
  const source = xmlToDocument(study)
  const revised = editPath(source, 'tile', [{ op: 'split', index: 1, t: 0.25 }])
  const a = prepareIllustration(source, line),
    b = prepareIllustration(revised, line)
  for (const t of [0, 0.5, 1]) {
    const pixels = (doc: typeof source) =>
      new Resvg(compileToSvg(doc).svg, { font: { loadSystemFonts: false } }).render().asPng()
    expect(pixels(a.seek(t)).equals(pixels(b.seek(t)))).toBe(true)
  }
})
it('compiles all four fins and returns to the same frame after an edit', () => {
  const scene = editPath(
    xmlToDocument(example('lantern.xml')),
    'veil',
    JSON.parse(example('lantern-edit.json')),
  )
  const { seek } = prepareIllustration(
    xmlToDocument(documentToXml(scene)),
    JSON.parse(example('lantern.json')),
  )
  const start = compileToSvg(seek(0))
  expect(start.warnings).toHaveLength(0)
  expect(compileToSvg(seek(2)).svg).not.toEqual(start.svg)
  expect(compileToSvg(seek(4)).svg).toEqual(start.svg)
})
