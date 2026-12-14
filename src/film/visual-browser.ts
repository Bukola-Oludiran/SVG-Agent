import { createFilm, type FilmController } from './player'
import type { FilmProject } from './core'
import type { TransitionPlan } from './transitions/plan'
import type { VisualPlan } from './visual-review'
export { compare } from './review-browser'

let controller: FilmController | undefined
let fps = 0,
  owner = ''
const restores: (() => void)[] = []
export function reset() {
  while (restores.length) restores.pop()!()
}
export async function mount(film: FilmProject, transitions?: TransitionPlan) {
  reset()
  controller?.destroy()
  fps = film.fps
  controller = await createFilm(document.body, film, {
    transitions,
    observeVisibility: false,
    respectReducedMotion: false,
    onTime(_t, id) {
      owner = id
    },
  })
  if (controller.transitionFallback)
    throw Error('Review requires the intended effect')
}
export async function seek(frame: number) {
  reset()
  await controller!.seek(frame / fps)
  if (controller!.diagnostics.length)
    throw Error(controller!.diagnostics[0]!.message)
}
export function isolate(
  target: string,
  shot: string | undefined,
  mode: 'only' | 'without',
  weather: boolean,
) {
  reset()
  const comp = document.body.firstElementChild!.firstElementChild!
  const candidates = Array.from(comp.children).filter(
    (x) => getComputedStyle(x).visibility !== 'hidden',
  )
  const plates = candidates.filter((x) => x.tagName === 'DIV')
  const pool = plates.filter(
    (x) => !shot || ((x as HTMLElement).dataset.shot ?? owner) === shot,
  )
  const elements = weather
    ? candidates.filter((x) => x.tagName === 'CANVAS')
    : pool.flatMap((x) =>
        Array.from(x.querySelectorAll('svg [id]')).filter(
          (el) => el.id === target && !el.closest('defs'),
        ),
      )
  if (!weather && (!pool.length || elements.length !== 1))
    throw Error(
      'Missing or ambiguous target ' +
        target +
        ' at ' +
        owner +
        '. Specify the shot during an overlap.',
    )
  function css(node: Element, prop: string, value: string) {
    const style = (node as HTMLElement).style
    const old = style.getPropertyValue(prop),
      priority = style.getPropertyPriority(prop)
    restores.push(() => style.setProperty(prop, old, priority))
    style.setProperty(prop, value, 'important')
  }
  if (mode === 'without') {
    for (const node of elements) css(node, 'opacity', '0')
    return
  }
  // Suppress siblings without reparenting or changing the camera, masks, or inherited paint.
  css(comp, 'background-color', 'transparent')
  for (const plate of plates) css(plate, 'background-color', 'transparent')
  const el = elements[0]
  if (!el) {
    for (const x of candidates) css(x, 'opacity', '0')
    return
  }
  for (let node = el; node !== comp; node = node.parentElement!) {
    for (const s of Array.from(node.parentElement!.children))
      if (
        s !== node &&
        !['defs', 'style', 'clipPath', 'mask', 'filter'].includes(s.localName)
      )
        css(s, 'opacity', '0')
  }
}
async function rgba(png: string) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, image.width, image.height).data
}
export async function measure(
  kind: VisualPlan['checks'][number]['kind'],
  picture: string,
  minus?: string,
  alone?: string,
) {
  const [a, b, mask] = await Promise.all([
    rgba(picture),
    minus ? rgba(minus) : undefined,
    alone ? rgba(alone) : undefined,
  ])
  if ((b && b.length !== a.length) || (mask && mask.length !== a.length))
    throw Error('Capture dimensions differ')
  let support = 0,
    changed = 0,
    total = 0,
    luma = 0
  for (let i = 0; i < a.length; i += 4) {
    luma += 0.2126 * a[i]! + 0.7152 * a[i + 1]! + 0.0722 * a[i + 2]!
    if (mask && kind !== 'weather' && mask[i + 3]! < 16) continue
    support++
    if (!b) continue
    const d = Math.max(
      Math.abs(a[i]! - b[i]!),
      Math.abs(a[i + 1]! - b[i + 1]!),
      Math.abs(a[i + 2]! - b[i + 2]!),
    )
    if (d >= 3) changed++
    total += d
  }
  return {
    support,
    changed,
    delta: total / Math.max(1, support),
    luma: luma / (a.length / 4),
  }
}
