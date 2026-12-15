import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import type { Element } from '@xmldom/xmldom'
import { compileToSvg } from '../compile/resolve'
import { commandsToD } from '../compile/path'
import { apply, IDENT, type Mat } from '../coords/mat'
import { offsetPath } from '../geometry/stroke'
import { contourIndex, editDrawing, type DrawingEdit } from '../illustration/contour'
import { transform } from '../illustration/review'
import { xmlToDocument, documentToXml } from '../ir/xml'
import { inspectSvg } from '../project/artwork'

const parse = (xml: string) => xmlToDocument(xml, { allowEmbeddedRasterAssets: false })
const hash = (xml: string) => createHash('sha256').update(xml).digest('hex')
type Catalog = ReturnType<typeof contourIndex>
const ids = z.array(z.string().min(1)).max(128).default([])
const revision = z.string().regex(/^[a-f0-9]{64}$/)
const recipe = z
  .object({
    version: z.literal(1),
    revision,
    changes: z.array(z.unknown()).min(1).max(256),
    hide: ids,
    silhouette: ids,
  })
  .strict()
const restore = z
  .object({ version: z.literal(1), revision, original: z.string(), originalHash: revision })
  .strict()

function world(node: Element): Mat {
  const chain: Element[] = []
  for (let e: Element | null = node; e && e.nodeType === 1; e = e.parentNode as Element | null) chain.push(e)
  return chain.reverse().reduce((m, e) => transform(e, m), IDENT)
}

function layer(svg: string, hidden: string[]) {
  if (!hidden.length) return svg
  const art = inspectSvg(svg)
  for (const id of hidden) {
    const node = art.byId.get(id)
    if (!node) throw Error('Missing preview layer ' + id)
    node.setAttribute('display', 'none')
  }
  return art.serialize()
}

