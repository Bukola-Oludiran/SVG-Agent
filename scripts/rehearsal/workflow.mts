import type { Element } from '@xmldom/xmldom'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprint } from '../../src/film/continuity/schema'
import { inspectSvg } from '../../src/project/artwork'
import { parseFilm } from '../../src/film/core'
import { angles, turnArt, lips } from '../turn/art.mts'
import { dialogue, type Beat } from './scene.mts'
import { z } from 'zod'

const stock = z
  .object({
    model: z.literal('mira'),
    head: z.array(z.number().int()),
    carry: z.literal('mira-near-hand-grip'),
    palette: z.literal('day'),
    facing: z.literal(1),
  })
  .strict()
export function plan(input: unknown) {
  const art = stock.parse(input)
  if (
    new Set(art.head).size !== art.head.length ||
    art.head.some((a) => !angles.includes(a))
  )
    throw Error('Invalid view list')
  const missing = angles.filter((a) => !art.head.includes(a))
  return {
    art,
    requests: missing.map((yaw) => ({
      target: 'look-' + yaw,
      yaw,
      parent: 'mira-head',
      pivot: [0, -101],
      facing: 'screen right',
      preserve: 'day palette, near ear comm, bun, neck pivot, lid aperture',
      mouths: lips,
    })),
  }
}
export function supply(input: unknown, profile: string) {
  const { art, requests } = plan(input)
  if (requests.length !== 1 || requests[0]!.yaw !== 90)
    throw Error('Expected one outstanding profile request')
  const expected = turnArt().head.match(
    /<g id="look-90"[^]*?(?=<g id="look-9[1-9]")/,
  )![0]
  const supplied = profile
    .trim()
    .replace(/^<svg [^>]*>/, '')
    .replace(/<\/svg>$/, '')
  if (supplied !== expected.replace('opacity="0"', 'opacity="1"'))
    throw Error('Drawing differs from approved profile')
  return { ...art, head: angles, profile: fingerprint(supplied) }
}
const binding = z
  .object({
    actor: z.literal('mira'),
    socket: z.literal('carry'),
    prop: z.literal('crate'),
    handle: z.literal('left'),
    point: z.tuple([z.number().finite(), z.number().finite()]),
  })
  .strict()
export function check(input: unknown, svg: string) {
  const b = binding.parse(input)
  const { byId } = inspectSvg(svg)
  if (!byId.has('mira-near-hand-grip')) throw Error('Missing near hand')
  const rails = Array.from(
    byId.get(b.prop)!.getElementsByTagName('rect'),
  ).filter(
    (r) =>
      r.getAttribute('fill') === '#1c2247' &&
      r.getAttribute('width') === '12' &&
      r.getAttribute('height') === '22' &&
      (r.parentNode as Element).getAttribute('transform') ===
        'matrix(0.002 0 0 -0.002 -1 1)' &&
      (r.parentNode!.parentNode as Element).getAttribute('transform') ===
        'matrix(500 0 0 -500 500 500)',
  )
  if (rails.length !== 1) throw Error('Ambiguous illustrated rail')
  const n = (k: string) => Number(rails[0]!.getAttribute(k))
  const point: [number, number] = [
    n('x') + n('width') / 2,
    n('y') + n('height') / 2,
  ]
  const error = Math.hypot(point[0] - b.point[0], point[1] - b.point[1])
  return { ok: error === 0, error, before: b, corrected: { ...b, point } }
}
const state = z.object({ frame: z.number().int(), take: z.string() }).strict()
const edit = z.object({ id: z.string(), before: state, after: state }).strict()
export function revise(timeline: Beat[], change: unknown) {
  const { id, before, after } = edit.parse(change)
  const beat = timeline.find((b) => b.id === id)
  if (!beat || beat.frame !== before.frame || beat.take !== before.take)
    throw Error('Stale beat')
  if ((before.frame === after.frame) === (before.take === after.take))
    throw Error('Revise one property')
  const next = timeline.map((b) => (b.id === id ? { id, ...after } : b))
  dialogue(next)
  return { next, inverse: { id, before: after, after: before } }
}
export const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
export function reopen(dir: string) {
  const film = parseFilm(json(join(dir, 'film.json')))
  const recipe = json(join(dir, 'recipe.json'))
  const lock = json(join(dir, 'lock.json'))
  if (fingerprint(film) !== lock.film || fingerprint(recipe) !== lock.recipe)
    throw Error('Stale rehearsal. Reopen an intact edition.')
  return { film, recipe, lock }
}
