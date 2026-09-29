import type { MeshAsset, MeshPart } from './types'
import { autoWeights, pixelToNormalized } from './rig'
/** Imported SVG is inert: no scripts, foreign HTML, event handlers, or network references. */
export function sanitizeSvg(source: string): {
  source: string
  warnings: string[]
} {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml'),
    root = doc.documentElement,
    warnings: string[] = []
  if (root.localName !== 'svg' || doc.querySelector('parsererror'))
    throw new Error('Invalid SVG document')
  const unsafeCss = (value: string) =>
    /@import|@font-face|animation|transition|expression|\\/i.test(value) ||
    [...value.matchAll(/url\s*\(\s*['"]?([^)'"\s]+)['"]?\s*\)/gi)].some(
      (m) =>
        !m[1]!.startsWith('#') &&
        !/^data:image\/(png|jpeg|webp);base64,/i.test(m[1]!),
    )
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (
      [
        'script',
        'foreignObject',
        'animate',
        'animateTransform',
        'animateMotion',
        'set',
        'discard',
        'iframe',
        'object',
        'embed',
        'link',
      ].includes(el.localName)
    ) {
      warnings.push(`Removed ${el.localName}`)
      el.remove()
      continue
    }
    if (el.localName === 'style' && unsafeCss(el.textContent ?? '')) {
      warnings.push('Removed external or active stylesheet')
      el.remove()
      continue
    }
    for (const attr of Array.from(el.attributes)) {
      const value = attr.value.trim()
      if (
        attr.localName.toLowerCase().startsWith('on') ||
        attr.localName === 'base' ||
        ((attr.localName === 'href' || attr.localName === 'src') &&
          !value.startsWith('#') &&
          !/^data:image\/(png|jpeg|webp);base64,/i.test(value)) ||
        unsafeCss(value)
      ) {
        el.removeAttributeNode(attr)
        warnings.push(`Removed external or active attribute ${attr.name}`)
      }
    }
  }
  // Resolve authored styles in an isolated shadow tree, then inline paint/text properties.
  // Imported selectors can never style the editor itself.
  if (root.querySelector('style')) {
    const host = document.createElement('div')
    host.style.cssText =
      'position:fixed;left:-100000px;width:1024px;height:1024px;opacity:0;pointer-events:none'
    const shadow = host.attachShadow({ mode: 'closed' })
    const clone = root.cloneNode(true) as Element
    shadow.append(clone)
    document.body.append(host)
    const original = [root, ...Array.from(root.querySelectorAll('*'))],
      copies = [clone, ...Array.from(clone.querySelectorAll('*'))]
    const props = [
      'fill',
      'fill-opacity',
      'fill-rule',
      'stroke',
      'stroke-width',
      'stroke-opacity',
      'stroke-linecap',
      'stroke-linejoin',
      'stroke-dasharray',
      'opacity',
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'text-anchor',
      'visibility',
      'display',
      'filter',
      'clip-path',
      'mask',
    ]
    try {
      copies.forEach((el, i) => {
        if (el.localName === 'style') return
        const css = getComputedStyle(el)
        for (const name of props) {
          let value = css.getPropertyValue(name)
          value = value.replace(
            /url\(["']?[^#)]*#([^"')]+)["']?\)/g,
            'url(#$1)',
          )
          if (value && !unsafeCss(value))
            (original[i] as SVGElement).style.setProperty(name, value)
        }
      })
    } finally {
      host.remove()
    }
    root.querySelectorAll('style').forEach((el) => el.remove())
  }
  const used = new Set<string>()
  let next = 1
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (el.id) {
      if (used.has(el.id)) throw new Error(`Duplicate SVG ID ${el.id}`)
      used.add(el.id)
    }
  }
  for (const el of Array.from(
    root.querySelectorAll(
      'g,path,rect,circle,ellipse,polygon,polyline,line,text,image,use',
    ),
  )) {
    if (el.closest('defs,clipPath,mask,pattern,marker')) continue
    if (!el.id) {
      while (used.has(`part-${next}`)) next++
      el.id = `part-${next++}`
      used.add(el.id)
    }
  }
  return {
    source: new XMLSerializer().serializeToString(root),
    warnings: [...new Set(warnings)],
  }
}
export function gridMesh(
  id: string,
  width: number,
  height: number,
  bounds: [number, number, number, number],
  cols: number,
  rows: number,
  texture: MeshPart['texture'],
): MeshPart {
  const rest: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++) {
      const px = bounds[0] + ((bounds[2] - bounds[0]) * x) / cols,
        py = bounds[1] + ((bounds[3] - bounds[1]) * y) / rows
      rest.push(...pixelToNormalized(px, py, width, height))
      uv.push((px + 0.5) / width, (py + 0.5) / height)
    }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const a = y * (cols + 1) + x
      indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1)
    }
  const part: MeshPart = {
    id,
    drawOrder: 0,
    rest,
    uv,
    indices,
    texture,
    bones: [],
    skin: { indices: [], weights: [], restWeights: [] },
  }
  autoWeights(part)
  return part
}
/**
 * Joints of a limb (a `data-joints` path from the SVG-Agent compiler) in document pixels: on the
 * layer itself or its descendants. Several limbs are accepted when they trace the same joints (an
 * ink underlay drawn a few pixels off the visible limb); the top one wins. Otherwise undefined.
 */
