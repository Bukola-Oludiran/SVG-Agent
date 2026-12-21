import type { Document, Shape, PathCmd } from '../ir/types'
import { group, xy, path, M, L } from '../illustration/art'
import type { PreparedPlan } from './index'
import type { Board, StudyReport } from './board'
import { type V, type P, type View, O, camera, sub, dot, mix, distance2, dist } from './space'
import { renderBoard } from './render'
import { review } from './review'
import { palette, blend } from './media'

export type SheetView = {
  name: string
  center: P
  camera: View
  pins: Record<string, P>
  changes?: Record<string, { units: number; px: number }>
  counts: StudyReport['counts']
  groups: StudyReport['groups']
  unrepresented: string[]
  checks: StudyReport['checks']
}
export type SheetInfo = {
  kind: 'draft' | 'turn' | 'compare'
  primary: string
  scale: number
  bounds: [V, V]
  center: V
  span: number
  views: SheetView[]
  transferError?: number
}
type Prepare = (p: PreparedPlan, capture?: V[]) => Board
type ViewSpec = { name: string; center: P; azimuth: number; elevation: number }

function layout(plan: PreparedPlan, cloud: V[], choices: PreparedPlan[]) {
  const sheet = plan.sheet!
  const { azimuth, elevation } = plan.camera
  const centers: P[] = [
    [-0.5, 0.5],
    [0.5, 0.5],
    [-0.5, -0.5],
    [0.5, -0.5],
  ]
  const specs: ViewSpec[] =
    sheet.kind === 'draft'
      ? [
          { name: 'top', center: centers[0]!, azimuth: 0, elevation: 90 },
          { name: 'oblique', center: centers[1]!, azimuth, elevation },
          { name: 'elevation', center: centers[2]!, azimuth: 0, elevation: 0 },
          { name: 'end', center: centers[3]!, azimuth: 90, elevation: 0 },
        ]
      : sheet.kind === 'compare'
        ? [
            { name: 'original', center: centers[0]!, azimuth, elevation },
            ...sheet.choices.map((s, i) => ({
              name: s.name,
              center: centers[i + 1]!,
              azimuth: choices[i]!.camera.azimuth,
              elevation,
            })),
          ]
        : centers.map((center, i) => ({ name: 'turn-' + i, center, azimuth: azimuth + 90 * i, elevation }))
  if (new Set(specs.map((s) => s.name)).size !== 4)
    throw Error('Give each comparison a distinct name. The first tile uses original.')
  if (!cloud.length) throw Error('A drawing sheet requires spatial geometry')
  const lo: V = [...cloud[0]!],
    hi: V = [...lo]
  for (const p of cloud)
    for (const j of [0, 1, 2] as const) {
      lo[j] = Math.min(lo[j], p[j])
      hi[j] = Math.max(hi[j], p[j])
    }
  const target = mix(lo, hi)
  let half = 0.003
  // Preserve the same orthographic scale, center and crop across all four
  // projections. Fit the widest projected point, not each view separately.
  for (const spec of specs) {
    const c = camera({ azimuth: spec.azimuth, elevation: spec.elevation })
    for (const p of cloud) {
      const v = sub(p, target)
      half = Math.max(half, Math.abs(dot(v, c.right)), Math.abs(dot(v, c.up)))
    }
  }
  return { specs, target, lo, hi, span: (2 * half) / (1 - sheet.margin) }
}

