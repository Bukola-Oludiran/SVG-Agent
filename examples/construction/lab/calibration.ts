import { camera, type P, type V } from '../../../src/construction/space'
import { registerUnderlay, type Underlay } from '../../../src/construction/registration'
import type { Line, ConstructionPlan } from '../../../src/construction'

export function markedView(id: string, lines: Line[], length: number, principal: P): Underlay {
  const [a, b, c, d, v] = lines
  if (!a || !b || !c || !d) throw Error('Mark two lines on each horizontal axis.')
  if (!Number.isFinite(length) || length < 0.01 || length > 1000)
    throw Error('Set a first edge between 0.01 and 1000 drawing units.')
  return {
    id,
    type: 'underlay',
    familyX: [a, b],
    familyZ: [c, d],
    principal,
    reference: { image: a, from: [0, 0, 0], to: [length, 0, 0] },
    verify: v ? [{ axis: 'y', line: v }] : [],
  }
}
export const underlayIn = (p: ConstructionPlan) => p.items.find((i) => i.type === 'underlay')
export function applyRegistration(p: ConstructionPlan, item: Underlay) {
  const { view } = registerUnderlay(item)
  const lens = camera({ ...p.camera, ...view, projection: 'perspective' })
  const demo = p.items.every((i) => i.id === item.id || (i.type === 'grid' && i.id === 'alignment-grid'))
  const items = p.items
    .filter((i) => !demo || i.type !== 'grid' || i.id !== 'alignment-grid')
    .map((i) => (i.id === item.id ? item : i))
  // Build equal ground units only when the reference actually runs along
  // horizontal X. Stop the grid before the near plane of a steep close-up.
  const ref = item.reference
  if (demo && item.id !== 'alignment-grid' && ref && ref.from[1] === ref.to[1] && ref.from[2] === ref.to[2]) {
    const length = Math.abs(ref.to[0] - ref.from[0])
    const center: V = [(ref.from[0] + ref.to[0]) / 2, ref.from[1], ref.from[2]]
    const depth = Math.min(lens.depth(ref.from), lens.depth(ref.to))
    if (depth > length / 4 + 0.002)
      items.push({
        type: 'grid',
        id: 'alignment-grid',
        cell: length / 4,
        columns: 4,
        rows: depth > length / 2 + 0.002 ? 4 : 2,
        at: center,
        diagonals: false,
        horizon: false,
      })
  }
  return {
    ...p,
    items,
    camera: lens.view,
    layers: ['ink', 'landmarks', 'forms'],
    paper: 'none',
  } as ConstructionPlan
}

export class Trace {
  url = ''
  image = document.getElementById('underlay-image') as HTMLImageElement
  lines: Line[] = []
  drag?: { id: number; start: P }
  principal: P = [0, 0]
  length = 4
  active = false
  serial = 0
  savedView?: ConstructionPlan['camera']
  readonly cues = [
    'Trace X along an edge of known length',
    'Trace a second line parallel to X',
    'Trace Z on the other horizontal axis',
    'Trace a second line parallel to Z',
    'Optional · trace one upright to check',
    'Ready · apply the camera',
  ]
  constructor(readonly paper: HTMLElement) {}
  begin() {
    this.active = true
    this.lines = []
    this.drag = undefined
    this.paper.classList.add('marking')
  }
  async load(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error('Use PNG, JPEG or WebP.')
    if (file.size > 33554432) throw Error('Use an image smaller than 32 MiB.')
    const serial = ++this.serial
    const candidate = new Image()
    const url = URL.createObjectURL(file)
    candidate.src = url
    try {
      await candidate.decode()
    } catch {
      URL.revokeObjectURL(url)
      throw Error('The browser cannot open this picture.')
    }
    if (serial !== this.serial) {
      URL.revokeObjectURL(url)
      return false
    }
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = url
    this.image.src = url
    this.image.hidden = false
    this.paper.classList.add('with-image')
    this.principal = [0, 0]
    this.begin()
    return true
  }
  finish() {
    this.active = false
    this.drag = undefined
    this.lines = []
    this.paper.classList.remove('marking')
  }
  reset() {
    this.serial++
    this.finish()
    this.image.hidden = true
    this.image.removeAttribute('src')
    this.paper.classList.remove('with-image')
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = ''
    this.principal = [0, 0]
    this.length = 4
  }
  add(b: P) {
    if (!this.drag) return
    const a = this.drag.start
    this.drag = undefined
    if (this.lines.length >= 5) return
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.04)
      throw Error('Use a longer edge. Drag from one endpoint to the other.')
    this.lines.push([a, b])
  }
  draw(ctx: CanvasRenderingContext2D, position?: P) {
    const lines: Line[] = [...this.lines]
    if (this.drag && position) lines.push([this.drag.start, position])
    const line = ([[x, y], [u, v]]: Line, color: string, w: number) => {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.lineWidth = w
      ctx.strokeStyle = color
      ctx.stroke()
    }
    for (const [i, segment] of lines.entries()) {
      const color = i < 2 ? '#a53f21' : i < 4 ? '#14638a' : '#137853'
      line(segment, '#fffdf4ea', 0.016)
      line(segment, color, 0.008)
      for (const [x, y] of segment) {
        ctx.beginPath()
        ctx.arc(x, y, 0.013, 0, 2 * Math.PI)
        ctx.fillStyle = color
        ctx.fill()
        ctx.lineWidth = 0.004
        ctx.strokeStyle = '#fffdf4'
        ctx.stroke()
      }
    }
    const [x, y] = this.principal
    line(
      [
        [x - 0.025, y],
        [x + 0.025, y],
      ],
      '#441b2f',
      0.005,
    )
    line(
      [
        [x, y - 0.025],
        [x, y + 0.025],
      ],
      '#441b2f',
      0.005,
    )
  }
}
