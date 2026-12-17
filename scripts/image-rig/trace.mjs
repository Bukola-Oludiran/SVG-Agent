import { join, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { checkout, version, engine, sha256 } from './release.mjs'
import { traceInput, read, publish } from './jobs.mjs'
import { decode } from './png.mjs'
import { compile, getLayers, reduceLayers, readPlan } from './geometry.mjs'
import { references, render, check } from './review.mjs'

const elapsed = start => Math.round((performance.now()-start)*10)/10
const packageVersion = name => JSON.parse(readFileSync(join(checkout, 'node_modules', name, 'package.json'))).version

export function trace(key, flags) {
  const backend = z.enum(['vtracer','reference']).parse(flags.backend ?? 'vtracer')
  const preset = new Map([['fine','6'],['balanced','64'],['compact','225']])
  const select = z.enum(['auto','6','64','225','local']).parse(preset.get(flags.select) ?? flags.select ?? 'auto')
  const { accepted, bytes, path, start } = traceInput(key, flags.run)
  const { width, height, sha256: hash } = accepted.source
  const plan = readPlan(flags.plan ? JSON.parse(read(resolve(flags.plan), 512*1024)) : {}, width, height, hash)
  const pixels = decode(bytes,width,height)
  const refs = references({ width, height, data: pixels }, plan)
  // Native and reference tracers expect straight color. Preserve premultiplied
  // reference pixels for review and convert a separate tracing buffer.
  const data = Buffer.from(pixels)
  for (let p=0; p<data.length; p+=4) {
    const a = data[p+3]
    if (a && a < 255) for (let c=0;c<3;c++) data[p+c] = Math.min(255, Math.round(data[p+c]*255/a))
  }
  const cutout = { width,height,data }
  const size = Math.max(width,height)
  const variants = [], images = {}
  let unfiltered
  const previous = flags.compare ? JSON.parse(read(resolve(flags.compare), 8*1024*1024)) : null
  if (previous && (previous.source !== hash || previous.backend !== backend ||
      JSON.stringify(previous.plan) !== JSON.stringify(plan))) throw new Error('Compare the same source, plan and backend')
  for (const label of ['6','64','225','local']) {
    const t0 = performance.now()
    const local = label === 'local'
    const raw = getLayers(cutout, backend, local ? 0 : Number(label))
    if (!variants.length) start()
    const { layers, removed } = local ? reduceLayers(raw.layers,plan) : { layers: raw.layers, removed: [] }
    const traceMs = elapsed(t0)
    if (local) {
      const original = compile(raw.layers, cutout, accepted.request.project)
      unfiltered = render(original.svg,size).asPng().toString('base64')
    }
    const t1 = performance.now()
    const { svg, warnings, paths, commands } = compile(layers, cutout, accepted.request.project)
    const fitMs = elapsed(t1)
    const scores = []
    let renderMs, at256
    for (const ref of [...refs].sort((a,b)=>b.size-a.size)) {
      const now = performance.now()
      const raster = render(svg, ref.size)
      if (ref.size === size) renderMs = elapsed(now)
      const pixels = raster.pixels
      if (ref.size === 256) at256 = pixels
      scores.push(check(ref,pixels,at256))
      if (ref.size === 64 || ref.size === 256) publish(join(path,label+'-'+ref.size+'.png'),raster.asPng())
    }
    const polygons = Buffer.from(JSON.stringify(raw.layers))
    publish(join(path,label+'.raw.json'), polygons)
    if (local) publish(join(path,'removed.json'),Buffer.from(JSON.stringify(removed)))
    publish(join(path,label+'.svg'),Buffer.from(svg))
    variants.push({ label, options: raw.options, rawLayers: raw.layers.length, removed: removed.length,
      paths, commands, bytes: Buffer.byteLength(svg), polygons: sha256(polygons), geometry: sha256(svg),
      traceMs, fitMs, renderMs, scores, warnings, pass: paths > 0 && !warnings.length && scores.every(s=>s.pass) })
    images[label] = svg
  }
  const versions = { skill: version, engine, node: process.version, platform: process.platform, arch: process.arch,
    renderer: packageVersion('@resvg/resvg-js'), tracer: backend === 'vtracer' ? packageVersion('@neplex/vectorizer') : engine }
  const differences = []
  if (previous) {
    for (const k in versions) if (previous.versions[k] !== versions[k]) differences.push('versions.' + k)
    for (const v of variants) for (const k of ['polygons','geometry'])
      if (previous.variants.find(p=>p.label===v.label)?.[k] !== v[k]) differences.push(v.label+'.'+k)
  }
  const hasEdits = plan.parts.some(p => p.mode !== 'keep' || p.minArea !== undefined)
  const chosen = variants.filter(v => v.pass && (select === 'auto' ? !hasEdits || v.label==='local' : v.label===select))
    .sort((a,b)=>a.bytes-b.bytes)[0]
  const report = { schema: 1, key, run: flags.run, source: hash, width,height,size, backend, versions,
    plan, variants, selected: chosen?.label ?? null, comparison: previous ? differences : null }
  if (chosen) publish(join(path,'static.svg'),Buffer.from(images[chosen.label]))
  publish(join(path,'report.json'),report)
  const template = readFileSync(new URL('./viewer.html',import.meta.url),'utf8')
  const payload = JSON.stringify({ report, unfiltered, png: bytes.toString('base64'), images }).replaceAll('<','\\u003c')
  publish(join(path,'review.html'),Buffer.from(template.replace('/*PAYLOAD*/', () => payload)))
  return { path, backend, selected: report.selected, comparison: report.comparison,
    next: chosen ? 'inspect-static-svg' : 'review-failed-regions' }
}
