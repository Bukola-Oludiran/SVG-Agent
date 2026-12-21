import { handPressure } from './hand-lines'
import { InkPass } from './spotting'
import { printedPieces } from './transfer'
import { selectedGuides } from './guides'
import { boundaries } from './boundaries'
import { group, path, color } from '../illustration/art'
import type { Document, Shape, PathCmd } from '../ir/types'
import { type V, type P, mix, det } from './space'
import { type Board, type Layer, pageTrail } from './board'
import { Visibility, positiveHalf, substantial } from './visibility'
import { palette, toneBands, oriented, commands, castPoint, blend, makeStroke } from './media'

function above(ps: V[], floor: number) {
  const kept: V[] = []
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i]!,
      b = ps[(i + 1) % ps.length]!
    if (a[1] >= floor) kept.push(a)
    if ((a[1] - floor) * (b[1] - floor) < 0) kept.push(mix(a, b, (floor - a[1]) / (b[1] - a[1])))
  }
  return kept
}
/** Return normal Sanji groups and paths. No SVG literals, image slots, scripts
 * or duplicate ids. Retain semantic subject and pass ids. */
export function renderBoard(board: Board, prefix = '',proof?:import('./line-weight').PenProof,observe?:import('./spotting').LightProof) {
  const { cam, options: o, report } = board,
    p = palette(o)
  const pen = o.spot && board.want('ink') ? new InkPass(o.spot,o,p,cam,proof) : undefined
  pen?.prepare(board,observe)
  const values = !pen && board.want('values')
  const marks = selectedGuides(board).filter(m=>!pen || (m.layer!=='values'&&(m.layer!=='ink'||pen.strokes)))
  // Normalize only the copy used for clipping. Browsers can differ by the
  // last bit of a trigonometric function. A depth tie at a shared edge must
  // not change the ordering of vector fragments. Keep measurements intact.
  const snapped = (v: number) => Math.round(v * 1e10) / 1e10
  const verticesByPoint = new Map<import('./space').Pixel, import('./space').Pixel>()
  const snap = (pt: import('./space').Pixel) => {
    const seen = verticesByPoint.get(pt)
    if (seen) return seen
    const q = { ...pt, p: [snapped(pt.p[0]), snapped(pt.p[1])] as P, q: snapped(pt.q) }
    verticesByPoint.set(pt, q)
    return q
  }
  const faces = board.faces.flatMap((f) => {
    const tri = f.tri.map(snap) as typeof f.tri
    const a = tri[0].p,
      b = tri[1].p,
      c = tri[2].p
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (Math.abs(area) < 1e-13) return []
    const lo: P = [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1])]
    const hi: P = [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1])]
    // Apply the same grid to surface paint and its supporting triangle.
    // Otherwise two engines can disagree on a sliver along a shared edge.
    const prints = f.prints?.map((ink) => ({
      ...ink,
      polys: ink.polys.map((q) => q.map(([x, y]): P => [snapped(x), snapped(y)])),
    }))
    return [{ ...f, tri, area, lo, hi, prints }]
  })
  const vis = new Visibility(faces)
  for (const m of board.meters) m.px2 = 0
  for(const m of board.areaMeters.values()){m.px2=0;m.lo=[1,1];m.hi=[-1,-1]}
  const { counts } = report
  const ids = new Set(Object.keys(report.controls).map((k) => prefix + k))
  function unique(id: string) {
    let result = id,
      index = 1
    while (ids.has(result)) result = id + '-' + ++index
    ids.add(result)
    return result
  }
  const items = new Map<string, Map<Layer, Shape[]>>()
  for (const id of Object.keys(report.controls)) items.set(id, new Map())
  const add = (owner: string, layer: Layer, s: Shape) => {
    const item = items.get(owner)!
    if (!item.has(layer)) item.set(layer, [])
    item.get(layer)!.push(s)
    if (++counts.paths > 20000) throw Error('Too many drawing paths. Split the view into separate subjects.')
  }
  counts.faces = faces.length
  counts.strokes = marks.length
  const shadows: PathCmd[] = [],
    floor = o.light.floor
  if (
    pen || values ||
    (board.want('ink') && faces.some((f) => f.inkFill || f.prints?.some((print) => print.inkFill)))
  ) {
    const patches = new Map<string, { owner: string; paint: string; parts: P[][]; order: number }>()
    let size = 0
    for (const f of faces) {
      if (!pen && !values && !f.inkFill && !f.prints?.some((print) => print.inkFill)) continue
      const vs = pen ? [] : f.tri.map((v) => cam.atDepth(v.p, v.depth))
      if (values && floor !== undefined && o.light.mode !== 'flat') {
        const floorPoints = above(vs, floor).map((q) => castPoint(q, o.light.direction, floor))
        if (floorPoints.length >= 3 && floorPoints.every((q) => cam.ortho || cam.depth(q) > cam.lens.near))
          shadows.push(...commands(oriented(floorPoints.map(cam.plot)), true))
      }
      const polygons = vis.patches(f)
      if (!polygons.length) continue
      const meter=board.areaMeters.get(f.id)
      if(meter)for(const q of polygons){
        meter.px2+=Math.abs(q.reduce((sum,t,i)=>sum+det([0,0],t,q[(i+1)%q.length]!),0))*o.size**2/8
        for(const [x,y] of q){
          meter.lo=[Math.min(x,meter.lo[0]),Math.min(y,meter.lo[1])]
          meter.hi=[Math.max(x,meter.hi[0]),Math.max(y,meter.hi[1])]
        }
      }
      pen?.capture(polygons)
      const put = (face: typeof f, regions: P[][], order = 0) => {
        if (!regions.length || (!pen && !values && !face.inkFill)) return
        for (const region of pen ? pen.bands(face,regions,!!order) : !values
          ? [{ paint: face.inkFill!, polys: regions }]
          : toneBands(face, o, p, vs, cam.toEye, regions, positiveHalf)) {
          const {paint,polys}=region
          const priority='priority' in region&&typeof region.priority==='number'?region.priority:order
          // Adjacent skins of a single subject share their flat paint. Merge
          // them before antialiasing so an uninked joint cannot show paper.
          const key =
            (order ? face.id + '-print' : pen ? face.owner + '-spot' : o.light.mode === 'flat' ? face.owner + '-flat' : face.id) +
            '-' +
            paint.slice(1)
          if (!patches.has(key)) patches.set(key, { owner: f.owner, paint, parts: [], order:priority })
          const slot = patches.get(key)!
          for (const poly of polys) {
            if (!substantial(poly)) continue
            if ((size += poly.length) > 850000)
              throw Error('Too many value edges. Reduce the surface resolution.')
            slot.parts.push(poly)
          }
        }
      }
      put(f, polygons)
      for (const ink of f.prints ?? []) {
        if (!pen && !values && !ink.inkFill) continue
        const pieces = printedPieces(ink, polygons)
        if (ink.meter) {
          for (const q of pieces)
            ink.meter.px2 +=
              (Math.abs(q.reduce((sum, t, i) => sum + det([0, 0], t, q[(i + 1) % q.length]!), 0)) *
                o.size ** 2) /
              8
        }
        put({ ...f, id: ink.id, paint: ink.color, inkFill: ink.inkFill }, pieces, ink.order)
      }
    }
    for (const [id, { parts, owner, paint }] of [...patches].sort((a, b) => a[1].order - b[1].order)) {
      // A very narrow same-color rim hides antialias seams between adjacent faces.
      const contour = boundaries(parts).flatMap((loop) => commands(loop, true))
      if (contour.length)
        add(owner, values ? 'values' : 'ink', {
          ...path(unique(prefix + id), contour, paint, paint, pen ? .00061 : 0.00146),
          meshBand: true,
        })
    }
  }
  if (board.want('ink') && (!pen || pen.strokes)) {
    const hits = new Map<string, { owner: string; parts: P[][] }>()
    for (const f of faces)
      if (f.contact) {
        for (const segment of vis.contacts(f, cam.ortho)) {
          const trails = vis.stroke(segment, 0.0002, cam.ortho)
          if (trails.length) {
            if (!hits.has(f.id)) hits.set(f.id, { owner: f.owner, parts: [] })
            hits.get(f.id)!.parts.push(...trails)
          }
        }
      }
    for (const [id, { owner, parts }] of hits) {
      const cmds = parts.flatMap((run) => commands(run))
      add(owner, 'ink', {
        ...path(unique(prefix + id + '-contact'), cmds, 'none', p.ink, 0.003 * o.weight * p.size),
        meshBand: true,
      })
    }
  }
  let vertices = 0
  for (const m of marks) {
    if (
      m.page?.some(([x, y]) => !Number.isFinite(x + y)) ||
      m.space?.some(({ p: [x, y] }) => !Number.isFinite(x + y))
    )
      throw Error('Non-finite drawing input')
    const local = pen?.rule.handLines==='scale'?handPressure(board,m):1
    if(local===0)continue
    const inside = m.inside && { ...m.inside, trails: [] as P[][] }
    const runs = m.space
      ? vis.stroke(inside ? m.space.map(snap) : m.space, m.bias, cam.ortho, m.ignore, inside)
      : m.fill
        ? [m.page!]
        : pageTrail(m.page!)
    if (!runs.length && !inside?.trails.length) {
      if (m.space) counts.hidden++
      continue
    }
    if ((m.page ?? m.space!.map((q) => q.p)).some(([x, y]) => Math.abs(x) > 1 || Math.abs(y) > 1))
      counts.clipped++
    const draw = (paths: P[][], suffix: string, weight: number) => {
      if (!paths.length||weight===0) return
      const id = unique(prefix + m.owner + '-' + m.layer + '-' + m.id + suffix)
      const s = pen && m.layer==='ink' ? pen.stroke(id,{...m,weight},paths) : makeStroke(id, { ...m, weight }, paths, o, p)
      // Mesh contours need the compiler's fine coordinates at every zoom.
      if (s.kind === 'path' && m.space) s.meshBand = true
      if (s.kind === 'path' && (vertices += s.commands.length) > 750000)
        throw Error('Too many pen samples. Reduce detail.')
      add(m.owner, m.layer, s)
    }
    draw(runs, '', m.weight*local)
    if (inside) draw(inside.trails, '-inner', inside.weight)
  }
  const shapes: Shape[] = pen?.floor(board,key=>unique(prefix+key))??[]
  counts.paths+=shapes.length
  if (shadows.length)
    shapes.push(
      path(
        unique(prefix + 'cast-shadow'),
        shadows,
        blend(p.paper === 'none' ? '#ffffff' : p.paper, p.ink, 0.21),
      ),
    )
  const order: Layer[] = ['values', 'forms', 'landmarks', 'anatomy', 'gesture', 'ink']
  // The depth test has already removed hidden ink. Painting even a
  // distant subject over a visible line would erase it a second time.
  // Finish each pass across the whole scene before starting the next.
  for (const [owner, layers] of items) {
    report.groups[owner] = {}
    if (!layers.size) {
      report.unrepresented.push(owner)
      if (
        (!o.guides || o.guides.some((g) => g.item === owner)) &&
        !board.marks.some((m) => m.owner === owner) &&
        !board.faces.some((f) => f.owner === owner)
      )
        board.warn(owner + ': no marks on the selected layers')
    }
  }
  for (const layer of order)
    for (const [owner, layers] of items) {
      const paths = layers.get(layer)
      if (!paths) continue
      const id = unique(prefix + owner + '-' + layer)
      const content = group(id, paths)
      report.groups[owner]![layer] = id
      const primary = !order.slice(order.indexOf(layer) + 1).some((l) => layers.has(l))
      shapes.push(primary ? group(prefix + owner, [content]) : content)
    }
  if(pen){
    const rim=pen.rim(unique(prefix+'outer-brush'))
    if(rim){shapes.push(rim);counts.paths++}
  }
  for (const { owner, key, px2 } of board.meters) report.controls[owner]![key] = { px2 }
  for(const {owner,key,px2,lo,hi} of board.areaMeters.values()){
    report.controls[owner]![key]={px2,bounds:px2>0?[lo,hi]:null,width:px2>0?(hi[0]-lo[0])*o.size/2:0,height:px2>0?(hi[1]-lo[1])*o.size/2:0}
  }
  if (!shapes.length) board.warn('Empty view. Check subject placement and visible layers.')
  const document: Document = {
    size: o.size,
    background: color(p.paper),
    root: group(unique(prefix + 'drawing'), shapes),
  }
  return { document, report }
}
