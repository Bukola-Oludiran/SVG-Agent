import { readFileSync } from 'node:fs'
import { drawFaceView } from './art.mts'
import { emptyMotion, parseProject } from '../../src/motion/core'
import { fingerprint } from '../../src/film/continuity/schema'
import { parseFaceRig, parseFaceTake } from '../../src/characters/face'
import {
  facings,
  parseTurnPlan,
  bakeTurn,
  parseModelSheet,
} from '../../src/characters/model-sheet'

export const readings = ['suspicion', 'relief', 'disbelief'] as const

export function example() {
  const line = JSON.parse(
    readFileSync(
      new URL('../../examples/face/line.json', import.meta.url),
      'utf8',
    ),
  )
  const takes = readings.map((name) =>
    parseFaceTake({
      version: 1,
      model: 'mira',
      costume: 'courier',
      fps: line.fps,
      frames: line.frames,
      speech: line.speech,
      keys: line.readings[name].keys,
      edits: line.readings[name].edits,
    }),
  )
  const turn = parseTurnPlan({
    version: 1,
    model: 'mira',
    costume: 'courier',
    fps: line.fps,
    frames: line.frames,
    cues: [
      { frame: 0, view: 'front-right' },
      { frame: 12, view: 'front' },
      { frame: 74, view: 'front-right' },
    ],
    channels: [
      {
        joint: 'head',
        keys: [
          [0, 0],
          [6, 1],
          [11, 4],
          [18, -3],
          [28, 0],
          [35, 1],
          [44, -2],
          [53, 2],
          [61, -3],
          [72, -1],
          [83, 4],
          [95, 0],
        ].map(([frame, degrees]) => ({ frame, degrees, ease: 'sine.inOut' })),
      },
    ],
  })
  const views = facings.map((name) => ({
    name,
    target: 'view-' + name,
    ...drawFaceView(name),
  }))
  const svg =
    '<svg width="400" height="600" viewBox="0 0 400 600" xmlns="http://www.w3.org/2000/svg">' +
    views
      .map(
        (v) =>
          `<g id="${v.target}" opacity="${v.name === turn.cues[0]!.view ? 1 : 0}">${v.svg}</g>`,
      )
      .join('') +
    '</svg>'
  const actor = { version: 1, artHash: fingerprint(svg), costume: turn.costume }
  const sheet = parseModelSheet({
    ...actor,
    id: turn.model,
    views: views.map(({ name, target, joints, sockets }) => ({
      name,
      target,
      joints,
      sockets,
    })),
  })
  const rig = parseFaceRig({
    ...actor,
    model: turn.model,
    views: views.map(({ target, face }) => ({ target, ...face })),
  })
  const source = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg },
    motion: { ...emptyMotion(), previewDuration: line.frames / line.fps },
  })
  const base = bakeTurn(source, sheet, turn).project
  return { source, base, rig, sheet, takes, turn, line: line.text as string }
}
