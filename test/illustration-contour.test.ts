import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { M, L, C, Q, Z } from '../src/illustration/art'
import {
  editDrawing,
  contourIndex,
  editContour,
  editPath,
  type ContourEdit,
} from '../src/illustration/contour'
import { contourReview } from '../src/tools/contour-review'
import { compileToSvg } from '../src/compile/resolve'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { sampleAt } from '../src/geometry/path'
import { dist } from '../src/geometry/vec'
import type { PathCmd, Document } from '../src/ir/types'

const source = (commands: PathCmd[]): Document => ({
  size: 1000,
  root: { kind: 'group', children: [{ id: 'wave', kind: 'path', commands }] },
})
const path = (doc: Document) => contourIndex(doc)[0]!.segments.map(({ index, id, ...c }) => c)
const line = [M(0, 0), L(0.5, 0), L(1, 0)]
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const box = [M(-1, -1), L(1, -1), L(1, 1), L(-1, 1), Z]
const pose = `<Document size="500"><Defs><ClipPath id="end"><Path id="other"><M to="-.9 -.3"/><L to=".6 -.5"/><L to=".8 .5"/><L to="-.7 .5"/><Z/></Path></ClipPath></Defs><Root><Path id="wave" morphTo="end" phase=".5" fill="#333333"><M to="-.9 -.5"/><L to=".7 -.5"/><L to=".7 .5"/><L to="-.9 .5"/><Z/></Path></Root></Document>`
describe('editable contours', () => {
  it('uses the same anchor after a split and XML reopen', () => {
    const first = editDrawing(source(line), [
      { target: 'wave', edit: { op: 'split', segment: 's1', t: 0.25 } },
    ])
    expect(first.reports[0]!.mapping).toEqual({ s0: ['s0'], s1: ['n1', 's1'], s2: ['s2'] })
    const reopened = xmlToDocument(documentToXml(first.doc))
    const next = editDrawing(reopened, [
      { target: 'wave', edit: { op: 'move', segment: 's2', to: [0.9, 0.1] } },
    ])
    expect(path(next.doc)).toEqual([M(0, 0), L(0.125, 0), L(0.5, 0), L(0.9, 0.1)])
    expect(path(reopened)).toEqual([M(0, 0), L(0.125, 0), L(0.5, 0), L(1, 0)])
  })
  it('trims a cubic at the exact parameter on either side and records removed IDs', () => {
    const a = source([M(0, 0), C(0, 2, 2, 2, 2, 0), L(3, 0)])
    const before = editDrawing(a, [
      { target: 'wave', edit: { op: 'trim', segment: 's1', keep: 'before', t: 0.5 } },
    ])
    expect(path(before.doc)).toEqual([M(0, 0), C(0, 1, 0.5, 1.5, 1, 1.5)])
    expect(before.reports[0]!.mapping.s2).toEqual([])
    const after = editPath(a, 'wave', [{ op: 'trim', index: 1, keep: 'after', t: 0.5 }])
    expect(path(after)).toEqual([M(1, 1.5), C(1.5, 1.5, 2, 1, 2, 0), L(3, 0)])
  })
  it('extends on endpoint tangents and joins adjacent open contours under a gap limit', () => {
    const open = [M(0, 0), Q(0.5, 0, 0.5, 1)]
    expect(
      editContour(open, [
        { op: 'extend', index: 1, distance: 0.5 },
        { op: 'extend', index: 0, distance: 0.2 },
      ]),
    ).toEqual([M(-0.2, 0), L(0, 0), Q(0.5, 0, 0.5, 1), L(0.5, 1.5)])
    const a = [...line, M(1, 0), L(2, 1)]
    const joined = editDrawing(source(a), [{ target: 'wave', edit: { op: 'join', index: 2, maxGap: 0.01 } }])
    expect(path(joined.doc)).toEqual([...line, L(2, 1)])
    expect(joined.reports[0]!.mapping.s2).toEqual(joined.reports[0]!.mapping.s3)
    expect(() =>
      editContour([...line, M(1.1, 0), L(2, 1)], [{ op: 'join', index: 2, maxGap: 0.01 }]),
    ).toThrow(/maxGap/)
    expect(() => editContour(box, [{ op: 'extend', index: 0, distance: 1 }])).toThrow(/open/)
  })
  it('smooths both sides of a closed seam and keeps that seam welded after a move', () => {
    const result = editContour(box, [
      { op: 'smooth', index: 0 },
      { op: 'move', index: 0, to: [-0.9, -0.8] },
    ])
    expect(result[1]?.op).toBe('C')
    expect(result[4]).toMatchObject({ op: 'C', to: { x: -0.9, y: -0.8 } })
    expect(result.at(-1)).toEqual(Z)
    const a = result[1]!,
      b = result[4]!
    if (a.op === 'C' && b.op === 'C') {
      expect(a.c1.x + b.c2.x).toBeCloseTo(-1.8)
      expect(a.c1.y + b.c2.y).toBeCloseTo(-1.6)
    }
  })
  it('keeps corners, pins, subpath order and holes', () => {
    const hole = [M(-0.2, -0.2), L(-0.2, 0.2), L(0.2, 0.2), L(0.2, -0.2), Z]
    const contour = [M(-1, -1), L(-0.6, -1), L(0, -1), ...box.slice(1), ...hole]
    expect(editContour(contour, [{ op: 'simplify', index: 0, tolerance: 0.01, pins: [2] }])).toEqual([
      M(-1, -1),
      L(0, -1),
      ...box.slice(1),
      ...hole,
    ])
    expect(() =>
      editContour(contour, [
        { op: 'sculpt', index: 7, center: [0, 0], delta: [3, 0], radius: 100, tolerance: 0.001 },
      ]),
    ).toThrow(/hole|crossing/)
  })
  it('measures the simplified edge independently at 1200 pixels and under reflection', () => {
    const commands = [
      M(-0.8, 0),
      ...Array.from({ length: 40 }, (_, i) =>
        L(-0.8 + 0.04 * (i + 1), 0.00022 * Math.sin(((i + 1) * Math.PI) / 4)),
      ),
    ]
    const doc = source(commands)
    doc.root.transform = { scale: { x: -1.2, y: 2 } }
    const result = editDrawing(doc, [
      { target: 'wave', edit: { op: 'simplify', segment: 's0', tolerance: 0.0008 } },
    ])
    const next = path(result.doc)
    expect(next.length).toBe(2)
    const err = Math.max(
      ...Array.from(
        { length: 257 },
        (_, i) => dist(sampleAt(commands, i / 256)!, sampleAt(next, i / 256)!) * 1200,
      ),
    )
    expect(err).toBeLessThan(0.5)
    expect(result.reports[0]!.deviation * 600).toBeLessThan(0.5)
    expect(result.reports[0]!.mapping.s2).toEqual(['s40'])
  })
  it('refits an interior push on a long straight segment without moving pinned anchors', () => {
    const a = [M(-1, 0), L(0, 0), L(1, 0)]
    const result = editDrawing(source(a), [
      {
        target: 'wave',
        edit: {
          op: 'sculpt',
          segment: 's0',
          center: [0.1, 0],
          radius: 0.45,
          delta: [0, 0.3],
          pins: ['s1'],
          tolerance: 0.0004,
        },
      },
    ])
    const out = path(result.doc)
    expect(out[0]).toEqual(a[0])
    expect(out.some((c) => c.op === 'C' && c.to.x === 0 && c.to.y === 0)).toBe(true)
    expect(out.some((c) => c.op === 'C' && c.to.y > 0.2)).toBe(true)
    expect(out.at(-1)).toMatchObject({ to: { x: 1, y: 0 } })
    expect(result.reports[0]!.deviation).toBeLessThanOrEqual(0.0004)
    expect(path(xmlToDocument(documentToXml(result.doc)))).toEqual(out)
  })
  it('sculpts the implicit closing edge and leaves the paired pose geometrically unchanged', () => {
    const doc = xmlToDocument(pose)
    const next = editPath(doc, 'wave', [
      { op: 'sculpt', index: 0, center: [-0.9, 0], radius: 0.36, delta: [0.12, 0], tolerance: 0.0002 },
    ])
    expect(compileToSvg(next).warnings).toEqual([])
    const [a, b] = contourIndex(next)
    expect(a!.segments.map((s) => s.op)).toEqual(b!.segments.map((s) => s.op))
    expect(a!.segments.length).toBeGreaterThan(6)
    const end = next.defs![0]!
    if (end.kind !== 'clipPath' || end.shape.kind !== 'path') throw Error('Missing pose')
    const c = end.shape.commands
    expect(c.at(-2)).toMatchObject({ to: { x: -0.9, y: -0.3 } })
    for (const v of c.slice(4, -1))
      if (v.op === 'C') expect((v.to.x + 0.7) * 0.8 - (v.to.y - 0.5) * 0.2).toBeCloseTo(0, 9)
  })
  it('rejects ambiguous poses, stale references and insufficient tolerances without partial changes', () => {
    const doc = xmlToDocument(
      pose.replace('</Root>', '<Path id="two" morphTo="end"><M to="0 0"/><L to="1 0"/></Path></Root>'),
    )
    const original = structuredClone(doc)
    expect(() => editPath(doc, 'wave', [{ op: 'split', index: 1, t: 0.35 }])).toThrow(/separate/)
    expect(() =>
      editDrawing(doc, [
        { target: 'wave', edit: { op: 'move', segment: 's2', to: [0.8, 0.4] } },
        { target: 'wave', edit: { op: 'move', segment: 'removed', to: [0, 0] } },
      ]),
    ).toThrow(/Missing segment/)
    expect(() => editContour(line, [{ op: 'simplify', index: 0 } as ContourEdit])).toThrow()
    expect(() =>
      editContour(line, [
        { op: 'sculpt', index: 0, radius: 0.3, center: [0, 0], delta: [0.12, 0], tolerance: 0 },
      ]),
    ).toThrow()
    expect(doc).toEqual(original)
  })
})
describe('contour review and recovery', () => {
  it('protects the expected source revision for both forward and undo steps', () => {
    const plan = {
      version: 1,
      revision: digest(pose),
      changes: [{ target: 'wave', edit: { op: 'split', index: 1, t: 0.37 } }],
    }
    const next = contourReview(pose, plan)
    // Only the two halves of s1 changed. The next lines retain their geometry and IDs.
    expect(next.candidate.guides.match(/<path [^>]*stroke="#ff5344"/g)).toHaveLength(2)
    expect(next.candidate.guides.match(/<path [^>]*stroke="#158de2"/g)).toHaveLength(2)
    expect(() => contourReview(pose + ' ', plan)).toThrow(/Stale/)
    expect(() => contourReview(pose, next.snapshot, 500, true)).toThrow(/Stale/)
    expect(() => contourReview(next.nextXml, { ...next.snapshot, original: 'other' }, 500, true)).toThrow(
      /Damaged/,
    )
    expect(contourReview(next.nextXml, next.snapshot, 500, true).nextXml).toBe(pose)
  })
  it('renders Kestrel with the collar hidden and exposes changed handles', () => {
    const dir = 'examples/illustration/phase-6/kestrel.'
    const v = contourReview(
      readFileSync(dir + 'xml', 'utf8'),
      JSON.parse(readFileSync(dir + 'json', 'utf8')),
      1200,
    )
    expect(v.report.warnings).toEqual([])
    expect(v.candidate.guides).toContain('#ff5344')
    expect(v.candidate.hidden).toContain('display="none"')
    expect(v.candidate.silhouette).not.toBe(v.original.silhouette)
    expect(Math.max(...v.report.reports.map((e) => e.deviationPx))).toBeLessThan(0.5)
    expect(compileToSvg(xmlToDocument(v.nextXml)).svg).toBe(v.candidate.svg)
  })
})