function overlay(
  svg: string,
  size: number,
  paths: Catalog,
  other: Catalog,
  targets: string[],
  silhouette: string[],
) {
  const art = inspectSvg(svg)
  const guides: string[] = [],
    shadow: string[] = []
  const unit = size / 1000
  const wrap = (content: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${content}</svg>`
  for (const target of new Set([...targets, ...silhouette])) {
    const el = art.byId.get(target)
    if (!el || el.tagName !== 'path') throw Error('Select a rendered path for preview: ' + target)
    const m = world(el)
    if (silhouette.includes(target)) {
      const d = el.getAttribute('d') ?? ''
      if (!/^[MLQCZ0-9.eE,+\s-]*$/.test(d)) throw Error('Unsupported contour geometry')
      shadow.push(
        `<path transform="matrix(${m.join(' ')})" fill="#122340" fill-rule="${el.getAttribute('fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero'}" d="${d}"/>`,
      )
    }
    if (!targets.includes(target)) continue
    const path = paths.find((p) => p.target === target)!
    const prev = other.find((p) => p.target === target)!
    // A split reindexes later commands. Compare only the segment geometry under each stable ID.
    const geometry = (segments: typeof prev.segments, i: number) => {
      const { index, id, ...cmd } = segments[i]!
      const last = segments[i - 1]
      return JSON.stringify([cmd.op !== 'M' && last?.op !== 'Z' ? last?.to : null, cmd])
    }
    const old = new Map(prev.segments.map((c, i) => [c.id, geometry(prev.segments, i)]))
    const xy = (p: { x: number; y: number }) => apply(m, p)
    for (const [i, c] of path.segments.entries()) {
      if (c.op === 'Z') continue
      const p = xy(c.to),
        last = path.segments[i - 1]
      const changed = old.get(c.id) !== geometry(path.segments, i)
      const color = changed ? '#ff5344' : '#158de2'
      if (last && last.op !== 'Z' && c.op !== 'M') {
        const segment = [{ op: 'M' as const, to: last.to }, c]
        const d = commandsToD(segment, xy, 4)
        if (changed) {
          const stroke = offsetPath(segment, (unit * 3) / Math.max(Math.hypot(m[0], m[1]), 1e-9), {
            cap: 'round',
          })
          guides.push(`<path d="${commandsToD(stroke, xy, 4)}" fill="#fff" opacity=".8"/>`)
        }
        guides.push(
          `<path d="${d}" fill="none" stroke="${color}" stroke-width="${unit * (changed ? 3 : 1.6)}"/>`,
        )
        const handles =
          c.op === 'Q'
            ? [
                [last.to, c.c],
                [c.to, c.c],
              ]
            : c.op === 'C'
              ? [
                  [last.to, c.c1],
                  [c.to, c.c2],
                ]
              : []
        for (const [a, b] of handles) {
          const u = xy(a!),
            v = xy(b!)
          guides.push(
            `<path d="M${u.x} ${u.y}L${v.x} ${v.y}" stroke="${color}" stroke-width="${unit * 1.5}"/><circle cx="${v.x}" cy="${v.y}" r="${unit * 3.6}" fill="${color}"/>`,
          )
        }
      }
      guides.push(
        `<circle cx="${p.x}" cy="${p.y}" r="${unit * 4.5}" fill="#fff" stroke="${color}" stroke-width="${unit * 2}"/>`,
      )
    }
  }
  return { guides: wrap(guides.join('')), silhouette: wrap(shadow.join('')) }
}

export function contourReview(xml: string, input: unknown, width = 1000, undo = false) {
  if (!Number.isInteger(width) || width < 64 || width > 4096)
    throw Error('Choose a review width from 64 to 4096')
  const before = parse(xml)
  const sourceHash = hash(xml)
  const plan = undo ? undefined : recipe.parse(input)
  const saved = undo ? restore.parse(input) : undefined
  if ((plan ?? saved)!.revision !== sourceHash)
    throw Error('Stale contour revision. Inspect the source again.')
  if (saved && hash(saved.original) !== saved.originalHash) throw Error('Damaged undo snapshot')
  const result = plan ? editDrawing(before, plan.changes as DrawingEdit[]) : undefined
  const nextXml = saved?.original ?? documentToXml(result!.doc)
  const after = parse(nextXml)
  const targets = [...new Set(result?.reports.map((r) => r.target) ?? [])]
  const hide = plan?.hide ?? [],
    silhouette = plan?.silhouette.length ? plan.silhouette : targets
  const a = contourIndex(before),
    b = contourIndex(after)
  const make = (doc: typeof before, paths: Catalog, other: Catalog) => {
    const { svg, warnings } = compileToSvg(doc)
    const overlays = overlay(svg, doc.size, paths, other, targets, silhouette)
    return { svg, warnings, hidden: layer(svg, hide), ...overlays }
  }
  const original = make(before, a, b),
    candidate = make(after, b, a)
  // The document's optional fit adds a uniform scale after local transforms.
  let fit = 1
  if (after.fit) {
    const { root } = inspectSvg(candidate.svg)
    const outer = Array.from(root.childNodes).find((n) => n.nodeName === 'g') as Element | undefined
    if (outer) {
      const [a, b, c, d] = transform(outer, IDENT)
      const scale = after.root.transform?.scale ?? 1
      const det = typeof scale === 'number' ? scale * scale : scale.x * scale.y
      fit = (Math.sqrt(Math.abs((a * d - b * c) / det)) * 2) / after.size
    }
  }
  const reports = (result?.reports ?? []).map((r) => ({
    ...r,
    deviationPx: ((r.deviation * width) / 2) * fit,
  }))
  const report = {
    version: 1,
    revision: sourceHash,
    nextRevision: hash(nextXml),
    width,
    reports,
    before: a,
    after: b,
    hide,
    silhouette,
    warnings: [...original.warnings, ...candidate.warnings],
  }
  const snapshot = { version: 1, revision: report.nextRevision, original: xml, originalHash: sourceHash }
  return { original, candidate, report, snapshot, nextXml }
}

export function contourCommand(file: string, flags: Record<string, string>) {
  const xml = readFileSync(file, 'utf8')
  if (!flags.out) throw Error('Select a fresh directory with --out')
  const dir = resolve(flags.out)
  const write = (name: string, data: unknown) =>
    writeFileSync(join(dir, name), typeof data === 'string' ? data : JSON.stringify(data, null, 2), {
      flag: 'wx',
    })
  if (existsSync(dir)) throw Error('Use a fresh contour review directory')
  const choices = [flags.recipe, flags.undo, flags.edits].filter(Boolean)
  if (choices.length > 1) throw Error('Choose one recipe or undo snapshot')
  const path = choices[0]
  if (!path) {
    const index = { version: 1, revision: hash(xml), paths: contourIndex(parse(xml)) }
    mkdirSync(dir, { recursive: true })
    write('segments.json', index)
    console.log(JSON.stringify({ directory: dir, revision: index.revision }))
    return
  }
  let input = JSON.parse(readFileSync(path, 'utf8'))
  if (Array.isArray(input) && flags.edits) {
    if (!flags.target || !flags.revision)
      throw Error('For an array preview provide --target and --revision from segments.json')
    input = {
      version: 1,
      revision: flags.revision,
      changes: input.map((edit) => ({ target: flags.target, edit })),
    }
  }
  const { original, candidate, report, snapshot, nextXml } = contourReview(
    xml,
    input,
    Number(flags.width ?? 1000),
    !!flags.undo,
  )
  const template = readFileSync(new URL('./contour-review.html', import.meta.url), 'utf8')
  const encode = (s: string) => Buffer.from(s).toString('base64')
  const data = {
    views: [original, candidate].map((v) => ({
      art: encode(v.svg),
      hidden: encode(v.hidden),
      guides: encode(v.guides),
      silhouette: encode(v.silhouette),
    })),
    hide: report.hide,
    targets: report.silhouette,
    width: report.width,
    edits: report.reports,
    source: encode(nextXml),
  }
  const html = template.replace('/*CONTOUR_DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  mkdirSync(dir, { recursive: true })
  write('before.svg', original.svg)
  write('out.svg', candidate.svg)
  write('source.xml', nextXml)
  write('undo.json', snapshot)
  write('report.json', report)
  write('index.html', html)
  console.log(JSON.stringify({ directory: dir, revision: report.nextRevision, edits: report.reports.length }))
}
