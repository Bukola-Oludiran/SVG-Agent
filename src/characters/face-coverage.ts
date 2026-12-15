import type { Element } from '@xmldom/xmldom'
import { z } from 'zod'
import { parseFilm } from '../film/core'
import { fingerprint } from '../film/continuity/schema'
import { inspectSvg } from '../project/artwork'

const id = z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_.-]{0,99}$/)
const label = z.string().trim().min(1).max(160)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const finite = z.number().finite().min(-1e5).max(1e5)
const rect = z
  .tuple([finite, finite, finite, finite])
  .refine(([x, y, r, b]) => x < r && y < b, 'Use left, top, right, bottom')
const commands = z
  .array(
    z.union([
      z.tuple([z.literal('L'), finite, finite]),
      z.tuple([z.literal('Q'), finite, finite, finite, finite]),
      z.tuple([z.literal('C'), finite, finite, finite, finite, finite, finite]),
    ]),
  )
  .min(1)
  .max(64)
const line = z
  .object({ start: z.tuple([finite, finite]), segments: commands, color })
  .strict()
const part = z
  .object({
    id,
    shots: z.array(label).min(1).max(32),
    head: id,
    feature: id,
    open: id,
    closed: id,
    half: id.optional(),
    backing: line,
    join: line
      .extend({ before: id, width: z.number().positive().max(32) })
      .optional(),
    bounds: rect,
    skin: rect,
    protect: z
      .array(z.object({ name: label, box: rect }).strict())
      .max(12)
      .default([]),
    crop: finite.min(60).max(600),
  })
  .strict()
export const facePlan = z
  .object({ version: z.literal(1), patches: z.array(part).min(1).max(12) })
  .strict()
export type FacePatch = z.infer<typeof part>
export type FacePlan = z.infer<typeof facePlan>
export const pathOf = (s: z.infer<typeof line>) =>
  'M' +
  s.start.join(' ') +
  s.segments.map(([op, ...args]) => op + args.join(' ')).join('')
function position(svg: string, el: Element) {
  const lines = [0]
  for (const match of svg.matchAll(/\r\n|[\r\n]/g))
    lines.push(match.index! + match[0].length)
  const offset = lines[el.lineNumber! - 1]! + el.columnNumber! - 1
  if (svg[offset] !== '<') throw Error('Unresolved SVG source location')
  return offset
}
function inside(node: Element, ancestor: Element) {
  for (let p = node.parentNode; p; p = p.parentNode)
    if (p === ancestor) return true
  return false
}
// Splice into the original source. Reserializing XML would change the artist's
// path markup. Neither insertion rewrites an existing transform or key.
function paint(svg: string, p: FacePatch) {
  const { byId, root } = inspectSvg(svg)
  const find = (id: string) => {
    const node = byId.get(id)
    if (!node) throw Error('Missing face part ' + id)
    for (let a = node.parentNode; a && a !== root; a = a.parentNode)
      if (a.nodeName !== 'g') throw Error('Use drawable groups for ' + id)
    return node
  }
  const head = find(p.head),
    feature = find(p.feature),
    eye = find(p.open),
    closed = find(p.closed)
  if (
    [head, feature, eye, closed].some((e) => e.localName !== 'g') ||
    new Set([head, feature, eye, closed]).size !== 4 ||
    [feature, eye, closed].some((n) => !inside(n, head)) ||
    [eye, closed].some((n) => inside(feature, n) || inside(n, feature)) ||
    inside(eye, closed) ||
    inside(closed, eye)
  )
    throw Error('Use separate feature, open and closed groups inside one head')
  if (p.half && !inside(find(p.half), eye))
    throw Error('Half lid must belong to the open group')
  if (position(svg, eye) > position(svg, feature))
    throw Error('Paint the feature after the eye')
  const ink = Array.from(feature.childNodes).find((n) => n.nodeType === 1) as
    Element | undefined
  if (!ink || ink.localName !== 'path')
    throw Error('Feature must begin with the original ink path')
  const backing = p.id + '-backing',
    rim = p.id + '-join'
  if (byId.has(backing) || byId.has(rim))
    throw Error('Patch already applied or ID in use')
  const edits = [
    {
      offset: position(svg, ink),
      value: `<path id="${backing}" d="${pathOf(p.backing)}Z" fill="${p.backing.color}" stroke="none"/>`,
    },
  ]
  if (p.join) {
    const before = find(p.join.before)
    if (before.parentNode !== eye)
      throw Error('Place the eye join inside the open group')
    edits.push({
      offset: position(svg, before),
      value: `<path id="${rim}" d="${pathOf(p.join)}" fill="none" stroke="${p.join.color}" stroke-width="${p.join.width}" stroke-linecap="round" stroke-linejoin="round"/>`,
    })
  }
  for (const e of edits.sort((a, b) => b.offset - a.offset))
    svg = svg.slice(0, e.offset) + e.value + svg.slice(e.offset)
  return svg
}
const undoSchema = z
  .object({
    version: z.literal(1),
    source: z.string(),
    edited: z.string(),
    links: z.array(z.object({ shot: label, from: z.string(), to: z.string() })),
  })
  .strict()
