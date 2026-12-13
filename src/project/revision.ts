import { z } from 'zod'
import type { Element } from '@xmldom/xmldom'
import { compileMotion, type StudioProject } from '../motion/core'
import { inspectSvg, paintChange } from './exchange'

const { target, fill } = paintChange.shape
const shift = z.number().finite().min(-16).max(16).multipleOf(0.001)
export const operationSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('palette'),
      changes: z.array(paintChange).min(1).max(32),
    })
    .strict(),
  z
    .object({
      kind: z.literal('gradient'),
      target,
      index: z.number().int().min(0).max(15),
      fill,
    })
    .strict(),
  z
    .object({
      kind: z.literal('path'),
      target,
      index: z.number().int().min(0).max(31),
      dx: shift,
      dy: shift,
    })
    .strict(),
])
export type Operation = z.infer<typeof operationSchema>
export const targets = (op: Operation) =>
  op.kind === 'palette' ? op.changes.map((c) => c.target) : [op.target]
type View = ReturnType<typeof inspectSvg>
const color = (s: string | null) =>
  s?.toLowerCase().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
function gradient(view: View, id: string) {
  const name = /^url\(#([^()]+)\)$/.exec(
    view.byId.get(id)?.getAttribute('fill') ?? '',
  )?.[1]
  const def = name && view.byId.get(name)
  if (
    !def ||
    def.localName !== 'linearGradient' ||
    view.references.get(name!) !== 1
  )
    throw Error('Expected an unshared linear gradient')
  const stops: { offset: number; color: string; node: Element }[] = []
  for (let n = def.firstChild; n; n = n.nextSibling) {
    if (n.nodeType !== 1) continue
    const node = n as Element
    const offset = node.getAttribute('offset')
    const ink = color(node.getAttribute('stop-color'))
    if (
      node.localName !== 'stop' ||
      !offset?.trim() ||
      !ink ||
      !/^#[\da-f]{6}$/.test(ink) ||
      Number(node.getAttribute('stop-opacity') ?? 1) !== 1
    )
      throw Error('Expected opaque gradient stops')
    const t = Number(offset)
    if (!(t >= 0 && t <= 1 && t > (stops.at(-1)?.offset ?? -1)))
      throw Error('Invalid stop offset')
    stops.push({ offset: t, color: ink, node })
  }
  if (stops.length < 2 || stops.length > 16)
    throw Error('Expected 2–16 gradient stops')
  return stops
}

type Point = [number, number]
// Every other vertex must lie strictly on the same side of each directed
// edge. This also excludes repeated points and self-intersecting stars.
function winding(points: Point[]) {
  let direction = 0
  points.forEach(([x, y], i) => {
    const next = (i + 1) % points.length
    const [a, b] = points[next]!
    points.forEach(([u, v], j) => {
      if (j === i || j === next) return
      const sign = Math.sign((a - x) * (v - y) - (b - y) * (u - x))
      if (!sign || (direction && direction !== sign))
        throw Error('Expected a strictly convex ornament')
      direction = sign
    })
  })
  return direction
}
function points(node: Element) {
  const d = node.getAttribute('d')?.trim() ?? ''
  if (!/^M[^a-zA-Z]+(?:L[^a-zA-Z]+){2,31}Z$/.test(d))
    throw Error('Expected closed absolute M/L/Z path')
  const items = d
    .slice(1, -1)
    .split('L')
    .map((part) => {
      const values = part.trim().split(/[\s,]+/)
      if (
        values.length !== 2 ||
        values.some(
          (v) => !/^[-+]?(?:\d{1,6}(?:\.\d{0,3})?|\.\d{1,3})$/.test(v),
        )
      )
        throw Error('Expected explicit coordinates with up to three decimals')
      return values.map(Number) as Point
    })
  winding(items)
  return items
}
function pathData(items: Point[]) {
  return (
    items.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ') + ' Z'
  )
}
export function moveVertex(
  node: Element,
  op: Extract<Operation, { kind: 'path' }>,
) {
  const items = points(node)
  const vertex = items[op.index]
  if (!vertex || (!op.dx && !op.dy)) throw Error('Invalid vertex move')
  const initial = winding(items)
  vertex[0] = Number((vertex[0] + op.dx).toFixed(3))
  vertex[1] = Number((vertex[1] + op.dy).toFixed(3))
  if (winding(items) !== initial) throw Error('Winding changed')
  node.setAttribute('d', pathData(items))
  points(node)
}

