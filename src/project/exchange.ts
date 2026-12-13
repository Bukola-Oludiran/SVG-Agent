import { DOMParser, XMLSerializer, type Element } from '@xmldom/xmldom'
import { createHash } from 'node:crypto'
import { z } from 'zod'

export const digest = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest('hex')
export const paintChange = z
  .object({
    target: z.string().min(1).max(256),
    fill: z.string().regex(/^#[0-9a-f]{6}$/i),
  })
  .strict()
export type PaintChange = z.infer<typeof paintChange>
const shapes = new Set([
  'path',
  'rect',
  'ellipse',
  'polygon',
  'polyline',
  'circle',
])
const allowed = new Set([
  ...shapes,
  'svg',
  'title',
  'desc',
  'g',
  'line',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
])
const solid = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

// Deliberately narrow exchange format. Reject active or ambiguous content instead
// of modifying it during round-trip inspection. Motion lives in the Studio project.
export function inspectSvg(svg: string) {
  if (svg.length > 8_000_000 || /<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(svg))
    throw Error('Unsupported XML declaration or size')
  const doc = new DOMParser({
    onError: (_level, message) => {
      throw Error(message)
    },
  }).parseFromString(svg, 'image/svg+xml')
  const root = doc.documentElement
  if (!root || root.localName !== 'svg') throw Error('Expected SVG')
  const byId = new Map<string, Element>()
  const bindings: {
    id: string
    parent: string | null
    kind: string
    rest: string[]
    fill: string | null
    editable: boolean
  }[] = []
  const references = new Map<string, number>()
  function visit(
    el: Element,
    parent: string | null,
    rest: string[],
    definition: boolean,
  ) {
    const kind = el.localName ?? el.tagName
    if (/^(animate|set$|discard)/i.test(kind))
      throw Error(
        'Embedded animation would be lost. Use a static source and separate motion tracks.',
      )
    if (
      !allowed.has(kind) ||
      el.namespaceURI !== 'http://www.w3.org/2000/svg' ||
      (el !== root && kind === 'svg')
    )
      throw Error('Unsupported SVG element ' + kind)
    if (rest.length > 128) throw Error('Layer nesting limit exceeded')
    const id = el.getAttribute('id')
    if (id && byId.has(id)) throw Error('Duplicate SVG id ' + id)
    for (let k = 0; k < el.attributes.length; k++) {
      const a = el.attributes.item(k)!
      const value = a.value.trim()
      if (
        /^(on|href$|base$|style$|class$|src$)/i.test(a.localName ?? a.name) ||
        /[\\]|\/\*|@import|javascript:|data:|animation|transition/i.test(value)
      )
        throw Error('Unsupported SVG attribute ' + a.name)
      if (/url\s*\(/i.test(value)) {
        const match = /^url\(#([^\s()]+)\)$/.exec(value)
        if (!match) throw Error('External or ambiguous paint reference')
        references.set(match[1]!, (references.get(match[1]!) ?? 0) + 1)
      }
    }
    const transform = el.getAttribute('transform') ?? ''
    if (transform) validateTransform(transform)
    const frames = [...rest, transform]
    const isDef =
      definition ||
      ['defs', 'clipPath', 'mask', 'linearGradient', 'radialGradient'].includes(
        kind,
      )
    const fill = el.getAttribute('fill')
    if (id) {
      byId.set(id, el)
      bindings.push({
        id,
        parent,
        kind,
        rest: frames,
        fill,
        editable: !isDef && shapes.has(kind) && solid.test(fill ?? ''),
      })
    }
    for (let child = el.firstChild; child; child = child.nextSibling)
      if (child.nodeType === 1)
        visit(child as Element, id || parent, frames, isDef)
  }
  visit(root, null, [], false)
  for (const ref of references.keys())
    if (!byId.has(ref)) throw Error('Unresolved SVG reference ' + ref)
  return {
    root,
    references,
    bindings,
    byId,
    serialize: () => new XMLSerializer().serializeToString(root),
  }
}

function validateTransform(input: string) {
  let rest = input.trim()
  while (rest) {
    const m =
      /^(matrix|rotate|translate|scale|skewX|skewY)\s*\(([^()]*)\)\s*,?\s*/.exec(
        rest,
      )
    if (!m) throw Error('Invalid SVG transform')
    const op = m[1]!,
      v = m[2]!
        .trim()
        .split(/[\s,]+/)
        .map(Number)
    const lengths: Record<string, number[]> = {
      matrix: [6],
      rotate: [1, 3],
      scale: [1, 2],
      translate: [1, 2],
      skewX: [1],
      skewY: [1],
    }
    if (
      !m[2]!.trim() ||
      !lengths[op]!.includes(v.length) ||
      !v.every(Number.isFinite)
    )
      throw Error('Invalid SVG transform')
    const det =
      op === 'matrix'
        ? v[0]! * v[3]! - v[1]! * v[2]!
        : op === 'scale'
          ? v[0]! * (v[1] ?? v[0]!)
          : 1
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12)
      throw Error('Singular rest transform')
    rest = rest.slice(m[0].length)
  }
}

export function applyFill(source: string, edit: PaintChange) {
  const { target, fill } = paintChange.parse(edit)
  const view = inspectSvg(source)
  const binding = view.bindings.find((b) => b.id === target)
  if (!binding?.editable)
    throw Error(
      'Expected one drawable part with an explicit solid fill: ' + target,
    )
  view.byId.get(target)!.setAttribute('fill', fill.toLowerCase())
  return view.serialize()
}

// Compare two exports of the same native master. Never use the flattened export
// as the playback tree. Only the checked paint delta may cross this boundary.
export function verifyExchange(
  source: string,
  before: string,
  after: string,
  edit: PaintChange,
) {
  const left = inspectSvg(before),
    right = inspectSvg(after)
  const binding = inspectSvg(source)
  for (const b of binding.bindings) {
    if (!shapes.has(b.kind) && !['line', 'g'].includes(b.kind)) continue
    if (!left.byId.has(b.id) || !right.byId.has(b.id))
      throw Error('Rebind missing part ' + b.id)
  }
  const color = (v: string | null) =>
    v?.toLowerCase().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
  if (
    color(left.byId.get(edit.target)?.getAttribute('fill') ?? null) !==
    color(binding.byId.get(edit.target)?.getAttribute('fill') ?? null)
  )
    throw Error('Source and VectorCraft master disagree on the target paint')
  if (
    color(right.byId.get(edit.target)?.getAttribute('fill') ?? null) !==
    color(edit.fill)
  )
    throw Error('Reopened fill differs from requested color')
  const expected = applyFill(before, edit)
  if (expected !== applyFill(after, edit))
    throw Error('Unexpected changes outside the requested fill')
  return applyFill(source, edit)
}

// Include the selected leaves, their ancestor frames and the transitive set
// of referenced definitions. Never send the whole film to a selected edit.
export function isolateArtwork(source: string, ids: string[]) {
  const view = inspectSvg(source)
  const keep = new Set<Element>()
  const pending = [...ids]
  const scanned = new Set<string>()
  function mark(node: Element) {
    if (keep.has(node)) return
    keep.add(node)
    for (let i = 0; i < node.attributes.length; i++) {
      const ref = /^url\(#([^()]+)\)$/.exec(
        node.attributes.item(i)!.value.trim(),
      )?.[1]
      if (ref) pending.push(ref)
    }
  }
  function subtree(node: Element) {
    mark(node)
    for (let c = node.firstChild; c; c = c.nextSibling)
      if (c.nodeType === 1) subtree(c as Element)
  }
  while (pending.length) {
    const id = pending.pop()!
    if (scanned.has(id)) continue
    scanned.add(id)
    const node = view.byId.get(id)
    if (!node) throw Error('Missing selected part ' + id)
    subtree(node)
    for (let p = node.parentNode; p?.nodeType === 1; p = p.parentNode)
      mark(p as Element)
  }
  function prune(el: Element) {
    for (let i = el.childNodes.length - 1; i >= 0; i--) {
      const c = el.childNodes.item(i)!
      if (c.nodeType !== 1 || !keep.has(c as Element)) el.removeChild(c)
      else prune(c as Element)
    }
  }
  prune(view.root)
  return view.serialize()
}
