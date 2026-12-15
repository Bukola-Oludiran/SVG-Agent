import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { Resvg } from '@resvg/resvg-js'
import { embroidery, scenery, path, type Study } from '../examples/illustration/phase-6/northwind'
import { bindSurface, resolveSurface, surfacePaint, surfacePoint } from '../src/illustration/surface-mesh'
import { simulateCloth } from '../src/illustration/cloth'
import { garment } from '../src/illustration/garment'
import { frame, surfaceMap, surface } from '../src/illustration/surface'
import { bindContour } from '../src/illustration/paint-layer'
import { M, L, Z, type Point } from '../src/illustration/art'
import type { PathCmd } from '../src/ir/types'
import { mulberry32 } from '../src/compile/prng'

const root = process.argv[2] ?? 'northwind'
mkdirSync(root)
const write = (name: string, value: unknown) =>
  writeFileSync(join(root, name + '.json'), JSON.stringify(value))
const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex')
const n = (x: number) => Math.round(x * 10000) / 10000
const d = (cs: PathCmd[]) => cs.map((c) => ('to' in c ? c.op + n(c.to.x) + ' ' + n(c.to.y) : 'Z')).join('')
const polygon = (pts: Point[]) => [M(...pts[0]!), ...pts.slice(1).map((p) => L(...p)), Z]
const contour = (p: Point[]) =>
  polygon([...p.filter((_, i) => i % 5 === 0), ...p.filter((_, i) => i % 5 === 4).reverse()])