export function sheetDrawing(plan: PreparedPlan, prefix: string, prepare: Prepare, choices: PreparedPlan[]) {
  const sheet = plan.sheet!
  if (plan.items.some((i) => !('at' in i)))
    throw Error('Use a single view for marks on the page. A drawing sheet takes only spatial subjects.')
  if (new Set(sheet.pins).size !== sheet.pins.length) throw Error('Choose each sheet pin once')
  const cloud: V[] = []
  for (const p of [plan, ...choices]) {
    const observe: PreparedPlan = {
      ...p,
      sheet: undefined,
      camera: { ...p.camera, projection: 'orthographic', target: O, span: 20, shift: [0, 0] },
      layers: Array.from(new Set([...p.layers, 'ink' as const])),
    }
    prepare(observe, cloud)
  }
  const { specs, target, lo, hi, span } = layout(plan, cloud, choices)
  const primary = sheet.kind === 'draft' ? 'oblique' : sheet.kind === 'compare' ? 'original' : 'turn-0'
  const views: SheetView[] = [],
    children: Shape[] = []
  const counts = { paths: 0, faces: 0, hidden: 0, strokes: 0, clipped: 0 }
  const warnings = new Set<string>()
  const reference = new Map<string, { world: V; page: P }>()
  let main: { document: Document; report: StudyReport } | undefined
  for (const [index, { name, center, azimuth, elevation }] of specs.entries()) {
    const view: View = {
      ...plan.camera,
      projection: 'orthographic',
      target,
      azimuth,
      elevation,
      roll: 0,
      shift: [0, 0],
      span,
      distance: Math.max(1, span * 2),
    }
    // This tile occupies half the output width. Distances stated in pixels
    // must agree with the exported sheet even at an odd document size.
    const page = { ...(choices[index - 1] ?? plan), sheet: undefined, size: plan.size / 2, camera: view }
    const board = prepare(page),
      id = prefix + 'plate-' + (sheet.kind === 'compare' ? 'choice-' + index + '-' : '') + name
    const r = renderBoard(board, id + '-')
    const pins: Record<string, P> = Object.create(null)
    const changes: SheetView['changes'] =
      sheet.kind === 'compare' && index > 0 ? Object.create(null) : undefined
    for (const key of sheet.pins) {
      const [owner, pin] = key.split('/')
      const anchor = board.attachments.get(owner!)?.get(pin!)
      if (!anchor) throw Error('Unknown sheet pin ' + key)
      const [u, v] = board.cam.plot(anchor.at)
      pins[key] = [center[0] + 0.5 * u, center[1] + 0.5 * v]
      if (!index) reference.set(key, { world: anchor.at, page: [u, v] })
      if (changes) {
        const ref = reference.get(key)!
        changes[key] = {
          units: dist(anchor.at, ref.world),
          px: (distance2([u, v], ref.page) * plan.size) / 4,
        }
      }
    }
    const { report } = r
    views.push({
      name,
      center,
      camera: view,
      pins,
      ...(changes ? { changes } : {}),
      groups: report.groups,
      counts: { ...report.counts },
      checks: report.checks,
      unrepresented: report.unrepresented,
    })
    if (name === primary) {
      report.evidence = review(page, report)
      main = r
    }
    for (const key of Object.keys(counts) as Array<keyof typeof counts>) counts[key] += report.counts[key]
    if (counts.paths > 20000)
      throw Error('Too many paths on one sheet. Simplify the plan or use the ink layer.')
    for (const w of report.warnings) warnings.add(sheet.kind === 'compare' ? name + ' · ' + w : w)
    if (!report.counts.paths)
      throw Error('Empty ' + name + ' view. Choose a layer with visible spatial marks.')
    const groupView = group(id, r.document.root.children)
    groupView.transform = { scale: 0.5, translate: xy(...center) }
    children.push(groupView)
  }
  const info: SheetInfo = {
    kind: sheet.kind,
    primary,
    scale: plan.size / (2 * span),
    bounds: [lo, hi],
    center: target,
    span,
    views,
  }
  const { report, document } = main!
  const guides: PathCmd[] = [],
    points: PathCmd[] = []
  const stroke = (p: P, q: P) => guides.push(M(...p), L(...q))
  if (sheet.kind === 'draft') {
    const [top, , side, end] = views as [SheetView, SheetView, SheetView, SheetView]
    let error = 0
    for (const key of sheet.pins) {
      const a = top.pins[key]!,
        b = side.pins[key]!,
        c = end.pins[key]!
      error = Math.max(error, Math.abs(a[0] - b[0]), Math.abs(b[1] - c[1]), Math.abs(a[1] - c[0]))
      stroke(a, b)
      stroke(b, c)
    }
    if (sheet.pins.length) info.transferError = (error * plan.size) / 2
    else {
      // Witnesses at the limits of the body when no explicit pin is given.
      for (const p of [lo, hi]) {
        const x = -0.5 + (p[0] - target[0]) / span,
          y = -0.5 + (p[1] - target[1]) / span
        stroke([x, -0.91], [x, 0.91])
        stroke([-0.91, y], [0.91, y])
      }
    }
  }
  if (sheet.lines) {
    for (const view of views)
      for (const [x, y] of Object.values(view.pins)) {
        points.push(M(x - 0.012, y), L(x + 0.012, y), M(x, y - 0.012), L(x, y + 0.012))
      }
    const p = palette(plan)
    if (guides.length) {
      const tint = blend(p.under, p.paper === 'none' ? '#ffffff' : p.paper, 0.24)
      const shape = path(prefix + 'plate-rails', guides, 'none', tint, 0.00132)
      shape.meshBand = true
      shape.paint!.strokeDasharray = [0.011, 0.006]
      children.unshift(shape)
      counts.paths++
    }
    if (points.length) {
      children.push({ ...path(prefix + 'plate-pins', points, 'none', p.accent, 0.0022), meshBand: true })
      counts.paths++
    }
  }
  report.sheet = info
  report.counts = counts
  report.warnings = Array.from(warnings)
  report.unrepresented = plan.items
    .map((i) => i.id)
    .filter((id) => views.every((v) => v.unrepresented.includes(id)))
  report.evidence.unshift({
    item: 'sheet',
    method: sheet.kind === 'compare' ? 'variants' : sheet.kind === 'draft' ? 'draft-view' : 'view-check',
    state: 'measured',
    finding:
      (sheet.kind === 'compare' ? 'Four alternatives at ' : 'Four orthographic views at ') +
      Number(info.scale.toFixed(3)) +
      ' px per world unit.' +
      (info.transferError !== undefined
        ? ' Maximum alignment error ' + Number(info.transferError.toFixed(6)) + ' px.'
        : ''),
    next:
      'Compare corresponding pins. Primary controls refer to ' +
      primary +
      '. Each view lists its sheet positions and checks.',
  })
  for (const v of views)
    if (v.name !== primary)
      for (const c of v.checks)
        if (c.within === false)
          report.evidence.push({
            item: c.id,
            method: 'draft-view',
            state: 'attention',
            finding: 'Outside the specified limits in ' + v.name + '.',
            next: 'Compare the projected measurement with the world distance.',
          })
  return { document: { ...document, size: plan.size, root: group(prefix + 'drawing', children) }, report }
}
