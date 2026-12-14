import { inspectSvg } from '../../src/project/artwork'
import { drawFaceView } from '../face/art.mts'

// Match the neck height and facial track names of the M49 three-quarter
// drawing. The frontal model has its neck on the centre line at (0,174).
export function turnHead() {
  const view = drawFaceView('front')
  const { byId } = inspectSvg(
    `<svg xmlns="http://www.w3.org/2000/svg">${view.svg}</svg>`,
  )
  const head = byId.get(view.face.head)!
  const art = head
    .toString()
    .replace('id="front-head"', 'id="turn-mira-skull"')
    .replaceAll('front-', 'turn-mira-')
  return `<g transform="translate(0 -161) scale(.925)">${art}</g>`
}
