import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import type { Element } from '@xmldom/xmldom'
import { inspectSvg, shapes } from '../project/artwork'
import { xmlToDocument } from '../ir/xml'
import { hex6 } from '../ir/lighting'
import { compileToSvg } from '../compile/resolve'
import { buildDesign } from '../illustration/design'
import { renderIsolated } from '../raster/isolated'
import type { Document } from '../ir/types'

export function shadePlates(doc: Document, angle: number) {
  if (!Number.isFinite(angle)) throw Error('Invalid light angle')
  const notes: string[] = []
  const { doc: expanded, controls } = buildDesign(
    { ...doc, globalLight: { ...doc.globalLight, angleDeg: angle } },
    notes,
  )
  const { svg, warnings } = compileToSvg(expanded)
  const art = inspectSvg(svg)
  function visit(el: Element, selected = false) {
    if (el.tagName === 'defs') return
    const id = el.getAttribute('id') ?? ''
    selected ||= (controls[id] as { pass?: string } | undefined)?.pass === 'highlight'
    if (!selected && (shapes.has(el.tagName) || el.tagName === 'line')) el.setAttribute('display', 'none')
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) visit(c as Element, selected)
  }
  visit(art.root)
  // Map solid colors and gradient stops before compositing. Preserve masks and references.
  const grayscale = svg.replace(
    /( (?:fill|stroke|stop-color)=")(#[0-9a-f]{3,6})"/gi,
    (_, attr: string, paint: string) => {
      const n = parseInt(hex6(paint).slice(1), 16)
      const y = Math.round(0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255))
      return attr + '#' + y.toString(16).padStart(2, '0').repeat(3) + '"'
    },
  )
  return {
    plates: { color: svg, grayscale, highlights: art.serialize() },
    controls,
    warnings: [...notes, ...warnings],
  }
}

export function shadeCommand(file: string, flags: Record<string, string>) {
  const width = Number(flags.width ?? 1200)
  if (!Number.isInteger(width) || width < 64 || width > 4096) throw Error('Choose a width from 64 to 4096')
  const angles = (flags.angles ?? '36,94,158').split(',').map((v) => (v.trim() ? Number(v) : NaN))
  if (angles.length > 8 || !angles.every(Number.isFinite))
    throw Error('Choose up to eight comma-separated light angles')
  if (!flags.out || existsSync(flags.out)) throw Error('Select a fresh review directory with --out')
  const dir = resolve(flags.out)
  const xml = readFileSync(file, 'utf8')
  const source = xmlToDocument(xml, { allowEmbeddedRasterAssets: false })
  const files = new Map<string, string | Buffer>()
  const records = angles.map((angle, i) => {
    const { plates, controls, warnings } = shadePlates(source, angle)
    const views = Object.entries(plates).map(([name, svg]) => {
      const base = i + 1 + '-' + name
      const { bytes, renderer, elapsedMs, peakKiB } = renderIsolated(svg, { width, background: '#122340' })
      files.set(base + '.svg', svg)
      files.set(base + '.png', bytes)
      return {
        base,
        renderer,
        elapsedMs,
        peakKiB,
        svgBytes: Buffer.byteLength(svg),
        marks: svg.match(/<(path|circle|rect|ellipse|line|polygon|polyline)\b/g)?.length ?? 0,
      }
    })
    return { angle, views, controls, warnings }
  })
  const report = { revision: createHash('sha256').update(xml).digest('hex'), width, records }
  files.set('source.xml', xml)
  files.set('report.json', JSON.stringify(report, null, 2))
  files.set(
    'index.html',
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Light study</title>
 <style>body{background:#11213a;color:#fff9ec;font:16px system-ui;margin:4vw}a{color:#ffc96e}section{display:grid;gap:1em;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}img{width:100%;display:block;margin-top:10px}</style>
 <h1>Light study</h1><a href="report.json">Render report</a> · <a href="source.xml">Editable source</a>
 ${records.map((r) => `<h2>${r.angle}°</h2><section>${r.views.map((v) => `<a href="${v.base}.svg">${v.base.slice(2)}<img alt="${v.base}" src="${v.base}.png"></a>`).join('')}</section>`).join('')}`,
  )
  mkdirSync(dir, { recursive: true })
  for (const [name, data] of files) writeFileSync(join(dir, name), data, { flag: 'wx' })
  console.log(JSON.stringify({ directory: dir, angles, warnings: records.flatMap((r) => r.warnings) }))
}
