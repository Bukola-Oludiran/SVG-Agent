import { Resvg } from '@resvg/resvg-js'
import { inspectSvg } from './exchange'

function rendererFor(source: string, width: number) {
  const renderer = new Resvg(source, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  })
  if (
    (width * renderer.height) / renderer.width > 4096 ||
    renderer.height > 4096 ||
    renderer.width > 4096
  )
    throw Error('Preview exceeds the raster limit')
  return renderer
}
export function renderPreview(source: string) {
  return rendererFor(source, 640).render().asPng()
}
function raster(source: string, width: number) {
  const image = rendererFor(source, width).render()
  return { width: image.width, height: image.height, pixels: image.pixels }
}

// Retain the ancestor transforms, paints and all definitions while removing siblings.
function isolate(svg: string, target: string) {
  const view = inspectSvg(svg)
  let current = view.byId.get(target)
  if (!current) throw Error('Missing target ' + target)
  while (current.parentNode?.nodeType === 1) {
    const parent = current.parentNode as typeof current
    for (let i = parent.childNodes.length - 1; i >= 0; i--) {
      const child = parent.childNodes.item(i)!
      if (child !== current && child.nodeName !== 'defs')
        parent.removeChild(child)
    }
    current = parent
  }
  return view.serialize()
}
export function measurePart(
  svg: string,
  target: string,
  width = 512,
  changed?: string,
) {
  if (!Number.isInteger(width) || width < 16 || width > 2048)
    throw Error('Measurement width must be 16–2048')
  const removed = inspectSvg(svg),
    node = removed.byId.get(target)
  if (!node || node.localName === 'svg') throw Error('Select a drawable part')
  node.setAttribute('display', 'none')
  const full = raster(svg, width),
    mask = raster(isolate(svg, target), width),
    hidden = raster(removed.serialize(), width),
    candidate = changed ? raster(changed, width) : undefined
  if (
    [mask, hidden, candidate].some(
      (r) => r && (full.width !== r.width || full.height !== r.height),
    )
  )
    throw Error('Preview dimensions changed')
  let area = 0,
    contributing = 0,
    protectedChanges = 0,
    changedPixels = 0
  let left = width,
    top = full.height,
    right = -1,
    bottom = -1
  const different = (i: number, p: Uint8Array) =>
    [0, 1, 2, 3].some((k) => full.pixels[i + k] !== p[i + k])
  for (let i = 0; i < full.pixels.length; i += 4) {
    const ink = mask.pixels[i + 3]! > 0
    if (ink) {
      area++
      const x = (i / 4) % full.width,
        y = Math.floor(i / 4 / full.width)
      left = Math.min(x, left)
      top = Math.min(y, top)
      right = Math.max(x, right)
      bottom = Math.max(y, bottom)
      if (different(i, hidden.pixels)) contributing++
    }
    if (candidate && different(i, candidate.pixels)) {
      changedPixels++
      if (!ink) protectedChanges++
    }
  }
  return {
    target,
    width: full.width,
    height: full.height,
    areaPx: area,
    contributingPx: contributing,
    contribution: area ? contributing / area : null,
    bounds: area ? { left, top, right, bottom } : null,
    ...(candidate ? { protectedChanges, changedPixels } : {}),
  }
}
