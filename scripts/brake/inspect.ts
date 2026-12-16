import { createFilm } from '../../src/film/player'
import type { study } from './scene'
import { checkStack } from '../../src/characters/breakdowns'

export async function inspect(
  result: Pick<ReturnType<typeof study>, 'rows' | 'film'>,
  host: HTMLElement,
) {
  const player = await createFilm(host, result.film, {
    observeVisibility: false,
  })
  let peak = 0,
    folds = 0
  try {
    const svg = host.querySelector('svg')!
    const root = svg.getScreenCTM()!
    const get = (id: string) => {
      const node = svg.querySelector<SVGGraphicsElement>('#' + id)
      if (!node) throw Error('Missing ' + id)
      return node
    }
    function owns(id: string) {
      const choices = Array.from(get(id).parentElement!.children).filter(
        (el) => Number(getComputedStyle(el).opacity) > 0,
      )
      if (choices.length !== 1 || choices[0]!.id !== id)
        throw Error('Exposure conflict on ' + id)
    }
    function covers(id: string, x: number, y: number) {
      const point = new DOMPoint(x, y).matrixTransform(root)
      return Array.from(
        get(id).querySelectorAll<SVGGeometryElement>('path,rect,circle'),
      ).some(
        (el) =>
          el.getAttribute('fill') !== 'none' &&
          !el.closest('defs') &&
          el.isPointInFill(point.matrixTransform(el.getScreenCTM()!.inverse())),
      )
    }
    const order = Array.from(svg.children)
      .map((n) => n.id)
      .filter(Boolean)
    checkStack(order, 'face', ['body'], ['arm'])
    const probe = (f: number) => {
      const r = result.rows[f]!
      const { arm, drawing, body, hx, hy, sx, sy } = r
      owns(arm)
      owns(drawing)
      owns(body)
      const count = (suffix: string) =>
        get(drawing).querySelectorAll('[id$="' + suffix + '"]').length
      if (
        count('Mouth') !== 1 ||
        count('Iris') !== (r.blink ? 0 : r.view === 'rail' ? 1 : 2)
      )
        throw Error('Facial ownership at ' + f)
      const handle = new DOMPoint(0, -291).matrixTransform(
        get(arm + 'Rod').getScreenCTM()!,
      )
      const hand = new DOMPoint(0, 0).matrixTransform(
        get(arm + 'Grip').getScreenCTM()!,
      )
      peak = Math.max(
        peak,
        Math.hypot(handle.x - hand.x, handle.y - hand.y) / root.a,
      )
      if (peak > 0.1 || !covers(arm + 'Grip', ...r.grip))
        throw Error('Grip at ' + f)
      const coat = body + 'Coat',
        sleeve = arm + 'Sleeve'
      for (const offset of [-12, 0, 12]) {
        if (
          !covers(coat, hx + offset, hy + 93) ||
          !covers(drawing, hx + offset, hy + 93)
        )
          throw Error('Neck at ' + f)
        if (
          !covers(coat, sx + offset, sy + 81) ||
          !covers(sleeve, sx + offset, sy + 81)
        )
          throw Error('Shoulder at ' + f)
      }
      const folded = !!svg.querySelector('#' + arm + 'Fold')
      if (
        !covers(arm + 'Stripe', ...r.stripe) ||
        folded !== r.fold ||
        (folded && !covers(arm + 'Fold', ...r.stripe))
      )
        throw Error('Stripe at ' + f)
      if (folded) folds++
    }
    for (const row of result.rows) {
      await player.seek(row.frame / 24)
      probe(row.frame)
    }
    const foldedFrames = folds
    for (const f of [82, 70, 66, 61, 39, 37, 34, 0]) {
      await player.seek((f + 0.5) / 24)
      probe(f)
    }
    return { frames: result.rows.length, reverse: 8, peak, folds: foldedFrames }
  } finally {
    player.destroy()
  }
}
