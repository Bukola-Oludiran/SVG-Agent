import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { xmlToDocument, documentToXml } from '../ir/xml'
import { compileToSvg } from '../compile/resolve'
import { renderIsolated } from '../raster/isolated'
import { bakePerspective } from '../illustration/bake'
import type { projectGuides } from '../illustration/perspective'

type Report = ReturnType<typeof projectGuides>
export function guideSvg(report: Report) {
  const { width: w, height: h } = report
  const colors: Record<string, string> = {
    width: '#ffce51',
    inward: '#ffce51',
    finger: '#b4ff36',
    thumb: '#ff799f',
    ellipse: '#fff1b2',
    horizon: '#ff739c',
    grid: '#85d3ff',
    axis0: '#83ffdf',
    axis1: '#eeaeff',
    axis2: '#ffc985',
  }
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`]
  const fmt = (n: number) => Number(n.toFixed(2))
  const scale = w / 1200
  for (const { role, a, b } of report.lines) {
    const [x, y] = a,
      [u, v] = b
    const bold = ['inward', 'width', 'thumb', 'finger'].includes(role)
    out.push(
      `<path d="M${fmt(x)} ${fmt(y)}L${fmt(u)} ${fmt(v)}" fill="none" stroke="${colors[role]}" stroke-width="${scale * (bold ? 3 : 1.3)}" opacity="${bold || role === 'horizon' ? 0.98 : role === 'ellipse' ? 0.87 : 0.45}"/>`,
    )
    if (role === 'inward')
      out.push(
        `<path transform="translate(${u} ${v}) rotate(${(Math.atan2(v - y, u - x) * 180) / Math.PI}) scale(${scale})" d="M-17 -8L4 0L-17 8Z" fill="#ffcf45"/>`,
      )
  }
  for (const d of report.directions)
    if (d.kind === 'finite' && d.point[0] >= 0 && d.point[0] <= w && d.point[1] >= 0 && d.point[1] <= h)
      out.push(
        `<circle cx="${d.point[0]}" cy="${d.point[1]}" r="${6 * scale}" fill="none" stroke="#fff" stroke-width="${2 * scale}"/>`,
      )
  for (const q of report.points) {
    if (!q.projection) continue
    const [x, y] = q.projection.point
    if (x < 0 || y < 0 || x > w || y > h) continue
    out.push(
      `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${5 * scale}" fill="#fff" stroke="#0d142d" stroke-width="${2 * scale}"/>`,
    )
  }
  return out.join('') + '</svg>'
}

export function shotSvg(svg: string, size: number, height: number) {
  return svg.replace(
    `viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"`,
    `viewBox="0 ${(size - height) / 2} ${size} ${height}" width="${size}" height="${height}"`,
  )
}

export function perspectiveCommand(file: string, flags: Record<string, string>) {
  if (!flags.out || existsSync(flags.out)) throw Error('Select a fresh directory with --out')
  const xml = readFileSync(file, 'utf8'),
    source = xmlToDocument(xml, { allowEmbeddedRasterAssets: false })
  if (!source.perspective) throw Error('Add a Perspective to the source')
  const revision = createHash('sha256').update(xml).digest('hex')
  if (flags.revision && flags.revision !== revision) throw Error('Stale perspective source')
  const views = flags.view ? [flags.view] : source.perspective.views.map((v) => v.id)
  const width = Number(flags.width ?? source.size)
  if (!Number.isInteger(width) || width < 64 || width > 4096) throw Error('Choose a width from 64 to 4096')
  const dir = resolve(flags.out)
  const proofs = views.map((view) => {
    const { doc, report } = bakePerspective(source, view)
    const baked = documentToXml(doc)
    const result = compileToSvg(xmlToDocument(baked))
    const art = shotSvg(result.svg, source.size, report.height)
    const guide = guideSvg(report)
    return { report, baked, art, guide, warnings: [...report.warnings, ...result.warnings] }
  })
  mkdirSync(dir, { recursive: true })
  const write = (name: string, data: string | Buffer) => writeFileSync(join(dir, name), data, { flag: 'wx' })
  write('source.xml', xml)
  const records = proofs.map(({ report, baked, art, guide, warnings }) => {
    const id = report.id
    const { bytes, renderer, elapsedMs, peakKiB } = renderIsolated(art, { width })
    write(id + '.svg', art)
    write(id + '.png', bytes)
    write(id + '-guides.svg', guide)
    write(id + '-baked.xml', baked)
    return {
      ...report,
      warnings,
      renderer,
      elapsedMs,
      peakKiB,
      svgBytes: Buffer.byteLength(art),
      marks: art.match(/<(path|circle|ellipse|rect|line|polygon)\b/g)?.length ?? 0,
    }
  })
  write('report.json', JSON.stringify({ revision, records }, null, 2))
  write(
    'index.html',
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Perspective review</title>
 <style>body{background:#101932;color:#fcf0ce;margin:4vw auto;width:min(92vw,1200px);font:16px system-ui}div{position:relative}img{display:block;width:100%}img+img{position:absolute;inset:0}input:not(:checked)~div img+img{display:none}a{color:#88eceb}label{cursor:pointer}h2{margin-top:2em}</style>
 <h1>Perspective review</h1><input type="checkbox" id="toggle"><label for="toggle"> Show construction guides</label> · <a href="report.json">Measurements</a>
 ${records.map((r) => `<h2>${r.id}</h2><div><img alt="${r.id}" src="${r.id}.png"><img alt="" src="${r.id}-guides.svg"></div><a href="${r.id}.svg">Clean SVG</a> · <a href="${r.id}-baked.xml">Baked XML</a> · ${r.warnings.length} warnings`).join('')}`,
  )
  console.log(
    JSON.stringify({ directory: dir, revision, views, warnings: records.flatMap((r) => r.warnings) }),
  )
}
