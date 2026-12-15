import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import type { Element } from '@xmldom/xmldom'
import { inspectSvg } from '../project/artwork'
import { renderIsolated } from '../raster/isolated'
import { constructGrip, gripOverlay, type Construction } from '../illustration/grip-study'

const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const width = 760
// Render each part alone, retaining defs, inherited attributes, clipping and parent transforms.
function isolate(source: string, id: string) {
  const tree = inspectSvg(source)
  let selected = tree.byId.get(id)
  if (!selected || selected === tree.root) throw Error('Missing art layer ' + id)
  while (selected !== tree.root) {
    const parent = selected.parentNode as Element
    if (['defs', 'mask', 'clipPath'].includes(parent.tagName)) throw Error('Choose a painted layer ' + id)
    for (let c = parent.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1 || c === selected) continue
      const el = c as Element
      if (el.tagName !== 'defs') el.setAttribute('display', 'none')
    }
    selected = parent
  }
  return tree.serialize()
}
function crop(source: string, box: Construction['study']['crop']) {
  const [, , w, h] = box
  if (h / w > 3 || h / w < 0.33) throw Error('Choose a hand crop within a 3:1 aspect ratio')
  const tree = inspectSvg(source)
  for (const [key, value] of Object.entries({ width: w, height: h, viewBox: box.join(' ') }))
    tree.root.setAttribute(key, String(value))
  return tree.serialize()
}
export function checkGrip(svg: string, guide: Construction) {
  const { prop, crop: box, digits } = guide.study
  const source = crop(svg, box)
  const { byId } = inspectSvg(source)
  const ids = [...byId.keys()]
  for (const id of [prop, ...digits.map((d) => d.part)]) {
    if (!byId.has(id)) throw Error('Missing art layer ' + id)
    for (const other of [prop, ...digits.map((d) => d.part)]) {
      const el = byId.get(other)
      if (el && id !== other && byId.get(id)!.contains(el))
        throw Error('Give each finger and the prop separate layers')
    }
  }
  const mask = (id: string) => renderIsolated(isolate(source, id), { width, raw: true })
  const object = mask(prop)
  const notes = [...guide.notes]
  const contacts = digits.flatMap(({ part, joints, contact }) => {
    if (!contact) return []
    const mark = mask(part)
    const front = ids.indexOf(part) > ids.indexOf(prop)
    if (front !== (contact.side === 'front')) notes.push(part + ': incorrect paint order')
    const [x, y] = joints[3]
    const u = Math.floor(((x - box[0]) * object.width) / box[2]),
      v = Math.floor(((y - box[1]) * object.height) / box[3])
    const index = (v * object.width + u) * 4 + 3
    const padInk = mark.bytes[index]! >= 128,
      propInk = object.bytes[index]! >= 128
    if (!padInk) notes.push(part + ': no finger ink at pad')
    if (!propInk) notes.push(part + ': no prop ink at pad')
    return [{ part, front, padInk, propInk }]
  })
  return {
    notes,
    contacts,
    status: notes.length ? 'inspect' : 'clear',
    svgHash: digest(svg),
    guideHash: digest(JSON.stringify(guide.study)),
  }
}
export function gripCommand(file: string | undefined, flags: Record<string, string>) {
  if (!flags.guide || !flags.out)
    throw Error('Use illustration grip [ART.svg] --guide grip.json --out NEW_DIRECTORY')
  const svg = file ? readFileSync(file, 'utf8') : undefined
  const model = constructGrip(JSON.parse(readFileSync(flags.guide, 'utf8')))
  const result =
    svg === undefined
      ? {
          status: 'guide only',
          notes: [...model.notes, 'No artwork supplied. Ink and paint order checks are pending.'],
          contacts: [],
          guideHash: digest(JSON.stringify(model.study)),
        }
      : checkGrip(svg, model)
  const box = model.study.crop
  const png = svg === undefined ? null : renderIsolated(crop(svg, box), { width }).bytes
  const sheet = (yaw: number) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}">${gripOverlay(model, yaw)}</svg>`
  const rows = model.fingers
    .map(
      (f) =>
        `<tr><td>${f.part}</td><td>${f.bends.join('° / ')}°</td><td>${f.shortening.join(' · ')}</td><td>${f.pad ? Math.round(100 * f.pad.compression) + '%' : '—'}</td></tr>`,
    )
    .join('')
  const directory = resolve(flags.out)
  mkdirSync(directory)
  const save = (n: string, d: string | Uint8Array) => writeFileSync(join(directory, n), d, { flag: 'wx' })
  if (png) save('art.png', png)
  save('guide.svg', sheet(0))
  save('report.json', JSON.stringify({ ...model, ...result }, null, 2))
  save(
    'index.html',
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Grip study</title><style>
 body{background:#141627;color:#f7eadb;margin:4vw auto;max-width:1140px;padding:0 3vw;font:16px/1.55 system-ui}h1{font:42px Georgia;margin:0}main{display:grid;grid-template-columns:1fr 1fr;gap:32px}section{min-width:0;overflow:auto}figure{position:relative;margin:12px 0}img[hidden]{display:none}img,svg{display:block;width:100%;height:auto}figure svg{position:absolute;top:0}button{background:#282e49;color:inherit;border:1px solid #7281a5;border-radius:6px;padding:9px 14px;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#91f1df;color:#182133}th,td{padding:.4em;text-align:left;border-bottom:1px solid #424661;font-size:14px}small{color:#95eee1} @media(max-width:850px){main{display:block}}</style>
 <main><div><h1>Grip study</h1><p><button ${png ? '' : 'disabled hidden'}>Art</button> <button>Joints</button> <button>Depth</button></p>
 <figure style="aspect-ratio:${box[2]}/${box[3]}"><img alt="Hand detail" ${png ? 'src="data:image/png;base64,' + Buffer.from(png).toString('base64') + '"' : 'hidden'}>${sheet(0)}${sheet(58)}</figure></div>
 <section><small>Construction · ${result.status}</small>
 <p>The blue planes show palm thickness. Dashed lines mark rear contacts. Depth rotates the guides 58°. The artist supplies every depth.</p>
 <p>Wrist width ${model.palm.wrist} · Knuckle span ${model.palm.span} · Ratio ${model.palm.wristRatio}${model.study.palm.maxWristRatio ? ' (selected limit ' + model.study.palm.maxWristRatio + ')' : ''}</p>
 <table><tr><th>Part</th><th>Bends</th><th>View factors</th><th>Pad</th></tr>${rows}</table>
 <p>View factors run from 0 along the sight axis to 1 across it. Pad reports estimated compression from the supplied radius and surface depth. It cannot measure force.</p>
 <p>${result.notes.join('<br>') || 'No contact warnings. Inspect the joint shapes, negative space and visible overlap by eye.'}</p>
 </section></main>
 <script>const buttons=[...document.querySelectorAll('button')];function select(i){buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));document.querySelector('img').style.visibility=i===2?'hidden':'visible';document.querySelectorAll('svg').forEach((s,j)=>s.style.display=i===j+1?'block':'none')}buttons.forEach((b,i)=>b.onclick=()=>select(i));select(1)</script></html>`,
  )
  console.log(JSON.stringify({ directory, ...result }))
}
