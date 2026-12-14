import { createFilm, type FilmController } from './player'
import type { FilmProject } from './core'
import type { Observation, Box, NodePose } from './review'
import { comparePixels } from '../project/pixel-guard'

let player: FilmController | undefined
let fps = 0
export async function show(frame: number) {
  if (!player) throw Error('No review mounted')
  await player.seek(frame / fps)
  if (player.diagnostics.length) throw Error(player.diagnostics[0]!.message)
}
export async function scan(
  input: FilmProject,
  ids: string[],
): Promise<Observation[]> {
  player?.destroy()
  fps = input.fps
  player = await createFilm(document.body, input, {
    observeVisibility: false,
    respectReducedMotion: false,
  })
  const svg = document.querySelector('svg')!
  const all = new Map<string, SVGGraphicsElement>()
  for (const node of Array.from(
    svg.querySelectorAll<SVGGraphicsElement>('[id]'),
  )) {
    if (all.has(node.id) && ids.includes(node.id))
      throw Error('Ambiguous review target ' + node.id)
    all.set(node.id, node)
  }
  const targets = ids.map((id) => {
    const node = all.get(id)
    if (!node?.getScreenCTM || node.closest('defs'))
      throw Error('Missing SVG review target ' + id)
    return node
  })
  const result: Observation[] = []
  for (let frame = 0; frame < input.shots[0]!.durationFrames; frame++) {
    await show(frame)
    const nodes: Record<string, NodePose> = Object.create(null)
    for (const el of targets) {
      const box = el.getBoundingClientRect(),
        m = el.getScreenCTM()
      if (
        !m ||
        ![
          m.a,
          m.b,
          m.c,
          m.d,
          m.e,
          m.f,
          box.x,
          box.y,
          box.width,
          box.height,
        ].every(Number.isFinite)
      )
        throw Error('Invalid transform for ' + el.id)
      let visible = true
      for (
        let parent: Element | null = el;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        const css = getComputedStyle(parent)
        if (
          css.display === 'none' ||
          css.visibility === 'hidden' ||
          Number(css.opacity) === 0
        )
          visible = false
      }
      nodes[el.id] = {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        matrix: [m.a, m.b, m.c, m.d, m.e, m.f],
        visible,
        documentUnits: el.getAttribute('data-motion-units') === 'document',
      }
    }
    result.push({ frame, nodes })
  }
  return result
}

async function readImage(png: string) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  return image
}
export async function resize(png: string, width: number) {
  const image = await readImage(png)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.max(1, Math.round((width * image.height) / image.width))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return {
    height: canvas.height,
    width,
    png: canvas.toDataURL().split(',')[1]!,
  }
}
export async function compare(
  before: string,
  after: string,
  boxes: Box[],
  lock: boolean,
) {
  const [a, b] = await Promise.all([readImage(before), readImage(after)])
  if (a.width !== b.width || a.height !== b.height)
    throw Error('Viewport changed')
  const canvas = document.createElement('canvas')
  canvas.width = a.width
  canvas.height = a.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  function rgba(image: HTMLImageElement) {
    ctx.clearRect(0, 0, a.width, a.height)
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, a.width, a.height).data
  }
  const regions = boxes.map(
    (r) =>
      [
        Math.floor(r.x),
        Math.floor(r.y),
        Math.ceil(r.x + r.width),
        Math.ceil(r.y + r.height),
      ] as const,
  )
  return comparePixels(rgba(a), rgba(b), (i) => {
    if (lock) return true
    const x = (i / 4) % a.width,
      y = Math.floor(i / 4 / a.width)
    return regions.some(([l, t, r, b]) => x >= l && x < r && y >= t && y < b)
  })
}