const frames = Array.from({ length: 96 }, (_, i) => i)
const random = mulberry32(78)
const shuffle = frames.slice()
for (let i = 95; i > 0; i--) {
  const j = Math.floor(random() * (i + 1))
  ;[shuffle[i], shuffle[j]] = [shuffle[j]!, shuffle[i]!]
}
function study(name: Study) {
  const sleeve = name === 'sleeve'
  const length = sleeve ? 1360 : 1470
  const pixels = length / 1.6
  const screen = ([x, y]: Point): Point => [
    (sleeve ? -96 : 307) + (x + 0.8) * pixels,
    (sleeve ? 552 : 465) - y * pixels,
  ]
  const spec = surface.parse({
    type: 'Surface',
    axis: [-0.8, 0, 0.8, 0],
    radii: sleeve ? [0.455, 0.414, 0.367, 0.344, 0.265] : [0.323, 0.31, 0.269, 0.194, 0.105, 0.014],
    offsets: sleeve ? [0, 0.032, 0.011, 0] : [0, 0.07, -0.026, 0.024],
  })
  const map = surfaceMap(spec, frame(spec))
  const recipe = garment.parse({
    type: 'Garment',
    cloth: sleeve ? 'sleeve' : 'drape',
    radii: spec.radii,
    wind: [0, sleeve ? 10 : 2.4],
    gravity: [0, 0],
    gust: [0.2, 2.95],
    stiffness: 0.38,
    damping: 5,
  })
  const rest = simulateCloth(map, recipe).controls.mesh
  const reference = rest.rest
  rest.rest = reference.map(screen)
  rest.positions = rest.rest
  const marks = embroidery(name).map((mark) => ({ ...mark, binding: bindSurface(rest, mark.commands, 'uv') }))
  write(name + '-rest', { spec, recipe, mesh: rest, marks })
  const samples = [
    ['seam', 3, 0.35],
    ['under', 0, 0.34],
  ].flatMap(([id, col, fraction]) => {
    const stripe = marks.find((m) => m.id === id)!
    return Array.from({ length: 11 }, (_, index) => {
      const i = index + 1,
        patch = 'r' + i + 'c' + col + 'b'
      const weights = stripe.binding.fragments
        .find((f) => f.patch === patch)!
        .weights.find((w) => Math.abs(w[2] - Number(fraction)) < 1e-8 && w[1] < 1e-8)!
      assert(weights)
      return { i, patch, weights, col: Number(col), fraction: Number(fraction) }
    })
  })
  function draw(k: number, compare = false) {
    const time = k / 24,
      phase = (Math.PI * time) / 2
    const pulse = Math.sin(phase / 2) ** 2
    const push = pulse * (0.74 + 0.26 * Math.cos(phase * 2 + 0.5))
    const sim = simulateCloth(map, { ...recipe, tick: k * 5 })
    const mesh = sim.controls.mesh
    mesh.rest = rest.rest
    // Art-directed projected tuck on top of the constrained planar wind.
    // Ends stay attached. The layer nearer the wrist covers the returning lip.
    mesh.positions = mesh.positions.map(([x, y], i): Point => {
      const [t, u] = mesh.uv[i]!,
        [rx, ry] = reference[i]!
      const row = Math.floor(i / 5),
        wave = Math.sin(phase * 2 - 7 * t + u * 0.34)
      const tuck = ([0.25, 0.84, 1.52, -1.32, -0.69, -0.2][row - 4] ?? 0) * push * (1 + 0.145 * u)
      const bend = sleeve ? Math.sin(Math.PI * t) : t
      return screen([
        rx + (x - rx) * pulse + (tuck * 1.6) / 12,
        ry + (y - ry) * pulse + bend * pulse * (sleeve ? 0.068 : 0.16) * wave + 0.018 * tuck * u,
      ])
    })
    const pose = resolveSurface(mesh, k, { front: 'end' })
    assert(!pose.issues.some((i) => i.kind === 'ambiguous' || i.kind === 'collapsed'))
    const { bg, fg } = scenery(name, time)
    const header =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">'
    const cage = compare ? bindContour(contour(rest.rest), contour(mesh.positions)) : undefined
    let ink = '',
      old = '',
      border = '',
      silhouette = '',
      seam: Point[] = []
    for (const mark of marks) {
      const current = surfacePaint(pose, mark.binding)
      const line = d(current)
      if (mark.id === 'seam' || mark.id === 'under')
        seam.push(...current.flatMap((c) => ('to' in c ? [[n(c.to.x), n(c.to.y)] as Point] : [])))
      if (mark.id === 'ground') silhouette = line
      if (mark.id === 'ground') border = path(d(contour(mesh.positions)), 'none', '#10172e', 16)
      if (line) ink += path(line, mark.color)
      if (cage && mark.id !== 'ground') {
        const ring = mark.ring.map(([t, u]): Point => {
          const [x, y] = screen(map.point(t, u)),
            p = cage.map({ x, y })
          return [p.x, p.y]
        })
        old += path(d(polygon(ring)), mark.color)
      }
    }
    let light = '',
      diagnostic = ''
    for (const f of pose.faces.values()) {
      const row = Number(f.id.slice(1, f.id.indexOf('c')))
      const value = ([-0.05, 0.045, -0.46, -0.26, 0.02][row - 4] ?? 0) * push
      const region = f.visible.map((p) => d(polygon(p))).join('')
      if (region && value)
        light +=
          '<g opacity="' +
          n(Math.abs(value)) +
          '">' +
          path(region, value > 0 ? '#fff3b3' : '#0b102d') +
          '</g>'
      if (compare) {
        const status = pose.issues.filter((i) => i.patch === f.id).map((i) => i.kind)
        const stroke = status.includes('covered')
          ? '#ff4066'
          : status.includes('partial')
            ? '#feab37'
            : f.ratio < 0
              ? '#ea83ff'
              : '#81ffee'
        diagnostic += path(d(polygon(f.polygon)), 'none', stroke, 2)
      }
    }
    const drift: number[] = [],
      hidden: string[] = []
    for (const { i, patch, weights, col, fraction } of samples) {
      const { visible, point } = surfacePoint(pose, patch, weights)
      if (!visible) {
        hidden.push(patch)
        continue
      }
      // Independently intersect the two UV stripes with this row of simulation nodes.
      const a = mesh.positions[i * 5 + col]!,
        b = mesh.positions[i * 5 + col + 1]!
      const expected: Point = [a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1])]
      const dist = (p: Point) => Math.hypot(p[0] - expected[0], p[1] - expected[1])
      drift.push(Math.max(dist(point), Math.min(...seam.map(dist))))
    }
    const error = Math.max(...drift)
    assert(drift.length > 0 && error <= 1, name + ' frame ' + k + ' drift ' + error)
    const cx = n(mesh.positions[37]![0])
    const a = mesh.positions[35]!,
      b = mesh.positions[39]!
    const slope = (b[0] - a[0]) / (b[1] - a[1])
    const beam = n((sleeve ? 550 : 980) + 360 * Math.sin(phase - 0.9))
    const gradients =
      '<defs><linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="' +
      (beam - 480) +
      '" y1="0" x2="' +
      (beam + 250) +
      '" y2="260"><stop stop-color="#fff1ae" stop-opacity="0"/><stop offset=".56" stop-color="#fff1ae" stop-opacity=".23"/><stop offset="1" stop-color="#fff1ae" stop-opacity="0"/></linearGradient><linearGradient id="crease" gradientTransform="matrix(1 0 ' +
      n(slope) +
      ' 1 ' +
      n(-mesh.positions[37]![1] * slope) +
      ' 0)" gradientUnits="userSpaceOnUse" x1="' +
      (cx - 122) +
      '" x2="' +
      (cx + 230) +
      '"><stop stop-color="#090d29" stop-opacity="0"/><stop offset=".34" stop-color="#090d29" stop-opacity=".78"/><stop offset=".36" stop-color="#ffc776" stop-opacity=".46"/><stop offset=".41" stop-color="#090d29" stop-opacity=".5"/><stop offset="1" stop-color="#090d29" stop-opacity="0"/></linearGradient></defs>'
    light +=
      gradients +
      path(silhouette, 'url(#beam)') +
      '<g opacity="' +
      n(push) +
      '">' +
      path(silhouette, 'url(#crease)') +
      '</g>'
    const base = header + bg + border
    const end = fg + '</svg>'
    const svg = base + ink + light + end
    return {
      svg,
      old:
        base +
        path(silhouette, marks[0]!.color) +
        '<defs><clipPath id="boundary">' +
        path(silhouette, '#ffffff') +
        '</clipPath></defs><g clip-path="url(#boundary)">' +
        old +
        '</g>' +
        light +
        end,
      diagnostic: base + ink + light + diagnostic + end,
      report: {
        frame: k,
        hash: hash(svg),
        bytes: Buffer.byteLength(svg),
        drift: error,
        visible: drift.length,
        hidden,
        issues: pose.issues,
        compression: push,
      },
    }
  }
  const dir = join(root, name)
  mkdirSync(dir)
  const raster = (svg: string) => new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
  const start = performance.now()
  const reports = frames.map((k) => {
    const f = draw(k, true)
    for (const [kind, svg] of [
      ['mesh', f.svg],
      ['contour', f.old],
      ['issues', f.diagnostic],
    ] as const)
      writeFileSync(join(dir, kind + '-' + k + '.svg'), svg)
    return f.report
  })
  const peak = reports.reduce((a, b) => (a.compression > b.compression ? a : b)).frame
  const crossing = reports.filter((r) => r.hidden.length)
  console.log(name, peak, crossing.length, crossing[0]?.frame, crossing.at(-1)?.frame)
  assert(crossing.length > 0 && crossing[0]!.frame > 0 && crossing.at(-1)!.frame < 95)
  for (const order of [frames.slice().reverse(), shuffle])
    for (const k of order) assert.equal(hash(draw(k).svg), reports[k]!.hash)
  const picks = new Set([
    0,
    peak - 1,
    peak,
    peak + 1,
    crossing[0]!.frame - 1,
    crossing[0]!.frame,
    crossing.at(-1)!.frame,
    crossing.at(-1)!.frame + 1,
  ])
  for (const k of picks) {
    const f = draw(k, true)
    for (const [kind, svg] of [
      ['mesh', f.svg],
      ['contour', f.old],
      ['issues', f.diagnostic],
    ] as const)
      writeFileSync(join(dir, kind + '-' + k + '.png'), raster(svg))
  }
  const stats = {
    version: 1,
    name,
    peak,
    fps: 24,
    width: 1920,
    height: 1080,
    occlusion: [crossing[0]!.frame, crossing.at(-1)!.frame],
    maxError: Math.max(...reports.map((r) => r.drift)),
    seeks: ['forward', 'reverse', 'shuffle'],
    marks: marks.length,
    elapsedMs: performance.now() - start,
    peakKiB: process.resourceUsage().maxRSS,
  }
  write(name + '-proof', { ...stats, shuffle, reports })
  console.log(stats)
}
study('sleeve')
study('pennant')
