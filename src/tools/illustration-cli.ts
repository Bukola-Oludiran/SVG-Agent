import { gripCommand } from './grip-review'
import { perspectiveCommand } from './perspective-review'
import { shadeCommand } from './shade-review'
import { contourCommand } from './contour-review'
import { brushSheetCommand } from './brush-sheet'
import {benchmarkCommand} from './illustration-benchmark'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Element } from '@xmldom/xmldom'
import { inspectSvg, shapes } from '../project/artwork'
import { renderIsolated } from '../raster/isolated'
import { reviewSvg, transform } from '../illustration/review'
import { prepareIllustration } from '../illustration/timeline'
import { buildDesign } from '../illustration/design'
import { editPath } from '../illustration/contour'
import { xmlToDocument, documentToXml } from '../ir/xml'
import { compileToSvg } from '../compile/resolve'
import { IDENT } from '../coords/mat'

type Mode = 'outline' | 'flat' | 'shadow' | 'shine'
export function proof(svg: string, mode: Mode) {
  const { root, byId, serialize } = inspectSvg(svg)
  function walk(el: Element, parent = IDENT, selected = false) {
    if (['defs', 'mask', 'clipPath'].includes(el.tagName)) return
    const m = transform(el, parent)
    const id = el.getAttribute('id') ?? ''
    const role = mode === 'shine' ? /^(?:shine|highlight|glints?)(?:-|$)/i : /^shadow(?:-|$)/i
    selected ||= role.test(id)
    if (mode === 'flat' && /^(shadow|shine|highlight|glints?)(-|$)/i.test(id))
      el.setAttribute('display', 'none')
    if (shapes.has(el.tagName) || el.tagName === 'line') {
      if (mode === 'outline') {
        el.setAttribute('fill', 'none')
        el.setAttribute('stroke', '#181531')
        const factor = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))
        el.setAttribute('stroke-width', String(1 / Math.max(factor, 1e-9)))
      } else if (mode !== 'flat' && !selected) el.setAttribute('display', 'none')
    }
    if (mode === 'flat') {
      const ref = el.getAttribute('fill')?.match(/^url\(#(.+)\)$/)?.[1]
      const stop = ref && byId.get(ref)?.getElementsByTagName('stop').item(0)
      if (stop) el.setAttribute('fill', stop.getAttribute('stop-color') ?? '#777')
    }
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) walk(c as Element, m, selected)
  }
  walk(root)
  return serialize()
}

