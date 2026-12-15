import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { Resvg } from '@resvg/resvg-js'
const [file, out] = process.argv.slice(2)
const source = readFileSync(file, 'utf8')
if (
  createHash('sha256').update(source).digest('hex') !==
  '5c8d55cefcdebbc5772cb8d52601b1d6d09eb19c68edb6a9c5155604da393abd'
)
  throw Error('Expected the reviewed M83 Phase 6 still')
const parse = (s) => new DOMParser().parseFromString(s, 'image/svg+xml')
const doc = parse(source),
  art = parse(readFileSync(new URL('hand.svg', import.meta.url), 'utf8'))
const defs = doc.getElementsByTagName('defs')[0]
for (const el of Array.from(art.getElementsByTagName('defs')[0].childNodes))
  defs.appendChild(doc.importNode(el, true))
const wrist = doc.getElementById('bearing'),
  compass = doc.getElementById('compass')
while (wrist.firstChild !== compass) wrist.removeChild(wrist.firstChild)
const part = (id) => doc.importNode(art.getElementById(id), true)
wrist.insertBefore(part('opposition'), compass)
wrist.replaceChild(part('fingers'), doc.getElementById('fingers'))
const svg = new XMLSerializer().serializeToString(doc)
writeFileSync(out + '/art.svg', svg)
for (const [name, width] of [
  ['portrait', 1600],
  ['small', 112],
])
  writeFileSync(
    out + '/' + name + '.png',
    new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng(),
  )
for (const [name, svgText] of [
  ['before', source],
  ['after', svg],
])
  writeFileSync(
    out + '/' + name + '.png',
    new Resvg(svgText.replace('viewBox="0 0 1000 1000"', 'viewBox="620 433 380 380"'), {
      fitTo: { mode: 'width', value: 760 },
    })
      .render()
      .asPng(),
  )
