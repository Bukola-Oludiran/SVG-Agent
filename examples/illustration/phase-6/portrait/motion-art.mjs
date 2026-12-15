import { readFileSync, writeFileSync } from 'node:fs'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
const [src, out] = process.argv.slice(2)
const ns = 'http://www.w3.org/2000/svg'
const doc = new DOMParser().parseFromString(readFileSync(src, 'utf8'), 'image/svg+xml')
const defs = doc.getElementsByTagName('defs')[0]
// Keep the original iris and lid width. Only expose the lower part of the open drawing.
for (const side of ['near', 'far']) {
  const half = doc.getElementById(side + '-half')
  while (half.firstChild) half.removeChild(half.firstChild)
  const clip = doc.createElementNS(ns, 'clipPath')
  clip.setAttribute('id', side + '-aperture')
  const path = doc.createElementNS(ns, 'path')
  path.setAttribute('d', 'M-67 -4Q-10 14 62 1V49H-67Z')
  clip.appendChild(path)
  defs.appendChild(clip)
  const opening = doc.getElementById(side + '-open').cloneNode(true)
  opening.removeAttribute('id')
  const gaze = Array.from(opening.getElementsByTagName('g')).find(
    (g) => g.getAttribute('id') === side + '-gaze',
  )
  gaze.removeAttribute('id')
  gaze.setAttribute('transform', side === 'near' ? 'translate(8 7)' : 'translate(-10 7)')
  opening.setAttribute('clip-path', 'url(#' + side + '-aperture)')
  half.appendChild(opening)
  const lid = doc.createElementNS(ns, 'path')
  lid.setAttribute('d', 'M-87 -18Q-36 12 62 0Q-31 26 -74 -4L-86 -12L-69 -7Z')
  lid.setAttribute('fill', '#241635')
  half.appendChild(lid)
}
writeFileSync(out, new XMLSerializer().serializeToString(doc), { flag: 'wx' })
