import { DOMParser, XMLSerializer, type Element } from '@xmldom/xmldom'
export const shapes = new Set([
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
