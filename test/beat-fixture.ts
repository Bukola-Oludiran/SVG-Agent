import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/core'
import { beatSchema } from '../src/film/beats'

export function fixture() {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><g id="jaw" data-motion-units="document"><circle cx="115" cy="90" r="12" fill="#eab578"/></g><g id="hand" data-motion-units="document"><circle cx="250" cy="120" r="8" fill="#b65c48"/></g></svg>'
  const shot = {
    id: 'response',
    project: 'pair',
    durationFrames: 50,
    motionStartFrame: 12,
    camera: [
      { frame: 0, x: 160, y: 90, scale: 1 },
      { frame: 49, x: 154, y: 93, scale: 1.1 },
    ],
  }
  const film = parseFilm({
    version: 1,
    id: 'acting',
    title: 'Reaction test',
    background: '#142e41',
    width: 320,
    height: 180,
    fps: 24,
    projects: {
      pair: {
        version: 1,
        source: { kind: 'svg', text: source },
        asset: { kind: 'svg', source },
        motion: {
          ...emptyMotion(),
          previewDuration: 3,
          tracks: [
            {
              id: 'open',
              property: 'x',
              target: 'jaw',
              keys: [
                { time: 0, value: 0 },
                { time: 48 / 24, value: 0 },
                { time: 52 / 24, value: 16 },
              ],
            },
            {
              id: 'wave',
              property: 'x',
              target: 'hand',
              keys: [
                { time: 0, value: 0 },
                { time: 1, value: 0 },
              ],
            },
          ],
        },
      },
    },
    shots: [
      {
        ...shot,
        id: 'earlier',
        durationFrames: 4,
        camera: shot.camera.slice(0, 1),
      },
      shot,
    ],
  })
  const actor = {
    id: 'listener',
    targets: ['jaw', 'hand'],
    posture: 'Upright',
    poses: ['alert'],
    tempo: [2, 40],
    holds: [2, 40],
  }
  const sheet = beatSchema.parse({
    version: 1,
    actors: [actor, { ...actor, id: 'speaker', targets: [] }],
    anchors: [
      { id: 'ask', kind: 'word', word: 'hello', speaker: 'speaker', frame: 8 },
      { id: 'pause', kind: 'frame', frame: 9 },
      { id: 'answer', kind: 'event', event: 'Jaw opens', frame: 40 },
    ],
    lines: [{ speaker: 'speaker', text: 'Hello', start: 7, end: 38 }],
    beats: [
      {
        id: 'point',
        actor: 'listener',
        objective: 'Interrupt',
        attention: 'Speaker',
        pose: 'alert',
        before: 'Waiting',
        after: 'Knows the answer',
        trigger: 'ask',
        offset: 2,
        limits: [0, 4],
        prepare: 3,
        recover: 5,
        shot: 'response',
        channels: [
          {
            track: 'wave',
            keys: [
              [-3, 0],
              [0, 12],
              [5, 0],
            ],
          },
        ],
      },
    ],
    holds: [
      {
        id: 'listen',
        actor: 'listener',
        shot: 'response',
        start: 'pause',
        reason: 'Wait until the question ends',
        release: 'answer',
        within: 5,
        channels: [
          { track: 'open', delta: 12, tolerance: 0.1, point: [115, 90] },
        ],
      },
    ],
  })
  return { film, sheet }
}