export function applyFaces(input: unknown, recipe: unknown) {
  const film = parseFilm(input),
    plan = facePlan.parse(recipe),
    source = fingerprint(film)
  const links: z.infer<typeof undoSchema>['links'] = []
  const ids = new Set<string>()
  for (const p of plan.patches) {
    if (
      p.skin[0] < p.bounds[0] ||
      p.skin[1] < p.bounds[1] ||
      p.skin[2] > p.bounds[2] ||
      p.skin[3] > p.bounds[3]
    )
      throw Error('Protected skin outside repair bounds')
    if (ids.has(p.id) || new Set(p.shots).size !== p.shots.length)
      throw Error('Duplicate patch or shot')
    ids.add(p.id)
    if (new Set(p.protect.map((k) => k.name)).size !== p.protect.length)
      throw Error('Duplicate protected area')
    for (const name of p.shots)
      if (!film.shots.some((s) => s.id === name))
        throw Error('Unknown shot ' + name)
  }
  for (const [i, shot] of film.shots.entries()) {
    const patches = plan.patches.filter((p) => p.shots.includes(shot.id))
    if (!patches.length) continue
    if (new Set(patches.map((p) => p.feature)).size !== patches.length)
      throw Error('Multiple patches for one feature')
    const from = shot.project,
      to = 'face-study-' + i
    if (Object.hasOwn(film.projects, to))
      throw Error('Output project already exists for ' + shot.id)
    const project = structuredClone(film.projects[from]!)
    if (
      project.asset.kind !== 'svg' ||
      project.asset.pathRig ||
      project.source.kind !== 'svg' ||
      project.source.text !== project.asset.source
    )
      throw Error('Use matching source and rigid SVG artwork')
    let svg = project.asset.source
    for (const p of patches) svg = paint(svg, p)
    project.asset.source = project.source.text = svg
    film.projects[to] = project
    shot.project = to
    links.push({ shot: shot.id, from, to })
  }
  const revised = parseFilm(film)
  return {
    film: revised,
    plan,
    undo: { version: 1 as const, source, edited: fingerprint(revised), links },
  }
}
export function undoFaces(input: unknown, record: unknown) {
  const film = parseFilm(input),
    undo = undoSchema.parse(record)
  if (fingerprint(film) !== undo.edited)
    throw Error('Film has changed since the patch')
  for (const link of undo.links) {
    const s = film.shots.find((s) => s.id === link.shot)
    if (!s || s.project !== link.to || !Object.hasOwn(film.projects, link.from))
      throw Error('Invalid face reversal')
    s.project = link.from
    delete film.projects[link.to]
  }
  if (fingerprint(film) !== undo.source)
    throw Error('Reversal does not restore the source')
  return parseFilm(film)
}