export function illustrationCommand(args: string[], flags: Record<string, string>) {
  const [action, file] = args
  if (action === 'exposures')
    return import('./exposures-cli').then(({ exposuresCommand }) => exposuresCommand(args.slice(1), flags))
  if (action === 'layers')
    return import('./layers-cli').then(({ layersCommand }) => layersCommand(args.slice(1), flags))
  if (action === 'grip') return gripCommand(file, flags)
  if (action === 'perspective' && file) return perspectiveCommand(file, flags)
  if (action === 'shade' && file) return shadeCommand(file, flags)
  if (action === 'edit' && file && (flags.recipe || flags.preview || flags.undo))
    return contourCommand(file, flags)
  if (action === 'brush-sheet') return brushSheetCommand(args,flags)
  if (action === 'benchmark') return benchmarkCommand(args,flags)
  if (action === 'animate' && file) {
    if (!flags.motion)
      throw Error('Use illustration animate scene.xml --motion timeline.json --out frames [--time seconds]')
    const width = Number(flags.width ?? 768)
    if (!Number.isInteger(width) || width < 64 || width > 4096) throw Error('Choose a width from 64 to 4096')
    const source = xmlToDocument(readFileSync(file, 'utf8'), { allowEmbeddedRasterAssets: false })
    const { spec, frames, seek } = prepareIllustration(source, JSON.parse(readFileSync(flags.motion, 'utf8')))
    const dir = resolve(flags.out ?? 'illustration-frames')
    const format = flags.format ?? 'both'
    if (!['png', 'svg', 'both'].includes(format)) throw Error('Choose png, svg or both')
    const times =
      flags.time === undefined ? Array.from({ length: frames }, (_, i) => i / spec.fps) : [Number(flags.time)]
    const records = times.map((time, i) => {
      const notes: string[] = []
      const { doc, controls } = buildDesign(seek(time), notes)
      const { svg, warnings } = compileToSvg(doc)
      const name = 'frame-' + String(i).padStart(4, '0')
      mkdirSync(dir, { recursive: true })
      if (format !== 'png') writeFileSync(join(dir, name + '.svg'), svg)
      if (format !== 'svg') writeFileSync(join(dir, name + '.png'), renderIsolated(svg, { width }).bytes)
      writeFileSync(join(dir, name + '.json'), JSON.stringify(controls))
      return { name, time, warnings: [...notes, ...warnings] }
    })
    writeFileSync(join(dir, 'frames.json'), JSON.stringify({ spec, format, records }, null, 2))
    console.log(JSON.stringify({ directory: dir, count: records.length, fps: spec.fps }))
    return
  }
  if ((action === 'build' || action === 'edit') && file) {
    const width = Number(flags.width ?? 1024)
    if (!Number.isInteger(width) || width < 64 || width > 4096) throw Error('Choose a width from 64 to 4096')
    let source = xmlToDocument(readFileSync(file, 'utf8'), { allowEmbeddedRasterAssets: false })
    if (action === 'edit') {
      if (!flags.target || !flags.edits)
        throw Error('Use illustration edit scene.xml --target id --edits changes.json --out directory')
      const edits = JSON.parse(readFileSync(flags.edits, 'utf8'))
      if (!Array.isArray(edits) || edits.some(e => !['move', 'handle', 'split'].includes(e?.op)))
        throw Error('Use --recipe for saved contour changes, or --preview --revision with an array')
      source = editPath(source, flags.target, edits)
    }
    const notes: string[] = []
    const { doc, controls } = buildDesign(source, notes)
    const { svg, warnings } = compileToSvg(doc)
    const png = renderIsolated(svg, { width }).bytes
    const dir = resolve(flags.out ?? 'illustration')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'out.svg'), svg)
    writeFileSync(join(dir, 'out.png'), png)
    writeFileSync(join(dir, 'controls.json'), JSON.stringify(controls, null, 2))
    if (action === 'edit') writeFileSync(join(dir, 'source.xml'), documentToXml(source))
    writeFileSync(join(dir, 'source.json'), JSON.stringify(source, null, 2))
    console.log(JSON.stringify({ directory: dir, warnings: [...notes, ...warnings], controls: Object.keys(controls) }))
    return
  }
  if (action !== 'review' || !file)
    throw Error('Use illustration review drawing.svg --out directory [--width 960]')
  const svg = readFileSync(file, 'utf8')
  const report = reviewSvg(svg, Number(flags.width ?? 960))
  const dir = resolve(flags.out ?? 'illustration-review')
  mkdirSync(dir, { recursive: true })
  const write = (name: string, data: string | Buffer) => writeFileSync(join(dir, name), data)
  const data = JSON.stringify(report, null, 2)
  write('review.json', data)
  const render = (source: string) => renderIsolated(source, { width: report.width }).bytes
  write('color.png', render(svg))
  const modes = ['outline', 'flat', 'shadow', 'shine'] as const
  for (const mode of modes) write(mode + '.png', render(proof(svg, mode)))
  const crops = (flags.focus ?? '').split(';').filter(Boolean)
  if (crops.length > 8) throw Error('Use at most eight focus boxes')
  const details = crops.map((box, i) => {
    const frame = box.split(',').map(Number)
    if (
      frame.length !== 4 ||
      !frame.every(Number.isFinite) ||
      frame[2]! <= 0 ||
      frame[3]! <= 0 ||
      frame[3]! / frame[2]! > 2
    )
      throw Error('Use --focus "x,y,width,height" with a positive size, at most twice as tall as wide')
    const { root, serialize } = inspectSvg(svg)
    root.setAttribute('viewBox', frame.join(' '))
    root.setAttribute('width', String(report.width))
    root.setAttribute('height', String(Math.max(1, Math.round((report.width * frame[3]!) / frame[2]!))))
    const name = 'detail-' + (i + 1)
    write(name + '.png', render(serialize()))
    return name
  })
  const safe = data.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const cells = ['color', 'outline', 'flat', 'grayscale', 'shadow', 'shine', ...details].map((name) => {
    const file = (name === 'grayscale' ? 'color' : name) + '.png'
    return (
      '<figure><figcaption>' +
      name +
      '</figcaption><a href="' +
      file +
      '"><img class="' +
      name +
      '" alt="' +
      name +
      '" src="' +
      file +
      '"></a></figure>'
    )
  })
  write(
    'index.html',
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
 <title>Illustration review</title><style>body{background:#1b2031;color:#eef2ff;font:16px system-ui;margin:3vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:18px}figure{margin:0}img{width:100%;background:#fff}.shine,.shadow{background:#8894a9}.grayscale{filter:grayscale(1)}figcaption{text-transform:capitalize;margin:8px 0}pre{overflow:auto}</style>
 <h1>Illustration review</h1>` +
      report.shapes +
      ' shapes · ' +
      report.findings.length +
      ' notes ' +
      (report.truncated ? '· partial analysis' : '') +
      '<main>' +
      cells.join('') +
      '</main><p>Shadow and shine views show explicitly named layers. Open a plate to inspect it at full size.</p><pre>' +
      safe +
      '</pre>',
  )
  console.log(
    JSON.stringify({
      directory: dir,
      shapes: report.shapes,
      findings: report.findings.length,
      truncated: report.truncated,
    }),
  )
}
