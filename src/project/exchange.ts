import type { Element } from '@xmldom/xmldom'
import { inspectSvg, shapes } from './artwork'
import { createHash } from 'node:crypto'
import { z } from 'zod'
export { inspectSvg } from './artwork'

export const digest = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest('hex')
export const paintChange = z
  .object({
    target: z.string().min(1).max(256),
    fill: z.string().regex(/^#[0-9a-f]{6}$/i),
  })
  .strict()
export type PaintChange = z.infer<typeof paintChange>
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
