import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { XMLSerializer } from '@xmldom/xmldom'
import { inspectSvg } from '../../src/project/artwork'
import {
  applyReplacement,
  assetPin,
  compileSeries,
  previewReplacement,
  seriesSchema,
  type Series,
} from '../../src/film/series'
import { fingerprint } from '../../src/film/continuity/schema'
import { story, dress, picture, costumes, type Story } from './cut.mts'
import { sleeves, voices } from './night.mts'
import type { Setup } from '../hybrid/compose'

export const jacket = (v: string) => {
  if (!Object.hasOwn(costumes, v)) throw Error('Unknown jacket ' + v)
  return assetPin('jacket', 'costume', v, {
    layers: sleeves,
    palette: costumes[v as keyof typeof costumes],
  })
}
function inventory(s: Setup, version: string) {
  if (s.base.asset.kind !== 'svg') throw Error('Missing series art')
  const { root } = inspectSvg(s.base.asset.source)
  const nodes = Array.from(root.childNodes).filter((n) => n.nodeType === 1)
  const art = (pattern: RegExp) =>
    nodes
      .filter((n) => pattern.test((n as typeof root).getAttribute('id') ?? ''))
      .map((n) => new XMLSerializer().serializeToString(n))
  const assets = [
    ...s.rig.actors.map((a) =>
      assetPin(a.id, 'model', 'v1', [a, art(new RegExp('^' + a.id + '-'))]),
    ),
    assetPin('pip', 'model', 'v1', art(/^crate$/)),
    jacket(version),
    assetPin(
      'uniform',
      'costume',
      'dispatch',
      art(/^sol-(torso|near-arm|far-arm)$/),
    ),
    assetPin('mira-voice', 'voice', 'v1', voices.mira),
    assetPin('pip-voice', 'voice', 'v1', voices.pip),
    assetPin('crate', 'prop', 'v1', [s.rig.props, art(/^(case-|crate$)/)]),
    assetPin('bay', 'location', 'v1', [
      s.set,
      art(/^(bay-window|depot-chair|tile-|deck-)/),
    ]),
  ]
  return { assets, rig: s.rig, plan: s.plan }
}
export function initial(book: Story): Series {
  return {
    version: 1,
    initial: { heard: 'no' },
    reels: [
      {
        id: 'one',
        scenes: [
          {
            id: 'handoff',
            project: 'stage',
            shots: ['pass'],
            pins: inventory(book.morning, 'dispatch').assets,
            requires: {},
            changes: { heard: 'yes' },
          },
        ],
      },
      {
        id: 'two',
        scenes: [
          {
            id: 'afterhours',
            project: 'night',
            shots: ['late', 'alibi', 'reaction'],
            pins: inventory(book.night, 'dispatch').assets,
            requires: { heard: 'yes' },
            changes: {},
          },
        ],
      },
    ],
  }
}
export function build(book: Story, input: unknown) {
  const source = seriesSchema.parse(input)
  const scenes = source.reels.flatMap((r) => r.scenes)
  const version = (id: string) =>
    scenes.find((s) => s.id === id)?.pins.find((a) => a.id === 'jacket')
      ?.version ?? ''
  const a = version('handoff'),
    b = version('afterhours')
  const evidence = new Map([
    ['handoff', inventory(book.morning, a)],
    ['afterhours', inventory(book.night, b)],
  ])
  for (const line of book.lines) {
    const v = line.speaker === 'Mira' ? voices.mira : voices.pip
    if (
      line.source !== v ||
      !book.timing.audio?.sources.some(
        (s) => s.id === line.id && s.hash === line.hash,
      )
    )
      throw Error('Voice binding changed for ' + line.id)
  }
  const film = picture(
    book,
    dress(book.morning, costumes[a as keyof typeof costumes]),
    dress(book.night, costumes[b as keyof typeof costumes]),
  )
  const report = compileSeries(source, film, evidence)
  return { film, report, book }
}
export type Edition = ReturnType<typeof build>
export function debut() {
  const book = story()
  const first = build(book, initial(book))
  const preview = previewReplacement(
    first.report,
    'afterhours',
    jacket('midnight'),
  )
  const result = build(book, applyReplacement(first.report, preview))
  if (
    fingerprint(first.film.projects.stage) !==
      fingerprint(result.film.projects.stage) ||
    fingerprint(first.film.audio) !== fingerprint(result.film.audio)
  )
    throw Error('Unrelated edit')
  return { first, preview, result }
}
export function save(dir: string, e: Edition) {
  mkdirSync(dir)
  for (const [file, data] of Object.entries({
    story: e.book,
    film: e.film,
    series: e.report.source,
    report: e.report,
  }))
    writeFileSync(
      join(dir, file + '.json'),
      JSON.stringify(data, null, ['report', 'series'].includes(file) ? 2 : 0),
      { flag: 'wx' },
    )
  writeFileSync(
    join(dir, 'lock.json'),
    JSON.stringify(
      {
        story: fingerprint(e.book),
        film: fingerprint(e.film),
        report: fingerprint(e.report),
      },
      null,
      2,
    ),
    { flag: 'wx' },
  )
}
export function load(dir: string) {
  const read = (n: string) =>
    JSON.parse(readFileSync(join(dir, n + '.json'), 'utf8'))
  const lock = read('lock')
  for (const id of ['story', 'film', 'report'])
    if (fingerprint(read(id)) !== lock[id]) throw Error('Changed file ' + id)
  const result = build(read('story'), read('series'))
  if (
    fingerprint(result.report) !== lock.report ||
    fingerprint(result.film) !== lock.film
  )
    throw Error('Stale series lock')
  return result
}
