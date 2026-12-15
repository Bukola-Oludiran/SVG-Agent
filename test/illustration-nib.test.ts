import { it, expect, describe } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { M, L, C } from '../src/illustration/art'
import { inkOutline, pressureCurve, type InkRecipe } from '../src/illustration/brush'
import { prepareIllustration } from '../src/illustration/timeline'
import { buildDesign } from '../src/illustration/design'
import { brushSheet } from '../src/tools/brush-sheet'
import type { PathCmd } from '../src/ir/types'

const read = (file: string) => readFileSync('examples/illustration/' + file, 'utf8')
const stroke = [M(0, 0), L(1, 0)]
const nib = [-0.1, -0.5, 0.1, -0.5, 0.1, 0.5, -0.1, 0.5]
const ink: InkRecipe = { type: 'ink', brush: 'liner', width: 0.2, nib }
const study = read('phase-6/gestures.xml')
const gust = read('phase-6/gust.xml')
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const points = (path: PathCmd[]) => path.flatMap((c) => (c.op === 'Z' ? [] : [c.to]))
const height = (path: PathCmd[]) =>
  Math.max(...points(path).map((p) => p.y)) - Math.min(...points(path).map((p) => p.y))

describe('vector nib sweep', () => {
  it('sweeps the entire convex tip and honors pivot and orientation', () => {
    const out = inkOutline(stroke, { ...ink, pivot: [0, -0.5] })
    expect(height(out)).toBeCloseTo(0.2)
    expect(Math.min(...points(out).map((p) => p.y))).toBeCloseTo(0)
    expect(Math.min(...points(out).map((p) => p.x))).toBeCloseTo(-0.02)
    expect(Math.max(...points(out).map((p) => p.x))).toBeCloseTo(1.02)
    expect(height(inkOutline(stroke, { ...ink, angle: 90 }))).toBeCloseTo(0.04)
    const vertical = [M(0, 0), L(0, 1)]
    expect(height(inkOutline(vertical, { ...ink, orientation: 'fixed' }))).toBeCloseTo(1.2)
    expect(height(inkOutline(vertical, { ...ink, orientation: 'tangent' }))).toBeCloseTo(1.04)
  })
  it('retains an exact pressure knot between regular spacing samples', () => {
    const r: InkRecipe = {
      ...ink,
      spacing: 4,
      pressure: [0, 1, 0],
      stops: [0, 0.271, 1],
      nib: [-0.1, 0, 0, -0.5, 0.1, 0, 0, 0.5],
    }
    expect(pressureCurve(r).at(0.271)).toBe(1)
    const ps = points(inkOutline(stroke, r))
    expect(ps.some((p) => Math.abs(p.x - 0.271) < 1e-6 && Math.abs(p.y - 0.1) < 1e-6)).toBe(true)
    expect(ps.some((p) => p.x === 0 && p.y === 0)).toBe(true)
    expect(ps.some((p) => p.x === 1 && p.y === 0)).toBe(true)
  })
  it('keeps an uninterrupted turn closed with no interior holes', () => {
    const turn = [
      M(-0.8, -0.1),
      C(-0.3, 0.45, 0.45, 0.36, 0.38, 0.14),
      C(0.35, 0.02, -0.18, -0.02, -0.1, -0.18),
    ]
    const path = inkOutline(turn, { ...ink, orientation: 'tangent', spacing: 3 })
    expect(path.filter((c) => c.op === 'M')).toHaveLength(1)
    expect(path.at(-1)).toEqual({ op: 'Z' })
    expect(path.length).toBeGreaterThan(20)
    expect(points(path).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
  })
  it('uses dry intervals and independent seeded variation per stroke', () => {
    const r = { ...ink, spacing: 1, dry: 0.6, angleJitter: 5, sizeJitter: 0.15, seed: 38 }
    const a = inkOutline(stroke, r, 'gloss')
    expect(a.filter((c) => c.op === 'M')).toHaveLength(5)
    expect(inkOutline(stroke, r, 'gloss')).toEqual(a)
    expect(inkOutline(stroke, r, 'edge')).not.toEqual(a)
    expect(inkOutline(stroke, { ...r, seed: 39 }, 'gloss')).not.toEqual(a)
  })
  it('rejects malformed, clockwise, concave, repeated, collinear and star polygons', () => {
    for (const shape of [
      [0, 0, 1, 0, 1],
      [0, 0, 1, 0, NaN, 1],
      [0, 0, 1, 0, Infinity, 1],
      [0, 0, 0, 1, 1, 0],
      [0, 0, 1, 0, 0.2, 0.2, 0, 1],
      [...nib, -0.1, -0.5],
      [0, 0, 0.2, 0, 1, 0],
      [0, 1, -0.6, -0.8, 1, 0.3, -1, 0.3, 0.6, -0.8],
      Array(50).fill(0.2),
    ])
      expect(() => inkOutline(stroke, { ...ink, nib: shape })).toThrow(/nib/i)
    expect(() => inkOutline(stroke, { ...ink, nib: undefined, dry: 0.15 })).toThrow(/require a nib/)
    expect(() => inkOutline(stroke, { ...ink, cap: 'round' })).toThrow(/cap/)
  })
  it('bounds impression counts per stroke and across the drawing before union', () => {
    expect(() => inkOutline(stroke, { ...ink, spacing: 0.01, width: 0.00001 }, 'tiny')).toThrow(
      /limit exceeded on tiny/,
    )
    const budget = { remaining: 9 }
    inkOutline(stroke, { ...ink, spacing: 1 }, 'first', budget)
    expect(budget.remaining).toBe(3)
    expect(() => inkOutline(stroke, { ...ink, spacing: 1 }, 'next', budget)).toThrow(/limit exceeded on next/)
    expect(budget.remaining).toBe(3)
  })
})

describe('editable brush studies', () => {
  it('round trips all profiles and the individual sheet cells', () => {
    const doc = xmlToDocument(study)
    expect(xmlToDocument(documentToXml(doc)).brushes).toEqual(doc.brushes)
    const rows = brushSheet(study)
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row.cells).toHaveLength(4)
      expect(new Set(row.cells.map((c) => c.sha256)).size).toBe(4)
      for (const c of row.cells) {
        expect(c.svg).toEqual(compileToSvg(xmlToDocument(c.xml)).svg)
        expect(c.paths).toBe(1)
        expect(c.sha256).toBe(sha(c.svg))
      }
    }
    expect(rows[2]!.cells[1]!.contours).toBe(1)
    expect(rows[1]!.cells[3]!.contours).toBeGreaterThan(10)
  })
  it('uses the same nib with an inline stroke and rejects unusable sheets', () => {
    const xml =
      '<Document size="400"><Root><InkStroke id="mark" width=".08" nib="-.1 -.5 .1 -.5 .1 .5 -.1 .5" pivot="0 .2" orientation="fixed" spacing=".3" sizeJitter=".2" angleJitter="8"><M to="0 0"/><L to=".8 0"/></InkStroke></Root></Document>'
    const doc = xmlToDocument(xml)
    expect(xmlToDocument(documentToXml(doc))).toEqual(doc)
    expect(() => brushSheet(xml)).toThrow(/profiles/)
    expect(() => brushSheet(study.replace('id="wave"', 'id="turn"'))).toThrow(/unique/)
    expect(() => brushSheet(study.replace('id="turn"', 'id="turn" translate=".2 0"'))).toThrow(/plain/)
  })
  it('preserves M72 artwork byte for byte', () => {
    const expected = {
      lantern: 'e3622e693535024782b651681b6c02ac89d3242436fb8d2169e53fed0eb20887',
      'bound-ink': '9d631beddf034df75f0d9d3d716b6530abc44c68e52490f4c4a4ce8c3b18273b',
    }
    for (const [file, hash] of Object.entries(expected))
      expect(sha(compileToSvg(xmlToDocument(read(file + '.xml'))).svg)).toBe(hash)
  })
  it('keeps the seeded texture fixed when unrelated marks change and when seeking', () => {
    const motion = JSON.parse(read('bound-ink.json'))
    const movie = prepareIllustration(xmlToDocument(gust), motion)
    const amended = prepareIllustration(
      xmlToDocument(
        gust.replace(
          '<Root>',
          '<Root><InkStroke id="extra" profile="canvas" width=".1"><M to="-.2 -.5"/><L to=".4 -.4"/></InkStroke>',
        ),
      ),
      motion,
    )
    const layer = (source: typeof movie, time: number) =>
      buildDesign(source.seek(time)).doc.root.children.find((s) => s.id === 'reflections')
    const pose = layer(movie, 0.5)
    expect(layer(movie, 0)).not.toEqual(pose)
    expect(layer(amended, 0.5)).toEqual(pose)
    const frames = [0, 0.375, 0.5, 1.375, 2.95]
    const render = (t: number) => sha(compileToSvg(movie.seek(t)).svg)
    const forward = frames.map(render)
    expect([...frames].reverse().map(render)).toEqual([...forward].reverse())
    expect(layer(movie, 0.5)).toEqual(pose)
  })
})

it('reopens the compass with editable textile and metal strokes', () => {
  const source = xmlToDocument(read('phase-6/northlight.xml'))
  const { svg, warnings } = compileToSvg(source)
  expect(warnings).toEqual([])
  expect(compileToSvg(xmlToDocument(documentToXml(source))).svg).toBe(svg)
  for (const profile of ['silk', 'canvas', 'brass']) {
    expect(
      source.root.children.some(
        (s) => s.kind === 'path' && s.brush?.type === 'ink' && s.brush.profile === profile,
      ),
    ).toBe(true)
  }
})