function ancestry(node: Element) {
  const ancestors: Element[] = []
  for (
    let el: Element | null = node;
    el;
    el = el.parentNode?.nodeType === 1 ? (el.parentNode as Element) : null
  )
    ancestors.push(el)
  return ancestors
}
function boundIds(project: StudioProject) {
  const ids = new Set<string>()
  if (project.asset.kind !== 'svg') throw Error('Expected SVG')
  for (const path of project.asset.pathRig?.paths ?? []) ids.add(path.id)
  for (const attachment of project.asset.pathRig?.attachments ?? [])
    ids.add(attachment.id)
  for (const [id, pivot] of Object.entries(project.asset.anchors ?? {})) {
    ids.add(id)
    if ('target' in pivot && pivot.target) ids.add(pivot.target)
  }
  // Some procedural channels (including blinks) run outside the compiled
  // track list. A path driving or referenced by one is still bound.
  for (const preset of project.motion.presets) {
    ids.add(preset.target)
    if (preset.anchor) ids.add(preset.anchor)
    if (preset.pivot && 'target' in preset.pivot && preset.pivot.target)
      ids.add(preset.pivot.target)
    for (const source of preset.source ?? []) ids.add(source.target)
  }
  for (const track of compileMotion(project.motion).tracks) {
    ids.add(track.target)
    if (track.pivot && 'target' in track.pivot && track.pivot.target)
      ids.add(track.pivot.target)
  }
  return ids
}

export function eligible(project: StudioProject, instances: string[]) {
  if (project.asset.kind !== 'svg') throw Error('Select an SVG asset')
  const view = inspectSvg(project.asset.source)
  const bound = boundIds(project)
  const palette: string[] = [],
    gradientTargets: string[] = [],
    path: string[] = []
  for (const b of view.bindings) {
    if (b.editable) palette.push(b.id)
    if (
      !['rect', 'ellipse', 'circle', 'polygon', 'polyline', 'path'].includes(
        b.kind,
      ) ||
      instances.some((i) => b.id.startsWith(i + '--'))
    )
      continue
    const node = view.byId.get(b.id)!
    const branch = ancestry(node)
    if (branch.some((e) => ['defs', 'clipPath', 'mask'].includes(e.tagName)))
      continue
    if (b.fill?.startsWith('url(')) {
      try {
        gradient(view, b.id)
        gradientTargets.push(b.id)
      } catch {
        /* shared or unsupported gradient */
      }
    }
    if (
      b.editable &&
      b.kind === 'path' &&
      !branch.some(
        (e) =>
          bound.has(e.getAttribute('id') ?? '') || e.hasAttribute('transform'),
      )
    ) {
      try {
        points(node)
        path.push(b.id)
      } catch {
        /* only simple convex ornaments */
      }
    }
  }
  return { palette, gradient: gradientTargets, path }
}

export function applyOperation(svg: string, op: Operation) {
  const view = inspectSvg(svg)
  if (op.kind === 'palette') {
    const ids = new Set<string>()
    const editable = new Set(
      view.bindings.filter((b) => b.editable).map((b) => b.id),
    )
    for (const { target, fill } of op.changes) {
      if (!editable.has(target) || ids.has(target))
        throw Error('Invalid or duplicate palette target ' + target)
      ids.add(target)
      view.byId.get(target)!.setAttribute('fill', fill.toLowerCase())
    }
  } else if (op.kind === 'gradient') {
    const stop = gradient(view, op.target)[op.index]
    if (!stop) throw Error('Missing gradient stop')
    stop.node.setAttribute('stop-color', op.fill.toLowerCase())
  } else {
    const node = view.byId.get(op.target)
    if (!node) throw Error('Missing ornament')
    moveVertex(node, op)
  }
  return view.serialize()
}
export function stopColors(svg: string, target: string) {
  return gradient(inspectSvg(svg), target).map(({ color, offset }) => ({
    color,
    offset,
  }))
}

// The exported document can flatten transforms and rename gradients. Compare
// two exports of the same selection, then replay only the requested delta.
export function verifyOperation(
  source: string,
  before: string,
  after: string,
  op: Operation,
) {
  const original = inspectSvg(source),
    imported = inspectSvg(before)
  for (const id of targets(op)) {
    const a = original.byId.get(id),
      b = imported.byId.get(id)
    if (!a || !b) throw Error('Rebind missing part ' + id)
    if (op.kind === 'gradient') {
      if (
        JSON.stringify(stopColors(source, id)) !==
        JSON.stringify(stopColors(before, id))
      )
        throw Error('Gradient import changed stops')
    } else if (color(a.getAttribute('fill')) !== color(b.getAttribute('fill')))
      throw Error('Paint import mismatch')
    if (op.kind === 'path' && pathData(points(a)) !== pathData(points(b)))
      throw Error('Path import changed geometry')
  }
  const expected = applyOperation(before, op)
  if (expected !== inspectSvg(after).serialize())
    throw Error(
      'Unexpected VectorCraft change to geometry, IDs or protected artwork',
    )
  return applyOperation(source, op)
}