function limbJoints(layer: Element, svg: Element, width: number): [number, number][] | undefined {
  const limbs = layer.hasAttribute('data-joints')
    ? [layer]
    : Array.from(layer.querySelectorAll('[data-joints]'))
  if (!limbs.length) return undefined
  const traced = limbs.map((el) => jointsInDocument(el, svg))
  if (traced.some((j) => !j)) return undefined
  const top = traced[traced.length - 1]!
  const tolerance = 0.02 * width
  const same = traced.every(
    (j) => j!.length === top.length && j!.every(([x, y], i) => Math.hypot(x - top[i]![0], y - top[i]![1]) <= tolerance),
  )
  return same ? top : undefined
}
function jointsInDocument(el: Element, svg: Element): [number, number][] | undefined {
  const points = el
    .getAttribute('data-joints')!
    .split(',')
    .map((pair) => pair.trim().split(/\s+/).map(Number))
  if (points.length < 2 || points.some((p) => p.length !== 2 || !p.every(Number.isFinite)))
    return undefined
  // Joints are in the element's own user space: map them through every transform up to the root.
  let m = new DOMMatrix()
  for (let node: Element | null = el; node && node !== svg; node = node.parentElement) {
    const list = (node as SVGGraphicsElement).transform?.baseVal
    const own = list?.numberOfItems ? list.consolidate()?.matrix : undefined
    if (own) m = DOMMatrix.fromMatrix(own).multiply(m)
  }
  return points.map(([x, y]) => {
    const p = new DOMPoint(x, y).matrixTransform(m)
    return [p.x, p.y]
  })
}
export async function rigSvg(
  source: string,
  selected: string[],
  density = 12,
): Promise<MeshAsset> {
  if (!selected.length) throw new Error('Select at least one SVG part')
  if (!Number.isInteger(density) || density < 1 || density > 64)
    throw new Error('Mesh density must be 1–64')
  const clean = sanitizeSvg(source).source,
    doc = new DOMParser().parseFromString(clean, 'image/svg+xml'),
    svg = doc.documentElement
  const vb = (svg.getAttribute('viewBox') ?? '').split(/[ ,]+/).map(Number)
  const width =
      Number.parseFloat(svg.getAttribute('width') ?? '') || vb[2] || 512,
    height = Number.parseFloat(svg.getAttribute('height') ?? '') || vb[3] || 512
  if (width > 4096 || height > 4096)
    throw new Error('SVG rig textures support documents up to 4096×4096')
  const chosen: Element[] = selected.map((id) => {
    const el = doc.getElementById(id)
    if (!el) throw new Error(`Unknown part ${id}`)
    return el
  })
  for (const el of chosen)
    for (const other of chosen)
      if (el !== other && el.contains(other))
        throw new Error('Select non-overlapping subtrees')
  const layers: Element[] = []
  const walk = (el: Element) => {
    if (['defs', 'title', 'desc', 'metadata', 'style'].includes(el.localName))
      return
    const style = (el as SVGElement).style
    const effect =
      ['filter', 'mask', 'clip-path', 'mix-blend-mode'].some((name) => {
        const value = style?.getPropertyValue(name) || el.getAttribute(name)
        return !!value && value !== 'none' && value !== 'normal'
      }) || Number(style?.opacity || el.getAttribute('opacity') || 1) !== 1
    if (chosen.includes(el)) {
      layers.push(el)
      return
    }
    if (el.localName === 'g' || el.localName === 'svg') {
      if (effect && chosen.some((c) => el.contains(c)))
        throw new Error(
          `Group the shared effect at ${el.id || el.localName} before rigging`,
        )
      if (effect && el.localName !== 'svg') {
        layers.push(el)
        return
      }
      for (const child of Array.from(el.children)) walk(child)
    } else if (el.id) layers.push(el)
  }
  walk(svg)
  const parts: MeshPart[] = [],
    groups: NonNullable<MeshAsset['groups']> = []
  const groupParents = new Map<string, string | undefined>()
  const parentId = (el: Element): string | undefined => {
    let p = el.parentElement
    while (p) {
      if (p.id && p.localName === 'g') return p.id
      p = p.parentElement
    }
    return undefined
  }
  for (const layer of layers) {
    let ancestor = layer.parentElement
    while (ancestor) {
      if (ancestor.id && ancestor.localName === 'g')
        groupParents.set(ancestor.id, parentId(ancestor))
      ancestor = ancestor.parentElement
    }
  }
  const ownOpacity = (el: Element) =>
    Number((el as SVGElement).style?.opacity || el.getAttribute('opacity') || 1)
  for (const [order, layer] of layers.entries()) {
    const clone = svg.cloneNode(true) as Element,
      target = Array.from(clone.querySelectorAll('[id]')).find(
        (el) => el.id === layer.id,
      )!
    // A layer authored hidden (an alternate eye or mouth) is rasterized visible and kept, marked
    // hidden, so a `visible` track can reveal it. Otherwise it would render empty and be dropped.
    const hidden = ownOpacity(layer) === 0
    if (hidden) {
      target.setAttribute('opacity', '1')
      ;(target as SVGElement).style?.removeProperty('opacity')
    }
    for (const el of Array.from(clone.querySelectorAll('*')).reverse())
      if (
        !['defs', 'style', 'title', 'desc', 'metadata'].includes(
          el.localName,
        ) &&
        !el.closest('defs') &&
        el !== target &&
        !el.contains(target) &&
        !target.contains(el)
      )
        el.remove()
    clone.setAttribute('width', String(width * 2))
    clone.setAttribute('height', String(height * 2))
    if (!clone.hasAttribute('viewBox'))
      clone.setAttribute('viewBox', `0 0 ${width} ${height}`)
    const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(clone)], {
          type: 'image/svg+xml',
        }),
      ),
      img = new Image()
    try {
      img.src = url
      await img.decode()
    } catch (error) {
      throw new Error(`Could not rasterize SVG part ${layer.id}: ${String(error)}`)
    } finally {
      URL.revokeObjectURL(url)
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(width * 2)
    canvas.height = Math.ceil(height * 2)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let left = canvas.width,
      top = canvas.height,
      right = 0,
      bottom = 0
    for (let y = 0; y < canvas.height; y++)
      for (let x = 0; x < canvas.width; x++)
        if (pixels[(y * canvas.width + x) * 4 + 3]! > 0) {
          left = Math.min(left, x)
          right = Math.max(right, x + 1)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y + 1)
        }
    if (right <= left || bottom <= top) continue
    // Keep 2x sampling resolution without retaining a full-document bitmap per part.
    const crop = document.createElement('canvas')
    crop.width = right-left
    crop.height = bottom-top
    crop.getContext('2d')!.drawImage(canvas,left,top,crop.width,crop.height,0,0,crop.width,crop.height)
    const rigged = selected.includes(layer.id),
      part = gridMesh(
        layer.id,
        width,
        height,
        [left / 2, top / 2, right / 2, bottom / 2],
        rigged ? density : 1,
        rigged ? density : 1,
        {
          format: 'png',
          width: crop.width,
          height: crop.height,
          data: crop.toDataURL('image/png').split(',')[1]!,
          rect: [left/2,top/2,crop.width/2,crop.height/2],
        },
      )
    for (let i=0;i<part.uv.length;i+=2) {
      part.uv[i] = (part.uv[i]!*canvas.width-left)/crop.width
      part.uv[i+1] = (part.uv[i+1]!*canvas.height-top)/crop.height
    }
    part.drawOrder = order
    part.parent = parentId(layer)
    if (hidden) part.hidden = true
    if (rigged) {
      const joints = limbJoints(layer, svg, width)
      if (joints) {
        // A limb drawn through joints gets its bone chain along those joints.
        part.bones = joints.slice(0, -1).map(([x, y], i) => ({
          id: `${layer.id}:bone:${i}`,
          ...(i > 0 ? { parent: `${layer.id}:bone:${i - 1}` } : {}),
          pivot: pixelToNormalized(x, y, width, height),
          tip: pixelToNormalized(joints[i + 1]![0], joints[i + 1]![1], width, height),
        }))
      } else {
        const pivot = pixelToNormalized(
            (left + right) / 4,
            bottom / 2,
            width,
            height,
          ),
          tip = pixelToNormalized((left + right) / 4, top / 2, width, height)
        part.bones = [{ id: `${layer.id}:bone:0`, pivot, tip }]
      }
      autoWeights(part)
    }
    parts.push(part)
  }
  for (const [id, parent] of groupParents) {
    const descendants = parts.filter((p) => {
      let current = p.parent
      while (current) {
        if (current === id) return true
        current = groupParents.get(current)
      }
      return false
    })
    if (!descendants.length) continue
    const xs = descendants.flatMap((p) => p.rest.filter((_, i) => i % 2 === 0)),
      ys = descendants.flatMap((p) => p.rest.filter((_, i) => i % 2 === 1))
    groups.push({
      id,
      parent,
      bounds: [
        Math.min(...xs),
        Math.min(...ys),
        Math.max(...xs),
        Math.max(...ys),
      ],
    })
  }
  return { kind: 'mesh', width, height, parts, groups }
}
