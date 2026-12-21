/** A controlled projection comparison. Rebuild all three drawings from
 * authored plans with the same renderer and flat light. No book images.
 * node --import tsx examples/construction/corrections/stride.mts <output>
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import {
  constructDrawing,
  example,
  lengthenLens,
  camera,
  type Alignment,
  type ConstructionPlan,
} from '../../../src/construction/index.ts'
import { compileToSvg } from '../../../src/compile/resolve.ts'
import { traceView, axisColors } from '../lab/overlay.ts'
import first from './stride.json' with { type: 'json' }

const out = resolve(process.argv[2] ?? 'out/inspection')
mkdirSync(out, { recursive: true })
if (existsSync(join(out, 'comparison.svg')) && !process.argv.includes('--replace'))
  throw Error('Choose a new output directory or use --replace')
const start = first as unknown as ConstructionPlan
const second = { ...start, camera: lengthenLens(camera(start.camera).view, 2) }
const plans = [start, second, example('run').plan]
const w = 1656,
  h = 918,
  n = 502
const ink = '#21313a',
  quiet = '#5f6a69',
  paper = '#f5f3ea',
  red = '#a53c24',
  thin = '#cfcdc0'
const text = (
  x: number,
  y: number,
  label: string,
  size = 20,
  face = 'Arial',
  color = ink,
  weight = 400,
  space = 0,
) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="${face}" font-size="${size}" font-weight="${weight}" letter-spacing="${space}">${label}</text>`
const label = (x: number, y: number, what: string, color = quiet) =>
  text(x, y, what, 15, 'Arial', color, 700, 1.3)
const row = (y: number, x = 50, d = w - 100) =>
  `<path d="M${x} ${y}h${d}" stroke="${thin}" stroke-width="1.3"/>`
const place = (s: string, x: number, y: number, id: string) => {
  const width = Number(s.match(/width="(\d+)"/)![1])
  const children = s.slice(s.indexOf('>') + 1, s.lastIndexOf('</svg>')).replaceAll('id="', 'id="' + id + '-')
  return `<g transform="translate(${x} ${y}) scale(${n / width})">${children}</g>`
}
const results = []
let body = `<rect width="100%" height="100%" fill="${paper}"/>`
body += label(50, 44, 'A SONG FOR SIX     /     FIGURE STUDY', red)
body += text(48, 109, 'Oru’s stride', 58, 'Georgia')
body += text(804, 56, 'The colored lines join the projected centers.', 21, 'Arial', quiet)
let xKey = 804
for (const [i, tint] of Object.values(axisColors).entries()) {
  body += `<path d="M${xKey} 95h27" stroke="${tint}" stroke-width="4"/><circle cx="${xKey + 13.5}" cy="95" r="5.7" fill="${tint}"/>`
  body += text(xKey + 41, 102, ['Eyes', 'Shoulders', 'Hips', 'Wrist scale'][i]!, 20)
  xKey += [143, 192, 130, 160][i]!
}
body += row(142)
const edits = ['Original pose', 'Camera change only', 'New pose and camera']
const descriptions = [
  'The near arm crosses the chest.',
  'The camera is twice as far away.',
  'The torso turns toward the viewer.',
]
for (const [i, p] of plans.entries()) {
  const { document, report } = constructDrawing(p)
  if (document.size !== 1600) throw Error('Each projection must use a 1600 px frame.')
  const { svg } = compileToSvg(document)
  const overlay = traceView(report, { type: 'axes', name: 'oru' }, 0.23)
  const a = report.controls.oru!.alignment as Alignment
  const x = 50 + i * (n + 25)
  body += label(x + 1, 188, '0' + (i + 1), red) + text(x + 42, 190, edits[i]!, 30, 'Georgia')
  body += place(svg, x, 212, 'panel-' + i) + place(overlay, x, 212, 'overlay-' + i)
  body += text(x + 1, 748, descriptions[i]!, 21)
  body += row(770, x, n) + label(x, 805, 'SHOULDER GAP') + label(x + 242, 805, 'WRIST SCALE DIFFERENCE')
  body +=
    text(x, 849, a.body!.shoulders.px.toFixed(1) + ' px', 34, 'Georgia') +
    text(x + 242, 849, ((a.body!.wristScale.ratio - 1) * 100).toFixed(1) + '%', 34, 'Georgia')
  const name = ['original', 'camera', 'revised'][i]!
  writeFileSync(join(out, name + '.json'), JSON.stringify(p, null, 2) + '\n')
  results.push({ name, view: report.camera, alignment: a })
}
body += row(869)
body += text(
  50,
  898,
  'The shoulder gap is measured between joint centers on a 1,600 px frame. The rings compare the apparent size of equal marks at the wrists.',
  18,
  'Arial',
  quiet,
)
const file = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
writeFileSync(join(out, 'comparison.svg'), file)
writeFileSync(join(out, 'comparison.png'), new Resvg(file).render().asPng())
writeFileSync(join(out, 'measurements.json'), JSON.stringify(results, null, 2) + '\n')
console.log('Saved comparison and three editable poses.')
