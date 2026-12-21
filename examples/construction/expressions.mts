/** Compose six independently editable native studies in one MoonXML source.
 * Run from the checkout with node --import tsx examples/construction/expressions.mts output/faces */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import {
  example,
  poseExpression,
  type Expression,
  type ConstructionPlan,
} from '../../src/construction/index.ts'
import { studyNode } from '../../src/construction/native.ts'
import { group, xy, color } from '../../src/illustration/art.ts'
import { documentToXml, xmlToDocument } from '../../src/ir/xml.ts'
import { compileToSvg } from '../../src/compile/resolve.ts'
import { validateDocument } from '../../src/ir/schema.ts'
import type { Document } from '../../src/ir/types.ts'

const directory = resolve(process.argv[2] ?? 'out/expressions')
const source = join(directory, 'sheet.xml')
if (existsSync(source) && !process.argv.includes('--replace'))
  throw Error('Choose a new folder or use --replace')
mkdirSync(directory, { recursive: true })
const directions: [Expression, number, number, number, number, number, number, number][] = [
  ['doubt', -21, 3, 5, 0, -2, -0.291, -0.014],
  ['wonder', 29, 3, 1, -7, -1, -0.28, 0.253],
  ['relief', -35, -5, -6, -9, 7, 0.22, 0.16],
  ['resolve', 27, 4, -3, 4, -1, -0.183, 0.083],
  ['delight', -33, 5, -3, -3, -3, 0.119, 0.213],
  ['wink', -24, -1, 1, -3, 6, 0.183, 0.169],
]
const reference = example('watchmaker').plan
const pageSize = 3072
const children = directions.map(([name, azimuth, elevation, yaw, pitch, roll, x, y], i) => {
  const p: ConstructionPlan = poseExpression(reference, name, 'pilot')
  const head = p.items.find((s) => s.id === 'pilot')!
  if (head.type !== 'head') throw Error('The pilot must be a head study')
  head.rotate = [yaw, pitch, roll]
  head.gaze = [x, y]
  p.camera = { ...p.camera, azimuth, elevation, distance: 6.52, target: [-0.091, -0.154, 0] }
  p.size = pageSize / 3
  writeFileSync(join(directory, name + '.json'), JSON.stringify(p, null, 2) + '\n')
  const panel = group('view-' + name, [studyNode(name, p)])
  panel.transform = { scale: 1 / 3, translate: xy((((i % 3) - 1) * 2) / 3, i < 3 ? 1 / 3 : -1 / 3) }
  return panel
})
const doc: Document = {
  size: pageSize,
  background: color(reference.paper ?? '#fffdf6'),
  root: group('sheet', children),
}
const xml = documentToXml(doc)
const reopened = xmlToDocument(xml)
const valid = validateDocument(reopened)
if (!valid.ok) throw Error(String(valid.error))
const { svg, warnings } = compileToSvg(reopened)
if (/<(image|script|text|foreignObject)\b/.test(svg)) throw Error('Unexpected non-vector content')
const render = (data: string, width: number) =>
  new Resvg(data, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } })
    .render()
    .asPng()
writeFileSync(source, xml + '\n')
writeFileSync(join(directory, 'sheet.svg'), svg)
// Trim only the blank top and bottom margins for the preview. The native
// square artboard and the independent JSON plans remain editable.
const framed = svg.replace(
  /viewBox="[^"]*" width="3072" height="3072"/,
  'viewBox="0 512 3072 2048" width="3072" height="2048"',
)
if (svg === framed) throw Error('Unexpected root dimensions')
writeFileSync(join(directory, 'sheet.png'), render(framed, 3072))
writeFileSync(join(directory, 'preview.png'), render(framed, 1152))
console.log({ panels: children.length, sourceBytes: xml.length, warnings })
