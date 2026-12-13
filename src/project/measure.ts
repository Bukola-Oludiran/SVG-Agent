import { renderIsolated } from '../raster/isolated'
import { digest, inspectSvg, isolateArtwork } from './exchange'

const projectOptions = { project: true, fonts: { loadSystemFonts: false } }
export function previewDetails(source: string) {
  return renderIsolated(source, { ...projectOptions, width: 640 })
}
export function renderPreview(source: string) {
  const result = previewDetails(source)
  if (result.renderer === 'chromium')
    console.warn('Preview used Chromium after ' + result.fallback)
  return result.bytes
}
function raster(source: string, width: number) {
  const image = renderIsolated(source, { ...projectOptions, width, raw: true })
  return { width: image.width, height: image.height, pixels: image.bytes }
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
// One immutable basis per open store. Never cache the candidate or a failure.
// Hash the entire SVG, including definitions, ancestors, clips and masks.
// Raster engine and font configuration are fixed for this process.
function basis(svg: string, target: string, width: number) {
  const removed = inspectSvg(svg)
  const node = removed.byId.get(target)
  if (!node || node.localName === 'svg') throw Error('Select a drawable part')
  node.setAttribute('display', 'none')
  return {
    full: raster(svg, width),
    mask: raster(isolate(svg, target), width),
    hidden: raster(removed.serialize(), width),
  }
}

export function createComparison() {
  let previous: { key: string; layers: ReturnType<typeof basis> } | undefined
  return (svg: string, target: string, width: number, changed: string) => {
    const key = JSON.stringify([digest(svg), target, width])
    if (previous?.key !== key)
      previous = { key, layers: basis(svg, target, width) }
    return compare(previous.layers, target, width, changed)
  }
}

export function measurePart(
  svg: string,
  target: string,
  width = 512,
  changed?: string,
) {
  if (!Number.isInteger(width) || width < 16 || width > 2048)
    throw Error('Measurement width must be 16–2048')
  return compare(basis(svg, target, width), target, width, changed)
}

function compare(
  { full, mask, hidden }: ReturnType<typeof basis>,
  target: string,
  width: number,
  changed?: string,
) {
  const candidate = changed ? raster(changed, width) : undefined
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

// A vertex edit can add coverage outside the original silhouette. Protect
// every pixel outside the union of the original and revised selections.
export function compareSelection(
  before: string,
  after: string,
  targets: string[],
  geometry: boolean,
) {
  const width = 640
  const original = raster(before, width),
    revised = raster(after, width)
  const mask = raster(isolateArtwork(before, targets), width)
  const added = geometry ? raster(isolateArtwork(after, targets), width) : mask
  for (const image of [mask, added, revised])
    if (image.width !== original.width || image.height !== original.height)
      throw Error('Preview dimensions changed')
  let protectedChanges = 0,
    changedPixels = 0
  for (let i = 0; i < original.pixels.length; i += 4) {
    if (
      ![0, 1, 2, 3].some(
        (k) => original.pixels[i + k] !== revised.pixels[i + k],
      )
    )
      continue
    changedPixels++
    if (!mask.pixels[i + 3] && !added.pixels[i + 3]) protectedChanges++
  }
  return {
    width,
    height: original.height,
    targets,
    protectedChanges,
    changedPixels,
  }
}
