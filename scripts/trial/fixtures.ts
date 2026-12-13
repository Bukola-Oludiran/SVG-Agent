import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFilm, type FilmProject } from '../../src/film/core'
import { retargetAction } from '../../src/characters/actions'
import { importData } from '../../src/project/schema'
import type { MotionSpec } from '../../src/motion/core'

export type Brief = {
  id: string
  kind: 'logo' | 'diagram' | 'character' | 'mascot' | 'pickup'
  base: FilmProject
  paint: string
  fill: string
  slot: string
  replacement: string
  shot: string
  anchor: number
  still: number
  idle?: MotionSpec
  grip?: { hand: [string, number, number]; prop: [string, number, number] }
}

const read = (file: string) => readFileSync(file, 'utf8')
const json = (file: string) => JSON.parse(read(file))
const repertoire = (name: string) =>
  json('examples/repertoire/' + name + '.json')
function art(source: string) {
  const project = importData(source)
  if (!('motion' in project)) throw Error('Expected SVG project')
  return project
}
function single(
  id: string,
  project: ReturnType<typeof art>,
  durationFrames: number,
) {
  const tracks = project.motion.tracks.map((t) => t.id)
  project.motion.previewDuration = durationFrames / 24
  return parseFilm({
    version: 1,
    id,
    title: id,
    width: 1280,
    height: 720,
    fps: 24,
    background: '#ffffff',
    projects: { main: project },
    shots: [
      {
        id: 'main',
        project: 'main',
        durationFrames,
        camera: [{ frame: 0, x: 640, y: 360, scale: 1 }],
        performance: { id, tracks },
      },
    ],
  })
}
const replacements = {
  summit: 'M808 44L874 110L808 176L742 110Z',
  sprout: 'M535 103A71 71 0 1 0 536 103Z',
  route: 'M958 356H1094V492H958Z',
  cycle: 'M640 250L750 360L640 470L530 360Z',
}
export function graphicFixtures() {
  const briefs: Brief[] = []
  for (const id of Object.keys(replacements) as (keyof typeof replacements)[]) {
    const p = art(read('examples/trial/' + id + '.svg'))
    const logo = id === 'summit' || id === 'sprout'
    p.motion.tracks.push({
      id: 'enter',
      target: 'badge',
      property: logo ? 'y' : 'rotation',
      keys: [0, 12, 28, 48].map((frame, i) => ({
        time: frame / 24,
        value: (logo ? [110, 55, -15, 0] : [-145, -95, 20, 0])[i]!,
        ease: 'sine.inOut',
      })),
    })
    p.motion.tracks.push({
      id: 'reveal',
      target: 'motif',
      property: 'opacity',
      keys: [0, 12, 48].map((frame, i) => ({
        time: frame / 24,
        value: [0, 0.65, 1][i]!,
      })),
    })
    briefs.push({
      id,
      kind: logo ? 'logo' : 'diagram',
      base: single(id, p, 72),
      paint: 'badge',
      fill: logo ? '#ea765f' : '#5487e5',
      slot: 'badge',
      replacement: replacements[id],
      shot: 'main',
      anchor: 12,
      still: 48,
    })
  }
  return briefs
}

export function fixtures(demo: string) {
  const briefs = graphicFixtures()
  for (const name of ['fox', 'robot']) {
    const fox = name === 'fox',
      profile = repertoire(name)
    const source = read(
      fox ? 'examples/repertoire/fox.svg' : 'examples/pickup/cafe.svg',
    )
    const common = {
      paint: 'cuff',
      fill: fox ? '#ff6957' : '#8c67d3',
      slot: fox ? 'cup-body' : 'cup',
      replacement: fox
        ? 'M839 424H981V535Q981 551 965 551H855Q839 551 839 535Z'
        : 'M874 421H1021V538Q1021 551 1008 551H887Q874 551 874 538Z',
    }
    const idle = retargetAction(
      art(source),
      profile,
      repertoire('idle'),
    ).project
    idle.motion.previewDuration = 3
    for (const kind of ['character', 'mascot'] as const) {
      const id = name + '-' + kind
      const p =
        kind === 'mascot'
          ? retargetAction(art(source), profile, repertoire('wave')).project
          : structuredClone(idle)
      if (kind === 'character')
        p.motion.tracks.push({
          id: 'nod',
          target: fox ? 'mask' : 'head',
          property: 'rotation',
          pivot: {
            kind: 'point',
            space: 'document',
            x: fox ? 440 : 420,
            y: fox ? 320 : 318,
          },
          keys: [0, 18, 32, 49, 70].map((frame, i) => ({
            time: frame / 24,
            value: [0, -6, 9, -3, 0][i]!,
            ease: 'sine.inOut',
          })),
        })
      briefs.push({
        ...common,
        id,
        kind,
        base: single(id, p, 78),
        shot: 'main',
        anchor: 18,
        still: 30,
        ...(kind === 'mascot' ? { idle: idle.motion } : {}),
      })
    }
    briefs.push({
      ...common,
      id: name + '-pickup',
      kind: 'pickup',
      base: parseFilm(json(join(demo, name + '.original.film.json'))),
      shot: 'toast',
      anchor: 24,
      still: 74,
      grip: fox
        ? { hand: ['paw', 860, 363], prop: ['teacup', 817, 477] }
        : { hand: ['hand', 876, 350], prop: ['mug', 843, 478] },
    })
  }
  return briefs
}
