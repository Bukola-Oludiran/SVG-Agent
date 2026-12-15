import { it, expect } from 'vitest'
import {
  bindSurface,
  gridMesh,
  resolveSurface,
  surfacePaint,
  surfacePoint,
} from '../src/illustration/surface-mesh'
import { M, L, Z } from '../src/illustration/art'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { buildDesign } from '../src/illustration/design'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'

const grid = () => gridMesh((t, u) => [t * 2, u], 2, 1)
const stripe = [M(0, -0.25), L(1.7, -0.25), L(1.7, 0.25), L(0, 0.25), Z]
it('splits paint on each rest patch and gives adjacent edges identical posed coordinates', () => {
  const mesh = grid(),
    paint = bindSurface(mesh, stripe)
  expect(paint.fragments).toHaveLength(4)
  mesh.positions[2] = [1.23, -0.68]
  const pose = resolveSurface(mesh, 8)
  const seam = paint.fragments
    .flatMap((f) => f.weights.map((w) => surfacePoint(pose, f.patch, w).point))
    .filter((p) => p[0] > 1.08 && p[0] < 1.2)
  expect(seam).toHaveLength(4)
  expect(new Set(seam.map((p) => p.join()))).toHaveLength(2)
  expect(pose.issues).toEqual([])
  const shapes = surfacePaint(pose, paint)
  expect(shapes).toEqual(surfacePaint(pose, JSON.parse(JSON.stringify(paint))))
  for (const key of ['rest', 'uv'] as const) {
    const changed = structuredClone(mesh)
    changed[key][0]![0] += 0.02
    expect(() => surfacePaint(resolveSurface(changed, 8), paint)).toThrow(/Rebind/)
  }
  mesh.faces.reverse()
  expect(() => surfacePaint(resolveSurface(mesh, 8), paint)).toThrow(/Rebind/)
})
it('clips an actual overlap, resolves either depth order and restores visible material', () => {
  const mesh = grid(),
    paint = bindSurface(mesh, [M(0.6, -0.25), L(0.8, -0.25), L(0.8, 0.25), L(0.6, 0.25), Z])
  const initial = surfacePaint(resolveSurface(mesh, 0), paint)
  const folded = structuredClone(mesh)
  folded.positions[4] = [0.5, -1]
  folded.positions[5] = [0.5, 1]
  const issue = resolveSurface(folded, 2)
  expect(issue.issues).toContainEqual(expect.objectContaining({ frame: 2, kind: 'ambiguous' }))
  expect(issue.issues).toContainEqual({ frame: 2, kind: 'inverted', patch: 'r1c0a' })
  expect(surfacePaint(issue, paint)).toEqual([])
  expect(surfacePaint(resolveSurface(folded, 2, { front: 'end' }), paint)).toEqual([])
  expect(surfacePaint(resolveSurface(folded, 2, { front: 'start' }), paint)).toEqual(initial)
  const revealed = resolveSurface(folded, 2, { hidden: ['r1c0a', 'r1c0b'] })
  expect(surfacePaint(revealed, paint)).toEqual(initial)
  expect(surfacePaint(resolveSurface(mesh, 0), paint)).toEqual(initial)
  const partial = surfacePaint(
    resolveSurface(folded, 2, { front: 'end' }),
    bindSurface(mesh, [M(0.1, 0), L(0.8, 0), L(0.8, 0.4), L(0.1, 0.4), Z]),
  )
  expect(partial.length).toBeGreaterThan(0)
  for (const c of partial) if ('to' in c) expect(c.to.x).toBeLessThanOrEqual(0.500001)
})
it('rejects broken rest data and suppresses collapsed or invalid patches', () => {
  const mesh = grid()
  expect(() => resolveSurface(mesh, 2, { order: ['ghost'] })).toThrow(/Unknown/)
  mesh.positions[2] = mesh.positions[0]!
  const pose = resolveSurface(mesh, 42)
  expect(pose.issues).toContainEqual({ frame: 42, kind: 'collapsed', patch: 'r0c0a' })
  expect(pose.faces.get('r0c0a')?.visible).toEqual([])
  mesh.positions[0] = [Infinity, 0]
  expect(() => resolveSurface(mesh, 0)).toThrow(/Invalid/)
  mesh.rest[2] = mesh.rest[0]!
  expect(() => bindSurface(mesh, stripe)).toThrow(/Collapsed/)
})
it('binds expanded MoonXML brush outlines once and keeps pigment independent of lighting', () => {
  const sample = (tick: number, key = 1) =>
    xmlToDocument(
      '<Document size="400"><Root><Garment id="cape" key="' +
        key +
        ' .1 .5" cloth="drape" radii=".2 .2" wind="8 0" tick="' +
        tick +
        '"/><PaintLayer id="art" mode="surface" target="cape" front="end"><InkStroke id="trim" color="#24ff42" width=".05" brush="liner"><M to="0 .6"/><L to="0 -.6"/></InkStroke></PaintLayer></Root></Document>',
    )
  const pose = sample(105),
    svg = compileToSvg(pose).svg
  const trim = (s: string) => inspectSvg(s).byId.get('trim')!.getAttribute('d')
  expect(trim(svg)).not.toEqual(trim(compileToSvg(sample(0)).svg))
  expect(trim(svg)).toEqual(trim(compileToSvg(sample(105, -1)).svg))
  expect(compileToSvg(xmlToDocument(documentToXml(pose))).svg).toEqual(svg)
  expect(buildDesign(pose).controls.art).toEqual(buildDesign(sample(0)).controls.art)
  expect(compileToSvg(pose).svg).toEqual(svg)
})

it('keeps patch priority local and matches material coordinates under a mirrored, scaled pose', () => {
  const mesh = grid()
  const mark = bindSurface(mesh, [M(0, -1), L(0.5, 1), L(0, 1), Z], 'uv')
  const posed = structuredClone(mesh)
  posed.positions = mesh.positions.map(([x, y]) => [8 - 3 * x, 0.4 * y + 0.2])
  const scene = resolveSurface(posed, 10)
  const rendered = surfacePaint(scene, mark)
  expect(rendered).toContainEqual(M(8, 0.6))
  expect(rendered).toContainEqual(L(5, 0.6))
  expect(scene.issues.filter((x) => x.kind === 'inverted')).toHaveLength(4)
  const pose = grid()
  pose.positions[4] = [0, -1]
  pose.positions[5] = [0, 1]
  const near = resolveSurface(pose, 17, { order: ['r0c0a', 'r0c0b'] })
  expect(near.issues.filter((x) => x.kind === 'ambiguous')).toHaveLength(0)
  expect(surfacePaint(near, mark).length).toBeGreaterThan(0)
})
