import { readFileSync } from 'node:fs'
import {
  facings,
  parseModelSheet,
  parseTurnPlan,
} from '../../src/characters/model-sheet'
import { emptyMotion, parseProject } from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { parseFilm } from '../../src/film/core'
import { drawView } from './actor.mts'
import { bakeTurn } from '../../src/characters/model-sheet'

export function courier() {
  const plan = parseTurnPlan(
    JSON.parse(
      readFileSync(
        new URL('../../examples/model/mira.turn.json', import.meta.url),
        'utf8',
      ),
    ),
  )
  const drawings = facings.map((name) => ({
    name,
    target: 'view-' + name,
    ...drawView(name),
  }))
  const source =
    '<svg width="400" height="600" viewBox="0 0 400 600" xmlns="http://www.w3.org/2000/svg">' +
    drawings
      .map(
        (v, i) =>
          `<g id="${v.target}" opacity="${i === 0 ? 1 : 0}">${v.svg}</g>`,
      )
      .join('') +
    '</svg>'
  const sheet = parseModelSheet({
    version: 1,
    id: 'mira',
    costume: 'courier',
    artHash: fingerprint(source),
    views: drawings.map(({ name, target, joints, sockets }) => ({
      name,
      target,
      joints,
      sockets,
    })),
  })
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: { ...emptyMotion(), previewDuration: plan.frames / plan.fps },
  })
  const turn = bakeTurn(base, sheet, plan)
  const film = parseFilm({
    version: 1,
    id: 'mira',
    title: 'Mira · Courier turnaround',
    width: 800,
    height: 1200,
    fps: plan.fps,
    background: '#fff1d7',
    projects: { mira: turn.project },
    shots: [
      {
        id: 'turn',
        project: 'mira',
        durationFrames: plan.frames,
        camera: [{ frame: 0, x: 400, y: 600, scale: 1 }],
        notes:
          'A full-body turn on eight held views. Return to the front and raise the left glove in greeting. One fixed camera preserves the common ground line.',
      },
    ],
  })
  return { base, sheet, plan, film, turn }
}
